import React from 'react';
import UniversalHeader from '../../src/Components/UniversalChatbot/UniversalHeader';
import { UniversalChatbotContext } from '../../src/Components/UniversalChatbot/UniversalChatbotProvider';
import { ChatbotDisplayMode } from '@patternfly/chatbot';
import { Models } from '../../src/aiClients/types';

describe('UniversalHeader Component', () => {
  const defaultProps = {
    scrollToBottomRef: { current: null } as React.RefObject<HTMLDivElement>,
    conversationsDrawerOpened: false,
    setOpen: () => {},
    setDisplayMode: () => {},
    displayMode: ChatbotDisplayMode.default,
    historyManagement: true,
  };

  const mockContextValue = {
    currentModel: Models.ASK_RED_HAT,
    setCurrentModel: () => {},
    showNewConversationWarning: false,
    setConversationsDrawerOpened: () => {},
    setShowNewConversationWarning: () => {},
    rootElementRef: { current: null } as React.RefObject<HTMLDivElement>,
    managers: [
      {
        model: Models.ASK_RED_HAT,
        modelName: 'Ask Red Hat',
        stateManager: {} as any,
        historyManagement: true,
        streamMessages: true,
        Component: () => null,
        selectionTitle: 'Ask Red Hat',
        selectionDescription: 'General Red Hat support',
        docsUrl: '',
      }
    ],
  };

  const TestWrapper = ({ children }: { children: React.ReactNode }) => (
    <UniversalChatbotContext.Provider value={mockContextValue}>
      {children}
    </UniversalChatbotContext.Provider>
  );

  it('should render header with title', () => {
    cy.mount(
      <TestWrapper>
        <UniversalHeader {...defaultProps} />
      </TestWrapper>
    );

    // The brand logo was removed from the header
    cy.get('img[alt="Ask Red Hat"]').should('not.exist');

    // Should have the title (displays model name from context)
    cy.contains('h1', 'Ask Red Hat').should('be.visible');
  });

  it('should render menu toggle button', () => {
    cy.mount(
      <TestWrapper>
        <UniversalHeader {...defaultProps} />
      </TestWrapper>
    );
    
    // Should have PatternFly ChatbotHeaderMenu component
    cy.get('.pf-chatbot__menu').should('exist');
    cy.get('button.pf-chatbot__button--toggle-menu[aria-label="Chat history menu"]').should('exist');

    // Uses the Red Hat UI sidebar icon instead of PatternFly's default BarsIcon
    cy.get('button.pf-chatbot__button--toggle-menu[aria-label="Chat history menu"] svg path')
      .should('have.attr', 'd')
      .and('include', 'M29.5 3h-27');
  });

  it('should handle menu toggle click', () => {
    const mockSetConversationsDrawerOpened = cy.stub().as('setConversationsDrawerOpened');
    
    const customContextValue = {
      ...mockContextValue,
      setConversationsDrawerOpened: mockSetConversationsDrawerOpened,
    };

    const CustomTestWrapper = ({ children }: { children: React.ReactNode }) => (
      <UniversalChatbotContext.Provider value={customContextValue}>
        {children}
      </UniversalChatbotContext.Provider>
    );
    
    cy.mount(
      <CustomTestWrapper>
        <UniversalHeader {...defaultProps} />
      </CustomTestWrapper>
    );
    
    // Click the menu toggle button
    cy.get('button.pf-chatbot__button--toggle-menu[aria-label="Chat history menu"]').click();
    
    // Should call setConversationsDrawerOpened
    cy.get('@setConversationsDrawerOpened').should('have.been.called');
  });

  it('should render header action buttons', () => {
    cy.mount(
      <TestWrapper>
        <UniversalHeader {...defaultProps} />
      </TestWrapper>
    );
    
    // Should have display mode toggle button with specific aria-label
    cy.get('button[aria-label*="Switch chatbot to"]').should('exist');

    // Should have the New Chat button
    cy.get('button[aria-label="New chat"]').should('exist');

    // Should have close button (PatternFly ChatbotHeaderCloseButton)
    cy.get('button[aria-label="Close AI assistant"]').should('exist');

    // Fullscreen toggle and close use the Red Hat UI expand and close icons
    cy.get('button[aria-label*="Switch chatbot to"] svg path').should('have.attr', 'd').and('include', 'M30 3.5V10a1 1 0 0 1-2 0V4h-6');
    cy.get('button[aria-label="Close AI assistant"] svg path').should('have.attr', 'd').and('include', 'M28.707 27.293');

    // History, New Chat and Close each use the chatbot menu container class
    cy.get('.pf-chatbot__menu').should('have.length', 3);
  });
});

