import React from 'react';
import { DeepThinking, DeepThinkingProps, Message } from '@patternfly/chatbot';
import { Spinner } from '@patternfly/react-core';
import { Message as MessageType } from '@redhat-cloud-services/ai-client-state';
import { MASAdditionalAttributes } from '@redhat-cloud-services/mas-client';

import MAS_BOT_ICON from '../../assets/Ask_Red_Hat_OFFICIAL-whitebackground.svg';
import { MASWidgets } from './MASWidgets';
import { WidgetInteractionController, isTerminalTurn } from './widgetInteractions';
import './MASThinking.scss';

// Builds the DeepThinkingProps for a bot message.
// - toggleContent: spinner + "Thinking" while streaming; "Finished thinking" when done.
// - body: the indented, divider-led status message list.
function thinkingProps(
  message: MessageType<MASAdditionalAttributes>,
  isStreaming: boolean
): DeepThinkingProps | undefined {
  const statusMessages = message.additionalAttributes?.statusMessages;
  if (message.role !== 'bot' || !Array.isArray(statusMessages) || statusMessages.length === 0) return undefined;

  const isFinished = isTerminalTurn(message.additionalAttributes?.status);

  return {
    toggleContent: isFinished ? (
      'Finished thinking'
    ) : (
      <span className="mas-thinking__toggle-label">
        <Spinner size="sm" aria-label="Thinking" />
        Thinking
      </span>
    ),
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
  isLastMessage,
}: {
  message: MessageType<MASAdditionalAttributes & { widgets?: unknown }>;
  avatar: string;
  isCompact?: boolean;
  conversationId?: string;
  interactions?: WidgetInteractionController;
  isLastMessage?: boolean;
}) {
  const messageDate = message.date ? `${message.date.toLocaleDateString()} ${message.date.toLocaleTimeString()}` : '';
  const isStreaming = message.role === 'bot' && message.answer === '';

  // Thinking toggle for the last message only.
  // - Streaming: rendered via the deepThinking prop so PF places it at the bottom
  //   of the bot bubble (below the loading spinner). toggleContent has a spinner.
  // - Completed: rendered as <DeepThinking> inside beforeMainContent so it sits
  //   above both the widgets and the final answer text.
  const thinking = isLastMessage ? thinkingProps(message, isStreaming) : undefined;

  return (
    <>
      <Message
        id={`message-${message.id}`}
        isMarkdownDisabled={message.role === 'user'}
        isLoading={isStreaming}
        role={message.role}
        avatar={message.role === 'user' ? avatar : MAS_BOT_ICON}
        content={message.answer}
        deepThinking={isStreaming ? thinking : undefined}
        extraContent={
          message.role === 'bot'
            ? {
                // Completed: Thinking toggle (if last) + widgets sit above the
                // answer text via beforeMainContent.
                // Streaming: PF ignores beforeMainContent while isLoading is true,
                // so widgets stay in afterMainContent (below the spinner) and the
                // Thinking toggle goes through the deepThinking prop above.
                beforeMainContent: !isStreaming ? (
                  <>
                    {thinking && <DeepThinking {...thinking} />}
                    <MASWidgets
                      widgets={message.additionalAttributes?.widgets}
                      sessionId={conversationId}
                      interactions={interactions}
                      turnStatus={message.additionalAttributes?.status}
                    />
                  </>
                ) : undefined,
                afterMainContent: isStreaming ? (
                  <MASWidgets
                    widgets={message.additionalAttributes?.widgets}
                    sessionId={conversationId}
                    interactions={interactions}
                    turnStatus={message.additionalAttributes?.status}
                  />
                ) : undefined,
              }
            : undefined
        }
        aria-label={`${message.role === 'user' ? 'Your message' : 'AI response'}: ${message.answer}`}
        timestamp={messageDate}
        isCompact={isCompact}
      />
    </>
  );
}

export default MASMessageEntry;
