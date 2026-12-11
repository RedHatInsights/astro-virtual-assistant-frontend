import React from 'react';
import { AIStateProvider } from '@redhat-cloud-services/ai-react-state';
import { Bullseye, Content, Spinner } from '@patternfly/react-core';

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
}

/**
 * VAEmbed - A version of the Virtual Assistant that can be embedded
 * within other components (e.g., help panels, sidebars) rather than rendered as a floating overlay.
 *
 * Unlike AstroVirtualAssistant, which renders to document.body, this component renders inline in the
 * host's tree. Fullscreen temporarily moves it to document.body (see FullscreenHost).
 */
const VAEmbed: React.FC<VAEmbedProps> = ({ onClose, className, widgetRegistryScope }) => {
  const { currentModel, managers, setCurrentModel } = useStateManager(true);
  const stateManager = managers && currentModel ? managers.find((m) => m.model === currentModel)?.stateManager : undefined;

  // Managers still loading (undefined = hooks not yet resolved)
  if (managers === undefined) {
    return (
      <Bullseye>
        <Spinner size="lg" aria-label="Loading Virtual Assistant" />
      </Bullseye>
    );
  }

  // Managers resolved but none available
  if (managers.length === 0 || !currentModel || !stateManager) {
    return (
      <Bullseye>
        <Content component="p">No assistant is currently available.</Content>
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
      />
    </AIStateProvider>
  );
};

export default VAEmbed;
