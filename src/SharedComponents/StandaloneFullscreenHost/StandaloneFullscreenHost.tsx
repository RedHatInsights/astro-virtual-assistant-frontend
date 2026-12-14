import React from 'react';
import { createPortal } from 'react-dom';
import { ChatbotDisplayMode } from '@patternfly/chatbot';
import { Bullseye, Button, Content, Spinner } from '@patternfly/react-core';
import { AIStateProvider } from '@redhat-cloud-services/ai-react-state';

import useStateManager from '../../aiClients/useStateManager';
import UniversalChatbot from '../../Components/UniversalChatbot/UniversalChatbot';
import { WidgetRegistryContext } from '../../Components/MASClient/WidgetRegistryContext';
import { VirtualAssistantStateSingleton, useIsStandaloneFullscreenOpen } from '../../utils/VirtualAssistantStateSingleton';

import './StandaloneFullscreenHost.scss';

export interface StandaloneFullscreenHostProps {
  /** Chrome-registered federation scope for the shared MAS widget registry. */
  widgetRegistryScope?: string;
}

const closeStandalone = () => VirtualAssistantStateSingleton.setStandaloneFullscreenOpen(false);

const StandaloneContent: React.FC<StandaloneFullscreenHostProps> = ({ widgetRegistryScope }) => {
  const { currentModel, managers, setCurrentModel } = useStateManager(true);
  const stateManager = managers?.find((manager) => manager.model === currentModel)?.stateManager;

  if (!stateManager) {
    return (
      <Bullseye className="standalone-fullscreen__status">
        <div>
          {managers === undefined ? (
            <Spinner size="lg" aria-label="Loading Virtual Assistant" />
          ) : (
            <Content>No assistant is currently available.</Content>
          )}
          <Button variant="link" onClick={closeStandalone}>
            Close AI assistant
          </Button>
        </div>
      </Bullseye>
    );
  }

  return (
    <WidgetRegistryContext.Provider value={widgetRegistryScope}>
      <AIStateProvider stateManager={stateManager}>
        <UniversalChatbot
          managers={managers}
          currentModel={currentModel}
          setCurrentModel={setCurrentModel}
          setOpen={closeStandalone}
          displayMode={ChatbotDisplayMode.fullscreen}
          showFullscreenToggle={false}
        />
      </AIStateProvider>
    </WidgetRegistryContext.Provider>
  );
};

/** Mount once under Chrome's Router, Scalprum and feature-flag providers, outside the Help panel. */
const StandaloneFullscreenHost: React.FC<StandaloneFullscreenHostProps> = (props) => {
  const isOpen = useIsStandaloneFullscreenOpen();
  return isOpen
    ? createPortal(
        <div className="virtualAssistant">
          <div className="standalone-fullscreen">
            <StandaloneContent {...props} />
          </div>
        </div>,
        document.body
      )
    : null;
};

export default StandaloneFullscreenHost;
