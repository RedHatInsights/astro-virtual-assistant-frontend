import React, { Dispatch, PropsWithChildren } from 'react';
import { IAIClient } from '@redhat-cloud-services/ai-client-common';
import { ChatbotDisplayMode } from '@patternfly/chatbot';

import { Models, StateManagerConfiguration } from '../../aiClients/types';

export type UniversalChatbotContextType = {
  currentModel?: Models;
  setCurrentModel: (model: Models) => void;
  showNewConversationWarning: boolean;
  setConversationsDrawerOpened: Dispatch<React.SetStateAction<boolean>>;
  setShowNewConversationWarning: Dispatch<React.SetStateAction<boolean>>;
  rootElementRef: React.RefObject<HTMLDivElement>;
  managers: StateManagerConfiguration<IAIClient>[] | undefined;
  displayMode?: ChatbotDisplayMode;
};

export type ChatbotProps = {
  setOpen: (isOpen: boolean) => void;
  /** Base display mode (e.g. embedded in the Help panel); the header toggle switches to fullscreen and back to this mode. */
  displayMode?: ChatbotDisplayMode;
  /** Controlled fullscreen state. Only used together with `onFullscreenChange`; otherwise the chatbot keeps its own. */
  isFullscreen?: boolean;
  /** Lets a host own fullscreen state (and where the chat is mounted) so toggling does not remount the chat. */
  onFullscreenChange?: (isFullscreen: boolean) => void;
  /** Whether fullscreen shows a Close control. Defaults to true; VAEmbed hides it when the host gave no `onClose`. */
  showCloseButton?: boolean;
  /** A standalone fullscreen chat has no smaller view to restore. */
  showFullscreenToggle?: boolean;
} & Pick<UniversalChatbotContextType, 'currentModel' | 'managers' | 'setCurrentModel'>;

export const UniversalChatbotContext = React.createContext<UniversalChatbotContextType>({
  showNewConversationWarning: false,
  currentModel: Models.ASK_RED_HAT,
  setCurrentModel: () => undefined,
  setConversationsDrawerOpened: () => undefined,
  rootElementRef: React.createRef<HTMLDivElement>(),
  setShowNewConversationWarning: () => undefined,
  managers: undefined,
  displayMode: undefined,
});

const UniversalChatbotProvider = ({
  children,
  currentModel,
  setCurrentModel,
  setConversationsDrawerOpened,
  rootElementRef,
  showNewConversationWarning,
  setShowNewConversationWarning,
  managers,
  displayMode,
}: PropsWithChildren<UniversalChatbotContextType>) => {
  return (
    <UniversalChatbotContext.Provider
      value={{
        currentModel,
        setCurrentModel,
        setConversationsDrawerOpened,
        rootElementRef,
        showNewConversationWarning,
        setShowNewConversationWarning,
        managers,
        displayMode,
      }}
    >
      {children}
    </UniversalChatbotContext.Provider>
  );
};

export default UniversalChatbotProvider;