describe('UniversalHeader embedded toolbar', () => {
  const embeddedProps = {
    scrollToBottomRef: { current: null } as React.RefObject<HTMLDivElement>,
    conversationsDrawerOpened: false,
    setOpen: () => {},
    setDisplayMode: undefined,
    displayMode: ChatbotDisplayMode.embedded,
    historyManagement: true,
    isCompact: true,
  };

  const mockContextValue = {
    currentModel: Models.ASK_RED_HAT,
    setCurrentModel: () => {},
    showNewConversationWarning: false,
    setConversationsDrawerOpened: () => {},
    setShowNewConversationWarning: () => {},
    rootElementRef: { current: null } as React.RefObject<HTMLDivElement>,
    displayMode: ChatbotDisplayMode.embedded,
    managers: [
      {
        model: Models.ASK_RED_HAT,
        modelName: 'Ask Red Hat',
        stateManager: {} as any,
        historyManagement: true,
        streamMessages: true,
        Component: () => null,
        selectionTitle: 'Ask Red Hat',
        selectionDescription: 'General Red Hat support',
        docsUrl: '',
      },
    ],
  };

  const TestWrapper = ({ children }: { children: React.ReactNode }) => (
    <UniversalChatbotContext.Provider value={mockContextValue}>{children}</UniversalChatbotContext.Provider>
  );

  it('shows history and new chat, without close or fullscreen controls', () => {
    const onNewChat = cy.stub().as('onNewChat');
    cy.mount(
      <TestWrapper>
        <UniversalHeader {...embeddedProps} onNewChat={onNewChat} />
      </TestWrapper>
    );

    cy.get('button[aria-label="Chat history menu"]').should('exist').and('not.have.attr', 'aria-disabled', 'true');
    cy.get('button[aria-label="New chat"]').should('exist').and('not.have.attr', 'aria-disabled', 'true');

    // Embedded mode has no chat-level dismissal or fullscreen toggle
    cy.get('button[aria-label="Close AI assistant"]').should('not.exist');
    cy.get('button[aria-label*="Switch chatbot to"]').should('not.exist');

    cy.get('.pf-chatbot__menu').should('have.length', 2);
  });

  it('disables both controls without a history capability and blocks their actions', () => {
    const setConversationsDrawerOpened = cy.stub().as('setConversationsDrawerOpened');
    const onNewChat = cy.stub().as('onNewChat');
    const noCapabilityContext = { ...mockContextValue, setConversationsDrawerOpened };

    cy.mount(
      <UniversalChatbotContext.Provider value={noCapabilityContext}>
        <UniversalHeader
          {...embeddedProps}
          historyManagement={false}
          newChatDisabledReason="New chat is not available for this assistant."
          onNewChat={onNewChat}
        />
      </UniversalChatbotContext.Provider>
    );

    cy.get('button[aria-label="Chat history menu"]').should('have.attr', 'aria-disabled', 'true').click();
    cy.get('button[aria-label="New chat"]').should('have.attr', 'aria-disabled', 'true').click();

    cy.get('@setConversationsDrawerOpened').should('not.have.been.called');
    cy.get('@onNewChat').should('not.have.been.called');
    cy.get('button[aria-label="Chat history menu"]').should('have.attr', 'aria-expanded', 'false');
  });

  it('keeps history enabled and disables new chat when the quota is breached', () => {
    const setConversationsDrawerOpened = cy.stub().as('setConversationsDrawerOpened');
    const onNewChat = cy.stub().as('onNewChat');
    const quotaContext = { ...mockContextValue, setConversationsDrawerOpened };

    cy.mount(
      <UniversalChatbotContext.Provider value={quotaContext}>
        <UniversalHeader
          {...embeddedProps}
          newChatDisabledReason="Conversation limit reached. New chats are unavailable until the limit resets."
          onNewChat={onNewChat}
        />
      </UniversalChatbotContext.Provider>
    );

    cy.get('button[aria-label="Chat history menu"]').should('not.have.attr', 'aria-disabled', 'true').click();
    cy.get('@setConversationsDrawerOpened').should('have.been.called');

    cy.get('button[aria-label="New chat"]').should('have.attr', 'aria-disabled', 'true').click();
    cy.get('@onNewChat').should('not.have.been.called');
  });

  it('propagates the open drawer state and forces false when history is disabled', () => {
    cy.mount(
      <TestWrapper>
        <UniversalHeader {...embeddedProps} conversationsDrawerOpened />
      </TestWrapper>
    );
    cy.get('button[aria-label="Chat history menu"]').should('have.attr', 'aria-expanded', 'true');

    cy.mount(
      <TestWrapper>
        <UniversalHeader {...embeddedProps} conversationsDrawerOpened historyManagement={false} />
      </TestWrapper>
    );
    cy.get('button[aria-label="Chat history menu"]').should('have.attr', 'aria-expanded', 'false');
  });

  it('keeps close in standalone and disables both controls without a history capability', () => {
    cy.mount(
      <TestWrapper>
        <UniversalHeader
          {...embeddedProps}
          displayMode={ChatbotDisplayMode.default}
          setDisplayMode={() => {}}
          historyManagement={false}
          newChatDisabledReason="New chat is not available for this assistant."
          onNewChat={cy.stub()}
        />
      </TestWrapper>
    );

    cy.get('button[aria-label="Close AI assistant"]').should('exist');
    cy.get('button[aria-label*="Switch chatbot to"]').should('exist');
    cy.get('button[aria-label="Chat history menu"]').should('have.attr', 'aria-disabled', 'true');
    cy.get('button[aria-label="New chat"]').should('have.attr', 'aria-disabled', 'true');
  });

  it('exposes the disabled reason as a tooltip', () => {
    cy.mount(
      <TestWrapper>
        <UniversalHeader
          {...embeddedProps}
          newChatDisabledReason="Conversation limit reached. New chats are unavailable until the limit resets."
          onNewChat={cy.stub()}
        />
      </TestWrapper>
    );

    cy.get('button[aria-label="New chat"]').focus();
    cy.get('.pf-v6-c-tooltip').should('contain.text', 'Conversation limit reached');
    cy.get('button[aria-label="New chat"]').blur();
  });
});