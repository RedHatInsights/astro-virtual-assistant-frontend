import React from 'react';
import { createPortal } from 'react-dom';
import VAEmbed from '../VAEmbed/VAEmbed';
import { VirtualAssistantStateSingleton, useFullscreenOrigin } from '../../utils/VirtualAssistantStateSingleton';

export interface StandaloneFullscreenHostProps {
  /** Chrome-registered federation scope for the shared MAS widget registry. */
  widgetRegistryScope?: string;
}

const closeStandalone = () => {
  if (VirtualAssistantStateSingleton.getState().fullscreenOrigin === 'standalone') {
    VirtualAssistantStateSingleton.setFullscreenOrigin(null);
  }
};

/** Mount once under Chrome's Router, Scalprum and feature-flag providers, outside the Help panel. */
const StandaloneFullscreenHost: React.FC<StandaloneFullscreenHostProps> = (props) => {
  const origin = useFullscreenOrigin();
  return origin === 'standalone'
    ? createPortal(
        <div className="virtualAssistant">
          <div className="va-embed va-embed--fullscreen">
            <VAEmbed {...props} standalone onClose={closeStandalone} />
          </div>
        </div>,
        document.body
      )
    : null;
};

export default StandaloneFullscreenHost;
