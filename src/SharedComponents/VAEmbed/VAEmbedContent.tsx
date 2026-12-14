import React, { useEffect } from 'react';
import { ChatbotDisplayMode } from '@patternfly/chatbot';
import classnames from 'classnames';

import UniversalChatbot from '../../Components/UniversalChatbot/UniversalChatbot';
import { ChatbotProps } from '../../Components/UniversalChatbot/UniversalChatbotProvider';
import { WidgetRegistryContext } from '../../Components/MASClient/WidgetRegistryContext';
import FullscreenHost from './FullscreenHost';
import { VirtualAssistantStateSingleton, useFullscreenOrigin } from '../../utils/VirtualAssistantStateSingleton';

export interface VAEmbedContentProps extends Pick<ChatbotProps, 'managers' | 'currentModel' | 'setCurrentModel'> {
  onClose?: () => void;
  className?: string;
  widgetRegistryScope?: string;
  standalone?: boolean;
}

/** The embedded chat plus its fullscreen state. Split from VAEmbed so tests can mount it without the manager plumbing. */
const VAEmbedContent: React.FC<VAEmbedContentProps> = ({
  managers,
  currentModel,
  setCurrentModel,
  onClose,
  className,
  widgetRegistryScope,
  standalone = false,
}) => {
  const origin = useFullscreenOrigin();
  const isFullscreen = origin === 'panel';
  useEffect(() => {
    if (!isFullscreen || standalone) return;
    return () => {
      if (VirtualAssistantStateSingleton.getState().fullscreenOrigin === 'panel') {
        VirtualAssistantStateSingleton.setFullscreenOrigin(null);
      }
    };
  }, [isFullscreen, standalone]);
  const setIsFullscreen = (value: boolean) => {
    if (value) {
      VirtualAssistantStateSingleton.setFullscreenOrigin('panel');
    } else if (VirtualAssistantStateSingleton.getState().fullscreenOrigin === 'panel') {
      VirtualAssistantStateSingleton.setFullscreenOrigin(null);
    }
  };

  const handleClose = () => {
    setIsFullscreen(false);
    onClose?.();
  };

  const chat = (
    <WidgetRegistryContext.Provider value={widgetRegistryScope}>
      <UniversalChatbot
        managers={managers}
        currentModel={currentModel}
        setCurrentModel={setCurrentModel}
        setOpen={handleClose}
        displayMode={standalone ? ChatbotDisplayMode.fullscreen : ChatbotDisplayMode.embedded}
        isFullscreen={isFullscreen}
        onFullscreenChange={standalone ? undefined : setIsFullscreen}
        showFullscreenToggle={!standalone}
        showCloseButton={!!onClose}
      />
    </WidgetRegistryContext.Provider>
  );

  return standalone ? (
    chat
  ) : (
    <FullscreenHost isFullscreen={isFullscreen}>
      <div className={classnames('va-embed', { 'va-embed--fullscreen': isFullscreen }, className)}>{chat}</div>
    </FullscreenHost>
  );
};

export default VAEmbedContent;
