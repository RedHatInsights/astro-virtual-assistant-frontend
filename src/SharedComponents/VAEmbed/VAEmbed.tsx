import React from 'react';
import { AIStateProvider } from '@redhat-cloud-services/ai-react-state';
import { Bullseye, Button, Content, Spinner } from '@patternfly/react-core';

import useStateManager from '../../aiClients/useStateManager';
import VAEmbedContent from './VAEmbedContent';

import './VAEmbed.scss';

export interface VAEmbedProps {
  /** Called when the user closes the assistant from fullscreen. Without it, fullscreen shows Restore only. */
  onClose?: () => void;
  /** Additional CSS class name for custom styling */
  className?: string;
  /** Chrome-registered federation scope for the shared MAS widget registry. */
  widgetRegistryScope?: string;
  /** Internal standalone presentation; does not require an embedded panel. */
  standalone?: boolean;
}

/**
 * VAEmbed - A version of the Virtual Assistant that can be embedded
 * within other components (e.g., help panels, sidebars) rather than rendered as a floating overlay.
 *
 * Unlike AstroVirtualAssistant, which renders to document.body, this component renders inline in the
 * host's tree. Fullscreen temporarily moves it to document.body (see FullscreenHost).
 */
const VAEmbed: React.FC<VAEmbedProps> = ({ onClose, className, widgetRegistryScope, standalone = false }) => {
  const { currentModel, managers, setCurrentModel } = useStateManager(true);
  const stateManager = managers && currentModel ? managers.find((m) => m.model === currentModel)?.stateManager : undefined;

  // Managers still loading (undefined = hooks not yet resolved)
  if (managers === undefined || managers.length === 0 || !currentModel || !stateManager) {
    return (
      <Bullseye className={standalone ? 'va-embed__status' : undefined}>
        <div>
          {managers === undefined ? (
            <Spinner size="lg" aria-label="Loading Virtual Assistant" />
          ) : (
            <Content component="p">No assistant is currently available.</Content>
          )}
          {standalone && (
            <Button variant="link" onClick={onClose}>
              Close AI assistant
            </Button>
          )}
        </div>
      </Bullseye>
    );
  }

  return (
    <AIStateProvider stateManager={stateManager}>
      <VAEmbedContent
        managers={managers}
        currentModel={currentModel}
        setCurrentModel={setCurrentModel}
        onClose={onClose}
        className={className}
        widgetRegistryScope={widgetRegistryScope}
        standalone={standalone}
      />
    </AIStateProvider>
  );
};

export default VAEmbed;
