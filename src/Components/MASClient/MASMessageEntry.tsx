import React from 'react';
import { DeepThinking, DeepThinkingProps, Message } from '@patternfly/chatbot';
import { Alert } from '@patternfly/react-core';
import { Message as MessageType } from '@redhat-cloud-services/ai-client-state';
import { MASAdditionalAttributes } from '@redhat-cloud-services/mas-client';

import MAS_BOT_ICON from '../../assets/Ask_Red_Hat_OFFICIAL-whitebackground.svg';
import { MASWidgets } from './MASWidgets';
import { WidgetInteractionController, isCancelledTurn, isFailedTurn, isTerminalTurn } from './widgetInteractions';
import './MASThinking.scss';

export const SESSION_FAILED_TITLE = 'Something went wrong';
export const SESSION_FAILED_MESSAGE = 'This session has failed. Please contact the MAS team for assistance.';
export const SESSION_CANCELLED_TITLE = 'Workflow stopped';
export const SESSION_CANCELLED_MESSAGE = 'You stopped this workflow before it finished. Send a new message to start another one.';

// Builds the DeepThinkingProps for a bot message.
// - isLoading: uses PF's built-in spinner (left of toggleContent) while streaming.
// - toggleContent: plain "Thinking" label while running; "Finished thinking" when done,
//   "Thinking failed" when the session status came back FAILED, or "Thinking stopped"
//   when the user cancelled it mid-run.
// - body: the indented, divider-led status message list.
function thinkingProps(message: MessageType<MASAdditionalAttributes>): DeepThinkingProps | undefined {
  const statusMessages = message.additionalAttributes?.statusMessages;
  if (message.role !== 'bot' || !Array.isArray(statusMessages) || statusMessages.length === 0) return undefined;

  const status = message.additionalAttributes?.status;
  const isFinished = isTerminalTurn(status);
  const isFailed = isFailedTurn(status);
  const isCancelled = isCancelledTurn(status);

  return {
    isLoading: !isFinished,
    toggleContent: isFailed ? 'Thinking failed' : isCancelled ? 'Thinking stopped' : isFinished ? 'Finished thinking' : 'Thinking',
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
  const isFailed = message.role === 'bot' && isFailedTurn(message.additionalAttributes?.status);
  const isCancelled = message.role === 'bot' && isCancelledTurn(message.additionalAttributes?.status);
  // A session can flip to FAILED/CANCELLED without ever streaming an answer (e.g. the
  // failure is only discovered via the post-stream status check, or the user stopped it
  // before any output arrived), which would otherwise leave `answer` empty forever and
  // strand the user on a spinner with no feedback.
  const isStreaming = message.role === 'bot' && message.answer === '' && !isFailed && !isCancelled;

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
                    {isFailed && (
                      <Alert variant="danger" isInline title={SESSION_FAILED_TITLE} className="pf-v6-u-mb-sm">
                        {SESSION_FAILED_MESSAGE}
                      </Alert>
                    )}
                    {isCancelled && (
                      <Alert variant="info" isInline title={SESSION_CANCELLED_TITLE} className="pf-v6-u-mb-sm">
                        {SESSION_CANCELLED_MESSAGE}
                      </Alert>
                    )}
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
        aria-label={`${message.role === 'user' ? 'Your message' : 'AI response'}: ${
          !message.answer && isFailed ? SESSION_FAILED_MESSAGE : !message.answer && isCancelled ? SESSION_CANCELLED_MESSAGE : message.answer
        }`}
        timestamp={messageDate}
        isCompact={isCompact}
      />
    </>
  );
}

export default MASMessageEntry;
