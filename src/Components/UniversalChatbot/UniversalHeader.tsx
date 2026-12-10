import {
  ChatbotDisplayMode,
  ChatbotHeader,
  ChatbotHeaderActions,
  ChatbotHeaderCloseButton,
  ChatbotHeaderMain,
  ChatbotHeaderMenu,
  ChatbotHeaderNewChatButton,
  ChatbotHeaderTitle,
} from '@patternfly/chatbot';
import { Button, Icon, Title } from '@patternfly/react-core';
import React, { useContext } from 'react';
import { RhUiCloseIcon, RhUiCompressIcon, RhUiCreateNewIcon, RhUiExpandIcon, RhUiSidebarIcon } from '@patternfly/react-icons';
import { UniversalChatbotContext } from './UniversalChatbotProvider';

import './UniversalHeader.scss';
import UniversalHeaderPreviewBadge from './UniversalHeaderPreviewBadget';

function UniversalHeader({
  scrollToBottomRef,
  conversationsDrawerOpened,
  setOpen,
  setDisplayMode,
  displayMode,
  historyManagement,
  isCompact,
  onNewChat,
  newChatDisabledReason,
}: {
  scrollToBottomRef: React.RefObject<HTMLDivElement>;
  setOpen: (open: boolean) => void;
  setDisplayMode?: React.Dispatch<React.SetStateAction<ChatbotDisplayMode>>;
  displayMode: ChatbotDisplayMode;
  conversationsDrawerOpened: boolean;
  historyManagement: boolean;
  isCompact?: boolean;
  onNewChat?: () => void;
  newChatDisabledReason?: string;
}) {
  const { setConversationsDrawerOpened, managers, currentModel } = useContext(UniversalChatbotContext);
  const currentManager = managers?.find((m) => m.model === currentModel);
  const modelName = currentManager?.modelName ?? '';
  const isEmbedded = displayMode === ChatbotDisplayMode.embedded;
  const historyDisabled = !historyManagement;
  const historyTooltip = historyDisabled ? 'Chat history is not available for this assistant' : 'Chat history menu';
  const newChatTooltip = newChatDisabledReason ?? 'New chat';
  return (
    <ChatbotHeader className={isCompact ? 'arh__header pf-v6-u-p-sm' : 'arh__header'}>
      <ChatbotHeaderMain>
        <ChatbotHeaderMenu
          isCompact={isCompact}
          icon={
            <Icon size={isCompact ? 'lg' : 'xl'} isInline>
              <RhUiSidebarIcon />
            </Icon>
          }
          menuAriaLabel="Chat history menu"
          aria-expanded={historyDisabled ? false : conversationsDrawerOpened}
          isAriaDisabled={historyDisabled}
          // PF defaults tooltip aria to 'none'; describe disabled buttons so screen readers hear the reason.
          tooltipProps={historyDisabled ? { content: historyTooltip, aria: 'describedby' } : undefined}
          tooltipContent={historyTooltip}
          onMenuToggle={() => setConversationsDrawerOpened((prev) => !prev)}
        />
        <ChatbotHeaderNewChatButton
          isCompact={isCompact}
          icon={
            <Icon size={isCompact ? 'lg' : 'xl'} isInline>
              <RhUiCreateNewIcon />
            </Icon>
          }
          isAriaDisabled={!!newChatDisabledReason}
          tooltipProps={newChatDisabledReason ? { content: newChatTooltip, aria: 'describedby' } : undefined}
          tooltipContent={newChatTooltip}
          onClick={() => onNewChat?.()}
        />

        <ChatbotHeaderTitle>
          <Title headingLevel="h1" size={isCompact ? 'md' : '2xl'}>
            {modelName}
          </Title>
        </ChatbotHeaderTitle>
      </ChatbotHeaderMain>
      <ChatbotHeaderActions>
        {currentManager?.isPreview ? <UniversalHeaderPreviewBadge /> : null}
        {/* Fullscreen stays gated on setDisplayMode; RHCLOUD-53766 supplies it for embedded mode. */}
        {setDisplayMode && (
          <Button
            variant="plain"
            className={isCompact ? 'pf-chatbot__button--toggle-menu pf-m-compact' : 'pf-chatbot__button--toggle-menu'}
            onClick={() => {
              setDisplayMode((prev) => (prev === ChatbotDisplayMode.default ? ChatbotDisplayMode.fullscreen : ChatbotDisplayMode.default));
            }}
            aria-label={displayMode === ChatbotDisplayMode.default ? 'Switch chatbot to fullscreen mode' : 'Switch to default mode'}
            icon={
              <Icon color="var(--pf-t--global--icon--color--subtle)" size={isCompact ? 'lg' : 'xl'}>
                {displayMode === ChatbotDisplayMode.default ? <RhUiExpandIcon /> : <RhUiCompressIcon />}
              </Icon>
            }
          />
        )}
        {/* Embedded has no chat-level Close; the Help panel owns dismissal. */}
        {!isEmbedded && (
          <ChatbotHeaderCloseButton
            isCompact={isCompact}
            icon={
              <Icon size={isCompact ? 'lg' : 'xl'} isInline>
                <RhUiCloseIcon />
              </Icon>
            }
            aria-label="Close AI assistant"
            onClick={() => {
              setOpen(false);
              if (scrollToBottomRef.current) {
                scrollToBottomRef.current.scrollIntoView({ behavior: 'smooth' });
              }
            }}
          />
        )}
      </ChatbotHeaderActions>
    </ChatbotHeader>
  );
}

export default UniversalHeader;
