import { Message, MessageOptions, StateManager } from '@redhat-cloud-services/ai-client-state';
import { MASAdditionalAttributes, MASClient } from '@redhat-cloud-services/mas-client';

type Outcome = 'completed' | 'failed' | 'cancelled' | 'ended';

export interface ResponseTiming {
  started: number;
  outcome?: Outcome;
  elapsed?: number;
}

export type TimedMessage = Message<MASAdditionalAttributes> & { responseTiming?: ResponseTiming };

/** Install once per MAS manager, so footer and welcome prompts use the same clock. */
export function installResponseTiming(manager: StateManager<MASAdditionalAttributes, MASClient>, client: MASClient) {
  const send = manager.sendMessage.bind(manager);
  const sendToClient = client.sendMessage.bind(client);
  const getMessages = manager.getActiveConversationMessages.bind(manager);
  let current:
    | {
        timing: ResponseTiming;
        message?: TimedMessage;
        conversationId?: string;
        terminal?: Outcome;
        pending?: {
          messages: Message<MASAdditionalAttributes>[];
          existingIds: Set<string>;
          user: Message<MASAdditionalAttributes>;
          bot: TimedMessage;
        };
      }
    | undefined;

  // The manager waits for a new session before adding its own messages. Expose a
  // provisional pair during that wait without changing the manager's state.
  manager.getActiveConversationMessages = () => {
    const messages = getMessages();
    const pending = current?.pending;
    if (!pending || messages !== pending.messages) return messages;
    const hasUser = messages.some((message) => message.role === 'user' && !pending.existingIds.has(message.id));
    return [...messages, ...(hasUser ? [] : [pending.user]), pending.bot];
  };

  client.sendMessage = (...args) => {
    const conversationId = args[0];
    const conversation = manager.getState().conversations[conversationId];
    const message = conversation?.messages[conversation.messages.length - 1] as TimedMessage | undefined;
    if (current && message?.role === 'bot') {
      current.message = message;
      current.conversationId = conversationId;
      current.pending = undefined;
      message.responseTiming = current.timing;
      // The state manager does not notify subscribers when it creates its placeholder.
      manager.notifyAll();
    }
    const turn = current;
    const options = args[2];
    return sendToClient(args[0], args[1], {
      ...options,
      handleChunk: (chunk) => {
        if (turn && chunk.additionalAttributes?.status === 'FAILED') turn.terminal = 'failed';
        if (turn && chunk.additionalAttributes?.status === 'CANCELLED') turn.terminal = 'cancelled';
        if (turn?.terminal && !turn.timing.outcome) {
          turn.timing.outcome = turn.terminal;
          turn.timing.elapsed = Math.max(0, performance.now() - turn.timing.started);
        }
        options?.handleChunk?.(chunk);
      },
    });
  };

  manager.sendMessage = async (query: string, options?: MessageOptions) => {
    if (!query.trim() || manager.getMessageInProgress()) return send(query, options);
    const turn: NonNullable<typeof current> = { timing: { started: performance.now() } };
    current = turn;
    try {
      const sending = send(query, options);
      if (!turn.message && manager.getMessageInProgress()) {
        const messages = getMessages();
        turn.pending = {
          messages,
          existingIds: new Set(messages.map((message) => message.id)),
          user: { id: crypto.randomUUID(), role: 'user', answer: query, date: new Date() },
          bot: { id: crypto.randomUUID(), role: 'bot', answer: '', date: new Date(), responseTiming: turn.timing },
        };
        manager.notifyAll();
      }
      const response = await sending;
      if (turn.message) {
        const status = response?.additionalAttributes?.status;
        turn.timing.outcome =
          turn.terminal ?? (status === 'FAILED' ? 'failed' : status === 'CANCELLED' ? 'cancelled' : status === 'COMPLETED' ? 'completed' : 'ended');
        if (turn.timing.outcome === 'failed' || turn.timing.outcome === 'cancelled') {
          turn.timing.elapsed ??= Math.max(0, performance.now() - turn.timing.started);
        }
        manager.notifyAll();
      }
      return response;
    } catch (error) {
      const signal = options?.signal as AbortSignal | undefined;
      turn.timing.outcome = turn.terminal ?? (signal?.aborted || (error instanceof Error && error.name === 'AbortError') ? 'cancelled' : 'failed');
      turn.timing.elapsed ??= Math.max(0, performance.now() - turn.timing.started);
      const conversation = turn.pending
        ? Object.values(manager.getState().conversations).find((item) => item.messages === turn.pending?.messages)
        : manager.getState().conversations[turn.conversationId ?? manager.getActiveConversationId() ?? ''];
      if (conversation) {
        if (!turn.message) {
          if (turn.pending && !conversation.messages.some((message) => message.role === 'user' && !turn.pending?.existingIds.has(message.id))) {
            conversation.messages.push(turn.pending.user);
          }
          turn.message = turn.pending?.bot ?? { id: crypto.randomUUID(), role: 'bot', answer: '', date: new Date(), responseTiming: turn.timing };
        }
        turn.pending = undefined;
        // The state manager removes the placeholder on rejection; keep the outcome with its turn.
        if (!conversation.messages.includes(turn.message)) conversation.messages.push(turn.message);
        manager.notifyAll();
      }
      throw error;
    } finally {
      if (current === turn) current = undefined;
    }
  };
}
