import React, { useState } from 'react';
import { ChatbotDisplayMode } from '@patternfly/chatbot';
import classnames from 'classnames';

import UniversalChatbot from '../../Components/UniversalChatbot/UniversalChatbot';
import { ChatbotProps } from '../../Components/UniversalChatbot/UniversalChatbotProvider';
import { WidgetRegistryContext } from '../../Components/MASClient/WidgetRegistryContext';
import FullscreenHost from './FullscreenHost';

export interface VAEmbedContentProps extends Pick<ChatbotProps, 'managers' | 'currentModel' | 'setCurrentModel'> {
  onClose?: () => void;
  className?: string;
  widgetRegistryScope?: string;
}

/** The embedded chat plus its fullscreen state. Split from VAEmbed so tests can mount it without the manager plumbing. */
const VAEmbedContent: React.FC<VAEmbedContentProps> = ({ managers, currentModel, setCurrentModel, onClose, className, widgetRegistryScope }) => {
  // Owned here, above the chat, so toggling never remounts it.
  const [isFullscreen, setIsFullscreen] = useState(false);

  const handleClose = () => {
    setIsFullscreen(false);
    onClose?.();
  };

  return (
    <FullscreenHost isFullscreen={isFullscreen}>
      <div className={classnames('va-embed', { 'va-embed--fullscreen': isFullscreen }, className)}>
        <WidgetRegistryContext.Provider value={widgetRegistryScope}>
          <UniversalChatbot
            managers={managers}
            currentModel={currentModel}
            setCurrentModel={setCurrentModel}
            setOpen={handleClose}
            displayMode={ChatbotDisplayMode.embedded}
            isFullscreen={isFullscreen}
            onFullscreenChange={setIsFullscreen}
            // Without a host callback, Close would only restore.
            showCloseButton={!!onClose}
          />
        </WidgetRegistryContext.Provider>
      </div>
    </FullscreenHost>
  );
};

export default VAEmbedContent;
