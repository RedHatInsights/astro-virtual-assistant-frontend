import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { FocusTrap } from '@patternfly/react-core';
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

const StandaloneFullscreenView: React.FC<StandaloneFullscreenHostProps> = (props) => {
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let focused: HTMLElement | null = null;
    const rememberFocus = (event: FocusEvent) => {
      if (event.target instanceof HTMLElement) focused = event.target;
    };
    // The loading view can remove an ancestor of the focused button, not just the button itself.
    const observer = new MutationObserver(() => {
      if (focused && !focused.isConnected && document.activeElement === document.body) root.focus();
    });
    root.addEventListener('focusin', rememberFocus);
    observer.observe(root, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      root.removeEventListener('focusin', rememberFocus);
    };
  }, []);
  return (
    <div className="virtualAssistant">
      <FocusTrap
        ref={rootRef}
        className="va-embed va-embed--fullscreen"
        role="dialog"
        aria-modal="true"
        aria-label="AI assistant"
        data-va-fullscreen-dialog="true"
        tabIndex={-1}
        focusTrapOptions={{ fallbackFocus: () => rootRef.current ?? document.body, escapeDeactivates: false }}
      >
        <VAEmbed {...props} standalone onClose={closeStandalone} />
      </FocusTrap>
    </div>
  );
};

/** Mount once under Chrome's Router, Scalprum and feature-flag providers, outside the Help panel. */
const StandaloneFullscreenHost: React.FC<StandaloneFullscreenHostProps> = (props) => {
  const origin = useFullscreenOrigin();
  return origin === 'standalone' ? createPortal(<StandaloneFullscreenView {...props} />, document.body) : null;
};

export default StandaloneFullscreenHost;
