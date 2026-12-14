import React, { useEffect, useRef, useState } from 'react';
import { useConversations, useInitLimitation, useIsInitializing, useSetActiveConversation } from '@redhat-cloud-services/ai-react-state';
import { Chatbot, ChatbotConversationHistoryNav, ChatbotDisplayMode } from '@patternfly/chatbot';
import { RhUiCreateNewIcon } from '@patternfly/react-icons';
import useChrome from '@redhat-cloud-services/frontend-components/useChrome';
import classnames from 'classnames';

import UniversalChatbotProvider, { ChatbotProps } from './UniversalChatbotProvider';
import emptyAvatar from '../../assets/img_avatar.svg';
import useScrollToBottom from './useScrollToBottom';
import UniversalHeader from './UniversalHeader';
import UniversalFooter from './UniversalFooter';
import UniversalMessages from './UniversalMessages';
import UniversalAssistantSelection from './UniversalAssistantSelection';
import { Models } from '../../aiClients/types';

import '@patternfly/chatbot/dist/css/main.css';

const NEW_CHAT_UNAVAILABLE_REASON = 'New chat is not available for this assistant.';
const NEW_CHAT_QUOTA_REASON = 'Conversation limit reached. New chats are unavailable until the limit resets.';
const NEW_CHAT_INITIALIZING_REASON = 'New chat is not available while the assistant is loading.';

function getNewChatDisabledReason(isHistoryCapable: boolean, isQuotaBreached: boolean, hasNewChatPath: boolean): string | undefined {
  if (!isHistoryCapable) {
    return NEW_CHAT_UNAVAILABLE_REASON;
  }
  if (isQuotaBreached) {
    return NEW_CHAT_QUOTA_REASON;
  }
  return hasNewChatPath ? undefined : NEW_CHAT_UNAVAILABLE_REASON;
}

