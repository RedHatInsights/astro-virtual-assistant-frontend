import React, { useRef } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { UniversalChatbotContext, UniversalChatbotContextType } from '../UniversalChatbotProvider';
import UniversalHeader from '../UniversalHeader';
import { Models } from '../../../aiClients/types';

jest.mock('@redhat-cloud-services/frontend-components/useChrome', () => ({
  __esModule: true,
  default: () => ({ analytics: { track: jest.fn() } }),
}));

jest.mock('@patternfly/chatbot', () => {
  const passthrough = (testId: string) => {
    const Passthrough = ({ children }: { children?: React.ReactNode }) => <div data-testid={testId}>{children}</div>;
    Passthrough.displayName = `ChatbotPassthrough(${testId})`;
    return Passthrough;
  };
  return {
    ChatbotDisplayMode: { default: 'default', fullscreen: 'fullscreen', embedded: 'embedded' },
    ChatbotHeader: passthrough('chatbot-header'),
    ChatbotHeaderMain: passthrough('chatbot-header-main'),
    ChatbotHeaderMenu: passthrough('chatbot-header-menu'),
    ChatbotHeaderNewChatButton: passthrough('chatbot-header-new-chat'),
    ChatbotHeaderTitle: passthrough('chatbot-header-title'),
    ChatbotHeaderActions: passthrough('chatbot-header-actions'),
    ChatbotHeaderCloseButton: passthrough('chatbot-header-close'),
  };
});

interface HeaderProps {
  displayMode?: keyof typeof import('@patternfly/chatbot').ChatbotDisplayMode;
}

const Header = ({ displayMode = 'default' }: HeaderProps) => {
  const rootElementRef = useRef<HTMLDivElement>(null);
  const managers = [{ model: Models.VA, modelName: 'Virtual Assistant' }] as UniversalChatbotContextType['managers'];
  return (
    <UniversalChatbotContext.Provider
      value={{
        currentModel: Models.VA,
        managers,
        rootElementRef,
        setCurrentModel: jest.fn(),
        setConversationsDrawerOpened: jest.fn(),
        setShowNewConversationWarning: jest.fn(),
        showNewConversationWarning: false,
      }}
    >
      <div ref={rootElementRef}>
        <UniversalHeader
          scrollToBottomRef={rootElementRef}
          setOpen={jest.fn()}
          onToggleFullscreen={jest.fn()}
          displayMode={displayMode as never}
          conversationsDrawerOpened={false}
          historyManagement
        />
      </div>
    </UniversalChatbotContext.Provider>
  );
};

const FULLSCREEN_LABEL = 'Switch chatbot to fullscreen mode';

describe('UniversalHeader fullscreen toggle', () => {
  it('labels the toggle so screen readers announce the action', () => {
    render(<Header />);
    const toggle = screen.getByRole('button', { name: FULLSCREEN_LABEL });
    expect(toggle).toBeInTheDocument();
    // FullscreenHost's focus compensation targets this marker class.
    expect(toggle).toHaveClass('universal-chatbot__button--toggle-fullscreen');
  });

  it('does not show the tooltip when the toggle receives focus', async () => {
    // The tooltip must not flash on FullscreenHost's programmatic focus.
    render(<Header />);
    fireEvent.focus(screen.getByRole('button', { name: FULLSCREEN_LABEL }));

    // Past the tooltip's 300ms entry delay.
    await new Promise((resolve) => setTimeout(resolve, 500));

    expect(document.body.textContent).not.toContain(FULLSCREEN_LABEL);
  });
});
