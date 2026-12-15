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
import { Button, Icon, Title, Tooltip } from '@patternfly/react-core';
import React, { useContext } from 'react';
import { RhUiCloseIcon, RhUiCompressIcon, RhUiCreateNewIcon, RhUiExpandIcon, RhUiSidebarIcon } from '@patternfly/react-icons';
import { UniversalChatbotContext } from './UniversalChatbotProvider';

import './UniversalHeader.scss';
import UniversalHeaderPreviewBadge from './UniversalHeaderPreviewBadget';

function UniversalHeader({
  scrollToBottomRef,
  conversationsDrawerOpened,
  setOpen,
  onToggleFullscreen,
  showClose = true,
  displayMode,
  historyManagement,
  isCompact,
  onNewChat,
  newChatDisabledReason,
}: {
  scrollToBottomRef: React.RefObject<HTMLDivElement>;
  setOpen: (open: boolean) => void;
  /** Enters fullscreen, or restores the base mode when already fullscreen. The toggle is hidden when omitted. */
  onToggleFullscreen?: () => void;
  /** Whether the Close control is rendered outside embedded mode. Defaults to true. */
  showClose?: boolean;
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
  const isFullscreen = displayMode === ChatbotDisplayMode.fullscreen;
  const historyDisabled = !historyManagement;
  const historyTooltip = historyDisabled ? 'Chat history is not available for this assistant' : 'Chat history menu';
  const newChatTooltip = newChatDisabledReason ?? 'New chat';
  const fullscreenLabel = isFullscreen ? 'Switch to default mode' : 'Switch chatbot to fullscreen mode';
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
        {/* Fullscreen toggle switches between the base mode and fullscreen (RHCLOUD-53766). */}
        {onToggleFullscreen && (
          // Plain PF Button has no tooltip support; wrap it in a Tooltip like the chatbot header
          // components do. aria="none" keeps the tooltip visual-only — the button's aria-label
          // is the accessible name, preventing duplicate screen reader announcements.
          // Hover-only: FullscreenHost restores focus here on mode switches, which would flash a focus-triggered tooltip.
          <Tooltip content={fullscreenLabel} position="bottom" aria="none" trigger="mouseenter">
            <Button
              variant="plain"
              // FullscreenHost's focus-restore target; the PF class alone matches every header button.
              className={
                isCompact
                  ? 'pf-chatbot__button--toggle-menu universal-chatbot__button--toggle-fullscreen pf-m-compact'
                  : 'pf-chatbot__button--toggle-menu universal-chatbot__button--toggle-fullscreen'
              }
              onClick={onToggleFullscreen}
              aria-label={fullscreenLabel}
              icon={
                <Icon color="var(--pf-t--global--icon--color--subtle)" size={isCompact ? 'lg' : 'xl'}>
                  {isFullscreen ? <RhUiCompressIcon /> : <RhUiExpandIcon />}
                </Icon>
              }
            />
          </Tooltip>
        )}
        {/* Embedded has no chat-level Close; the Help panel owns dismissal. */}
        {!isEmbedded && showClose && (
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
