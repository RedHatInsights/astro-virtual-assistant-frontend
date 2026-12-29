import React from 'react';
import { DeepThinking, DeepThinkingProps, Message } from '@patternfly/chatbot';
import { Alert } from '@patternfly/react-core';
import { Message as MessageType } from '@redhat-cloud-services/ai-client-state';
import { MASAdditionalAttributes } from '@redhat-cloud-services/mas-client';

import MAS_BOT_ICON from '../../assets/Ask_Red_Hat_OFFICIAL-whitebackground.svg';
import MASAnswerContent from './MASAnswerContent';
import { MASWidgets } from './MASWidgets';
import { WidgetRefCache } from './widgetRefs';
import { WidgetInteractionController, isFailedTurn, isTerminalTurn } from './widgetInteractions';
import './MASThinking.scss';

export const SESSION_FAILED_TITLE = 'Something went wrong';
export const SESSION_FAILED_MESSAGE = 'This session has failed. Please contact the MAS team for assistance.';

// Builds the DeepThinkingProps for a bot message.
// - isLoading: uses PF's built-in spinner (left of toggleContent) while streaming.
// - toggleContent: plain "Thinking" label while running; "Finished thinking" when done,
//   or "Thinking failed" when the session status came back FAILED.
// - body: the indented, divider-led status message list.
function thinkingProps(message: MessageType<MASAdditionalAttributes>): DeepThinkingProps | undefined {
  const statusMessages = message.additionalAttributes?.statusMessages;
  if (message.role !== 'bot' || !Array.isArray(statusMessages) || statusMessages.length === 0) return undefined;

  const status = message.additionalAttributes?.status;
  const isFinished = isTerminalTurn(status);
  const isFailed = isFailedTurn(status);

  return {
    isLoading: !isFinished,
    toggleContent: isFailed ? 'Thinking failed' : isFinished ? 'Finished thinking' : 'Thinking',
    body: (
      <div className="mas-thinking">
        <div className="mas-thinking__divider" />
        <div className="mas-thinking__messages">
          {statusMessages.map((text, index) => (
            <p key={index}>{text}</p>
          ))}
        </div>
      </div>
    ),
  };
}

function MASMessageEntry({
  message,
  avatar,
  isCompact,
  conversationId,
  interactions,
  widgetRefs,
  isLastMessage,
}: {
  message: MessageType<MASAdditionalAttributes & { widgets?: unknown }>;
  avatar: string;
  isCompact?: boolean;
  conversationId?: string;
  interactions?: WidgetInteractionController;
  widgetRefs?: WidgetRefCache;
  isLastMessage?: boolean;
}) {
  const messageDate = message.date ? `${message.date.toLocaleDateString()} ${message.date.toLocaleTimeString()}` : '';
  const isFailed = message.role === 'bot' && isFailedTurn(message.additionalAttributes?.status);
  // A session can flip to FAILED without ever streaming an answer (e.g. the failure is
  // only discovered via the post-stream status check), which would otherwise leave
  // `answer` empty forever and strand the user on a spinner with no feedback.
  const isStreaming = message.role === 'bot' && message.answer === '' && !isFailed;
  // True once the turn reaches a terminal status (COMPLETED/FAILED/CANCELLED) — distinct
  // from `!isStreaming`, which is also true for a reopened conversation whose session is
  // still RUNNING with a pending interaction (answer already has text, but the turn hasn't
  // ended). Mid-run widgets must keep rendering in that case; they only unmount once the
  // turn actually ends, per WidgetsRefREADME.md.
  const turnEnded = message.role === 'bot' && isTerminalTurn(message.additionalAttributes?.status);

  // Thinking toggle for the last message only.
  // - Streaming: rendered via the deepThinking prop so PF places it at the bottom
  //   of the bot bubble (below the loading spinner). toggleContent has a spinner.
  // - Completed: rendered as <DeepThinking> inside beforeMainContent so it sits
  //   above both the widgets and the final answer text.
  const thinking = isLastMessage ? thinkingProps(message) : undefined;

  return (
    <>
      <Message
        id={`message-${message.id}`}
        isMarkdownDisabled={message.role === 'user'}
        isLoading={isStreaming}
        role={message.role}
        avatar={message.role === 'user' ? avatar : MAS_BOT_ICON}
        // Once a turn ends, its answer renders via afterMainContent/MASAnswerContent instead
        // (which resolves any <widget ref> tags embedded in the text) — content is left empty
        // so PF's own markdown pipeline doesn't render it a second time.
        content={turnEnded ? '' : message.answer}
        deepThinking={isStreaming ? thinking : undefined}
        extraContent={
          message.role === 'bot'
            ? {
                // Completed: Thinking toggle (if last) sits above the answer text via
                // beforeMainContent. Mid-run widgets keep rendering here too as long as the
                // turn hasn't ended (e.g. a reopened conversation still RUNNING with a
                // pending interaction) — they're only unmounted once the turn reaches a
                // terminal status, after which widget display comes solely from parsing the
                // final answer text (see WidgetsRefREADME.md / MASAnswerContent).
                // Streaming: PF ignores beforeMainContent while isLoading is true, so the
                // Thinking toggle goes through the deepThinking prop above instead.
                beforeMainContent: !isStreaming ? (
                  <>
                    {thinking && <DeepThinking {...thinking} />}
                    {isFailed && (
                      <Alert variant="danger" isInline title={SESSION_FAILED_TITLE} className="pf-v6-u-mb-sm">
                        {SESSION_FAILED_MESSAGE}
                      </Alert>
                    )}
                    {!turnEnded && (
                      <MASWidgets
                        widgets={message.additionalAttributes?.widgets}
                        sessionId={conversationId}
                        interactions={interactions}
                        turnStatus={message.additionalAttributes?.status}
                      />
                    )}
                  </>
                ) : undefined,
                afterMainContent: isStreaming ? (
                  <MASWidgets
                    widgets={message.additionalAttributes?.widgets}
                    sessionId={conversationId}
                    interactions={interactions}
                    turnStatus={message.additionalAttributes?.status}
                  />
                ) : turnEnded ? (
                  <MASAnswerContent answer={message.answer} widgetRefs={widgetRefs} sessionId={conversationId} />
                ) : undefined,
              }
            : undefined
        }
        aria-label={`${message.role === 'user' ? 'Your message' : 'AI response'}: ${
          isFailed && !message.answer ? SESSION_FAILED_MESSAGE : message.answer
        }`}
        timestamp={messageDate}
        isCompact={isCompact}
      />
    </>
  );
}

export default MASMessageEntry;
