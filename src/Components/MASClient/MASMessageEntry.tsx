import React from 'react';
import { DeepThinkingProps, Message } from '@patternfly/chatbot';
import { Message as MessageType } from '@redhat-cloud-services/ai-client-state';
import { MASAdditionalAttributes } from '@redhat-cloud-services/mas-client';

import MAS_BOT_ICON from '../../assets/Ask_Red_Hat_OFFICIAL-whitebackground.svg';
import { MASWidgets } from './MASWidgets';
import { WidgetInteractionController, isTerminalTurn } from './widgetInteractions';
import './MASThinking.scss';

// Builds the "Thinking" toggle shown under a bot message from the `status`
// events mas-client collects on the stream (see MASAdditionalAttributes.statusMessages) —
// the running narration of what the agentic workflow is doing behind the
// scenes (e.g. "Checking latest RHEL 9 CVEs..."), not the final answer.
function thinkingProps(message: MessageType<MASAdditionalAttributes>): DeepThinkingProps | undefined {
  const statusMessages = message.additionalAttributes?.statusMessages;
  if (message.role !== 'bot' || !Array.isArray(statusMessages) || statusMessages.length === 0) return undefined;

  return {
    toggleContent: isTerminalTurn(message.additionalAttributes?.status) ? 'Finished thinking' : 'Thinking',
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

  return (
    <>
      <Message
        id={`message-${message.id}`}
        isMarkdownDisabled={message.role === 'user'}
        isLoading={isStreaming}
        role={message.role}
        avatar={message.role === 'user' ? avatar : MAS_BOT_ICON}
        content={message.answer}
        deepThinking={isLastMessage ? thinkingProps(message) : undefined}
        extraContent={
          message.role === 'bot'
            ? {
                // While streaming the bot answer is empty and PF renders a
                // loading spinner — beforeMainContent is not rendered during
                // that phase, so keep widgets in afterMainContent (below the
                // spinner). Once the answer arrives, move widgets into
                // beforeMainContent so they appear above the final answer text,
                // matching the layout: user question → widgets → final answer.
                beforeMainContent: !isStreaming ? (
                  <MASWidgets
                    widgets={message.additionalAttributes?.widgets}
                    sessionId={conversationId}
                    interactions={interactions}
                    turnStatus={message.additionalAttributes?.status}
                  />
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
