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
import { CompressAltIcon, ExpandAltIcon, RhUiCreateNewIcon, RhUiSidebarIcon } from '@patternfly/react-icons';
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
  return (
    <ChatbotHeader className={isCompact ? 'arh__header pf-v6-u-p-sm' : 'arh__header'}>
      <ChatbotHeaderMain>
        {/* ChatbotHeaderMenu *is* the hamburger/history control (BarsIcon). */}
        <ChatbotHeaderMenu
          isCompact={isCompact}
          // Red Hat UI sidebar icon instead of PatternFly's default BarsIcon.
          icon={
            <Icon size={isCompact ? 'lg' : 'xl'} isInline>
              <RhUiSidebarIcon />
            </Icon>
          }
          menuAriaLabel="Chat history menu"
          aria-expanded={historyDisabled ? false : conversationsDrawerOpened}
          isAriaDisabled={historyDisabled}
          tooltipContent={historyDisabled ? 'Chat history is not available for this assistant' : 'Chat history menu'}
          onMenuToggle={() => {
            if (historyDisabled) {
              return;
            }
            setConversationsDrawerOpened((prev) => !prev);
          }}
        />
        <ChatbotHeaderNewChatButton
          isCompact={true}
          // Red Hat UI create-new icon (pencil in square) instead of the package default.
          icon={
            <Icon size="lg" isInline>
              <RhUiCreateNewIcon />
            </Icon>
          }
          isAriaDisabled={!!newChatDisabledReason}
          tooltipContent={newChatDisabledReason ?? 'New chat'}
          onClick={() => {
            if (newChatDisabledReason) {
              return;
            }
            onNewChat?.();
          }}
        />

        <ChatbotHeaderTitle>
          <Title headingLevel="h1" size={isCompact ? 'md' : '2xl'}>
            {modelName}
          </Title>
        </ChatbotHeaderTitle>
      </ChatbotHeaderMain>
      <ChatbotHeaderActions>
        {currentManager?.isPreview ? <UniversalHeaderPreviewBadge /> : null}
        {/* Fullscreen toggle stays gated on setDisplayMode; RHCLOUD-53766 will supply it for embedded mode. */}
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
                {displayMode === ChatbotDisplayMode.default ? <ExpandAltIcon /> : <CompressAltIcon />}
              </Icon>
            }
          />
        )}
        {/* Embedded mode has no chat-level Close; the Help panel owns dismissal. */}
        {!isEmbedded && (
          <ChatbotHeaderCloseButton
            isCompact={isCompact}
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
