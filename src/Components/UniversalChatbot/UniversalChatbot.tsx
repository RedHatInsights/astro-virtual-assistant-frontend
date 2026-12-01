import React, { useEffect, useRef, useState } from 'react';
import { useConversations, useInitLimitation, useIsInitializing, useSetActiveConversation } from '@redhat-cloud-services/ai-react-state';
import { Chatbot, ChatbotConversationHistoryNav, ChatbotDisplayMode } from '@patternfly/chatbot';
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

function UniversalChatbot({ setOpen, currentModel, setCurrentModel, managers, displayMode: propDisplayMode }: ChatbotProps) {
  const [displayMode, setDisplayMode] = useState<ChatbotDisplayMode>(propDisplayMode || ChatbotDisplayMode.default);
  const effectiveDisplayMode = propDisplayMode || displayMode;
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

  const isHistoryCapable = !!manager?.historyManagement;
  // ARH/MAS confirm through their footer modals; other managers rely on handleNewChat.
  const hasFunctionalNewChatPath = currentModel === Models.ASK_RED_HAT || currentModel === Models.MAS || !!manager?.handleNewChat;
  const newChatDisabledReason = !isHistoryCapable
    ? 'New chat is not available for this assistant.'
    : initLimitations?.reason === 'quota-breached'
    ? 'Conversation limit reached. New chats are unavailable until the limit resets.'
    : !hasFunctionalNewChatPath
    ? 'New chat is not available for this assistant.'
    : undefined;

  const newChatHandler = () => {
    if (newChatDisabledReason) {
      return;
    }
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
        setOpen={setOpen}
        setDisplayMode={propDisplayMode ? undefined : setDisplayMode}
        displayMode={effectiveDisplayMode}
        onNewChat={newChatHandler}
        newChatDisabledReason={newChatDisabledReason}
        isCompact
      />
      <UniversalAssistantSelection containerRef={rootElementRef} />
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
        <div ref={rootElementRef} id="ai-chatbot" aria-label="AI Assistant Chatbot" className={chatbotClassName}>
          <Chatbot displayMode={effectiveDisplayMode} isCompact>
            {drawerContent}
          </Chatbot>
        </div>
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
      <div ref={rootElementRef} id="ai-chatbot" aria-label="AI Assistant Chatbot" className={chatbotClassName}>
        <Chatbot displayMode={effectiveDisplayMode} isCompact>
          <ChatbotConversationHistoryNav
            displayMode={effectiveDisplayMode}
            isLoading={isInitializing}
            // PF defaults embedded to an inline drawer that squeezes the chat. Overlay it
            // (as standalone does) so history slides over the chat in the narrow Help panel.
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
            // Same handler as the header New Chat button; the guard handles blocked states.
            onNewChat={newChatHandler}
            newChatButtonProps={{ isAriaDisabled: !!newChatDisabledReason }}
            conversations={conversations.map((conversation) => ({
              id: conversation.id,
              text: conversation.title,
            }))}
            drawerContent={drawerContent}
            isCompact
          />
        </Chatbot>
      </div>
    </UniversalChatbotProvider>
  );
}

export default UniversalChatbot;