function UniversalChatbot({
  setOpen,
  currentModel,
  setCurrentModel,
  managers,
  displayMode: propDisplayMode,
  isFullscreen: controlledFullscreen,
  onFullscreenChange,
  showCloseButton = true,
  showFullscreenToggle = true,
}: ChatbotProps) {
  // The prop is the base mode; the header toggle switches between it and fullscreen.
  // A host (VAEmbed) may own the fullscreen state; otherwise it is local.
  const baseDisplayMode = propDisplayMode ?? ChatbotDisplayMode.default;
  const [localFullscreen, setLocalFullscreen] = useState(false);
  const isFullscreen = onFullscreenChange ? !!controlledFullscreen : localFullscreen;
  const setFullscreen = onFullscreenChange ?? setLocalFullscreen;
  const effectiveDisplayMode = isFullscreen ? ChatbotDisplayMode.fullscreen : baseDisplayMode;
  const [isBannerOpen, setIsBannerOpen] = useState(true);
  const [username, setUsername] = useState('');
  const [avatar, setAvatar] = useState(emptyAvatar);

  const rootElementRef = useRef<HTMLDivElement>(null);
  const conversations = useConversations();
  const isInitializing = useIsInitializing();
  const setActiveConversation = useSetActiveConversation();
  const scrollToBottomRef = useScrollToBottom(isBannerOpen);
  const initLimitations = useInitLimitation();
  const [conversationsDrawerOpened, setConversationsDrawerOpened] = useState(false);
  const [showNewConversationWarning, setShowNewConversationWarning] = useState(false);
  const chrome = useChrome();

  async function handleUserSetup() {
    let user;
    try {
      user = await chrome.auth.getUser();
    } catch (e) {
      console.error('Failed to get user', e);
    }
    if (user) {
      const url = `https://access.redhat.com/api/users/avatar/${user.identity.user?.username ?? ''}/`;
      // check if the image loads before setting state
      const img = new Image();
      img.src = url;
      img.onload = () => {
        if (img.width === 140) {
          setAvatar(img.src);
        }
      };
      setUsername(user.identity.user?.username ?? '');
    }
  }
  useEffect(() => {
    handleUserSetup();
  }, [chrome.auth.token]);

  const manager = managers?.find((m) => m.model === currentModel);

  // ARH/MAS confirm through their footer modals; other managers rely on handleNewChat.
  const hasNewChatPath = currentModel === Models.ASK_RED_HAT || currentModel === Models.MAS || !!manager?.handleNewChat;
  const newChatDisabledReason = isInitializing
    ? NEW_CHAT_INITIALIZING_REASON
    : getNewChatDisabledReason(!!manager?.historyManagement, initLimitations?.reason === 'quota-breached', hasNewChatPath);

  const newChatHandler = () => {
    if (newChatDisabledReason) {
      return;
    }
    // TODO: figure out nice way to handle custom conversation creation flow
    if (currentModel === Models.ASK_RED_HAT || currentModel === Models.MAS) {
      setShowNewConversationWarning(true);
    }
    manager?.handleNewChat?.(setConversationsDrawerOpened);
  };

  useEffect(() => {
    if (manager) {
      // notify any subscribed components that the manager has changed and they should re-render
      manager.stateManager.notifyAll();
    }
  }, [manager]);

  // Announce mode changes for screen readers.
  const [modeAnnouncement, setModeAnnouncement] = useState('');
  const previousFullscreen = useRef(isFullscreen);
  useEffect(() => {
    if (previousFullscreen.current !== isFullscreen) {
      previousFullscreen.current = isFullscreen;
      setModeAnnouncement(isFullscreen ? 'Assistant expanded to fullscreen' : 'Assistant restored');
    }
  }, [isFullscreen]);

  // PF's default Escape handling ignores button targets, so close the embedded drawer ourselves.
  const handleDrawerKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Escape' || !conversationsDrawerOpened || effectiveDisplayMode !== ChatbotDisplayMode.embedded) {
      return;
    }
    event.stopPropagation();
    setConversationsDrawerOpened(false);
    rootElementRef.current?.querySelector<HTMLElement>('button[aria-label="Chat history menu"]')?.focus();
  };

  const FooterComponent = manager?.FooterComponent ?? UniversalFooter;
  const chatbotClassName = classnames({
    'universal-chatbot-relative': effectiveDisplayMode !== ChatbotDisplayMode.fullscreen,
  });

  const drawerContent = (
    <>
      <UniversalHeader
        historyManagement={!!manager?.historyManagement}
        conversationsDrawerOpened={conversationsDrawerOpened}
        scrollToBottomRef={scrollToBottomRef}
        setOpen={() => {
          // Leave fullscreen first so a host that keeps the chat mounted doesn't leave it over the page.
          setFullscreen(false);
          setOpen(false);
        }}
        onToggleFullscreen={showFullscreenToggle ? () => setFullscreen(!isFullscreen) : undefined}
        showClose={showCloseButton}
        displayMode={effectiveDisplayMode}
        onNewChat={newChatHandler}
        newChatDisabledReason={newChatDisabledReason}
        isCompact
      />
      <UniversalAssistantSelection />
      <UniversalMessages
        isBannerOpen={isBannerOpen}
        avatar={avatar}
        username={username}
        scrollToBottomRef={scrollToBottomRef}
        setIsBannerOpen={setIsBannerOpen}
        MessageEntryComponent={manager?.MessageEntryComponent}
        isCompact
        welcome={manager?.welcome}
      />
      <FooterComponent streamMessages={!!manager?.streamMessages} isCompact />
    </>
  );

  const renderChatbot = (content: React.ReactNode) => (
    <div ref={rootElementRef} id="ai-chatbot" aria-label="AI Assistant Chatbot" className={chatbotClassName} onKeyDown={handleDrawerKeyDown}>
      <Chatbot displayMode={effectiveDisplayMode} isCompact>
        {content}
      </Chatbot>
      <div className="pf-v6-screen-reader" role="status" aria-live="polite">
        {modeAnnouncement}
      </div>
    </div>
  );

  if (!manager?.historyManagement) {
    return (
      <UniversalChatbotProvider
        currentModel={currentModel}
        setCurrentModel={setCurrentModel}
        setConversationsDrawerOpened={setConversationsDrawerOpened}
        rootElementRef={rootElementRef}
        setShowNewConversationWarning={setShowNewConversationWarning}
        showNewConversationWarning={showNewConversationWarning}
        managers={managers}
        displayMode={effectiveDisplayMode}
      >
        {renderChatbot(drawerContent)}
      </UniversalChatbotProvider>
    );
  }

  return (
    <UniversalChatbotProvider
      currentModel={currentModel}
      setCurrentModel={setCurrentModel}
      setConversationsDrawerOpened={setConversationsDrawerOpened}
      rootElementRef={rootElementRef}
      setShowNewConversationWarning={setShowNewConversationWarning}
      showNewConversationWarning={showNewConversationWarning}
      managers={managers}
      displayMode={effectiveDisplayMode}
    >
      {renderChatbot(
        <ChatbotConversationHistoryNav
          displayMode={effectiveDisplayMode}
          isLoading={isInitializing}
          // Overlay history instead of squeezing the chat in the narrow Help panel.
          isInline={effectiveDisplayMode === ChatbotDisplayMode.fullscreen}
          isDrawerOpen={conversationsDrawerOpened}
          onDrawerToggle={() => setConversationsDrawerOpened((prev) => !prev)}
          setIsDrawerOpen={setConversationsDrawerOpened}
          onSelectActiveItem={(_e, conversationId) => {
            setActiveConversation(`${conversationId}`);
            if (effectiveDisplayMode !== ChatbotDisplayMode.fullscreen) {
              setConversationsDrawerOpened(false);
            }
          }}
          onNewChat={newChatHandler}
          newChatButtonProps={{ icon: <RhUiCreateNewIcon />, isAriaDisabled: !!newChatDisabledReason }}
          conversations={conversations.map((conversation) => ({
            id: conversation.id,
            text: conversation.title,
          }))}
          drawerContent={drawerContent}
          isCompact
        />
      )}
    </UniversalChatbotProvider>
  );
}

export default UniversalChatbot;
