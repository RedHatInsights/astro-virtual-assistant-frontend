import { useContext } from 'react';
import { ChatbotDisplayMode } from '@patternfly/chatbot';
import { UniversalChatbotContext } from './UniversalChatbotProvider';

// Embedded mode sits inside the Help panel, which clips overlays, so attach them to the body instead.
export function useModalAppendTo(): HTMLElement {
  const { rootElementRef, displayMode } = useContext(UniversalChatbotContext);
  return displayMode === ChatbotDisplayMode.embedded ? document.body : rootElementRef.current || document.body;
}
