import React from 'react';
import { AIStateProvider } from '@redhat-cloud-services/ai-react-state';
import { createClientStateManager } from '@redhat-cloud-services/ai-client-state';
import { IAIClient } from '@redhat-cloud-services/ai-client-common';
import { ChatbotDisplayMode } from '@patternfly/chatbot';
import UniversalChatbot from '../../src/Components/UniversalChatbot/UniversalChatbot';
import ARHFooter from '../../src/Components/ARHClient/ARHFooter';
import { Models, StateManagerConfiguration } from '../../src/aiClients/types';

/**
 * Embedded toolbar behavior (RHCLOUD-53765).
 *
 * Deviation from the plan's first option: instead of mounting the real VAEmbed (which pulls in the
 * useStateManager singleton, router and Unleash flags), this mounts UniversalChatbot in embedded
 * mode with an injected state manager. VAEmbed renders exactly this component inside
 * `.virtualAssistant > .va-embed`, which the wrapper below mirrors.
 */

type StubClientOptions = { limitation?: { reason: string } };

const createStubClient = ({ limitation }: StubClientOptions = {}) => ({
  init: cy.stub().resolves({
    conversations: [
      { id: 'conv-1', title: 'First conversation', locked: false, createdAt: new Date('2026-01-01') },
      { id: 'conv-2', title: 'Second conversation', locked: false, createdAt: new Date('2026-01-02') },
    ],
    limitation,
  }),
  getConversationHistory: cy.stub().resolves([{ message_id: 'm1', input: 'Hello', answer: 'Hi there', date: new Date() }]),
  createNewConversation: cy.stub().resolves({ id: 'conv-3', title: 'New conversation', locked: false, createdAt: new Date() }),
  sendMessage: cy.stub().resolves({ messageId: 'm2', answer: 'ok', conversationId: 'conv-1' }),
  healthCheck: cy.stub().resolves({ status: 'ok' }),
});

const createManager = ({ historyManagement = true, limitation }: StubClientOptions & { historyManagement?: boolean } = {}) => {
  const client = createStubClient({ limitation });
  const stateManager = createClientStateManager(client as unknown as IAIClient);

  return {
    client,
    manager: {
      model: Models.ASK_RED_HAT,
      historyManagement,
      streamMessages: false,
      modelName: 'Ask Red Hat',
      docsUrl: '',
      selectionTitle: 'Ask Red Hat',
      selectionDescription: 'Ask Red Hat',
      stateManager,
      FooterComponent: ARHFooter,
    } as unknown as StateManagerConfiguration<IAIClient>,
  };
};

const mountEmbedded = (manager: StateManagerConfiguration<IAIClient>, { autoInit = true }: { autoInit?: boolean } = {}) => {
  cy.mount(
    <div className="virtualAssistant" style={{ width: 420, height: 600 }}>
      <div className="va-embed" data-testid="embed-panel" style={{ height: '100%' }}>
        <AIStateProvider stateManager={manager.stateManager}>
          <UniversalChatbot
            managers={[manager]}
            currentModel={manager.model}
            setCurrentModel={() => undefined}
            setOpen={() => undefined}
            displayMode={ChatbotDisplayMode.embedded}
          />
        </AIStateProvider>
      </div>
    </div>
  );
  if (autoInit) {
    cy.wrap(manager.stateManager.init());
  }
};

describe('Embedded VA toolbar', () => {
  it('shows the header toolbar and composer without a chat-level close', () => {
    const { manager } = createManager();
    mountEmbedded(manager);

    cy.get('.pf-chatbot__header').should('be.visible');
    cy.get('button[aria-label="Chat history menu"]').should('be.visible');
    cy.get('button[aria-label="New chat"]').should('be.visible');
    cy.get('button[aria-label="Close AI assistant"]').should('not.exist');
    cy.get('button[aria-label*="Switch chatbot to"]').should('not.exist');
  });

  it('opens history as an overlay drawer and lists conversations', () => {
    const { manager } = createManager();
    mountEmbedded(manager);

    cy.get('button[aria-label="Chat history menu"]').click();

    cy.get('.pf-chatbot__history').should('have.class', 'pf-m-expanded');
    // RHCLOUD-53765: embedded history overlays the chat instead of squeezing it
    cy.get('.pf-chatbot__history').should('not.have.class', 'pf-m-inline');
    cy.get('.pf-chatbot__history').contains('First conversation').should('be.visible');
    cy.get('.pf-chatbot__history').contains('Second conversation').should('be.visible');
  });

  it('loads a conversation and returns to the chat when one is selected', () => {
    const { client, manager } = createManager();
    mountEmbedded(manager);
    cy.wrap(client.getConversationHistory).as('getConversationHistory');

    cy.get('button[aria-label="Chat history menu"]').click();
    cy.get('.pf-chatbot__history').contains('Second conversation').click();

    cy.get('@getConversationHistory').should('have.been.calledWith', 'conv-2');
    cy.get('.pf-chatbot__history').should('not.have.class', 'pf-m-expanded');
    cy.get('button[aria-label="Chat history menu"]').should('have.attr', 'aria-expanded', 'false');
  });

  it('opens the shared new-chat confirmation from the drawer and cancels without creating', () => {
    const { client, manager } = createManager();
    mountEmbedded(manager);

    cy.get('button[aria-label="Chat history menu"]').click();
    cy.get('.pf-chatbot__history').contains('button', 'New chat').click();

    cy.get('.pf-v6-c-modal-box').should('be.visible').and('contain.text', 'Start a new chat?');
    // Modal escapes the panel (appended to document.body)
    cy.get('[data-testid="embed-panel"]').find('.pf-v6-c-modal-box').should('not.exist');

    cy.contains('button', 'Cancel').click();
    cy.get('.pf-v6-c-modal-box').should('not.exist');
    cy.wrap(client.createNewConversation).should('not.have.been.called');
  });

  it('opens the same new-chat confirmation from the header', () => {
    const { manager } = createManager();
    mountEmbedded(manager);

    cy.get('button[aria-label="New chat"]').click();
    cy.get('.pf-v6-c-modal-box').should('be.visible').and('contain.text', 'Start a new chat?');
  });

  it('disables both new-chat entry points when the quota is breached', () => {
    const { client, manager } = createManager({ limitation: { reason: 'quota-breached' } });
    mountEmbedded(manager);

    cy.get('button[aria-label="New chat"]').should('have.attr', 'aria-disabled', 'true');

    cy.get('button[aria-label="Chat history menu"]').click();
    cy.get('.pf-chatbot__history').contains('button', 'New chat').should('have.attr', 'aria-disabled', 'true').click({ force: true });

    cy.get('.pf-v6-c-modal-box').should('not.exist');
    cy.wrap(client.createNewConversation).should('not.have.been.called');
  });

  it('disables both toolbar controls for an assistant without history', () => {
    const { manager } = createManager({ historyManagement: false });
    mountEmbedded(manager);

    cy.get('button[aria-label="Chat history menu"]').should('have.attr', 'aria-disabled', 'true');
    cy.get('button[aria-label="New chat"]').should('have.attr', 'aria-disabled', 'true');

    cy.get('button[aria-label="Chat history menu"]').click({ force: true });
    cy.get('.pf-chatbot__history').should('not.exist');

    cy.get('button[aria-label="New chat"]').click({ force: true });
    cy.get('.pf-v6-c-modal-box').should('not.exist');
  });

  it('closes the history drawer on Escape from a conversation and returns focus to the toggle', () => {
    const { manager } = createManager();
    mountEmbedded(manager);

    cy.get('button[aria-label="Chat history menu"]').click();
    cy.get('.pf-chatbot__history').should('have.class', 'pf-m-expanded');

    cy.get('.pf-chatbot__history').contains('button', 'First conversation').focus().type('{esc}');

    cy.get('.pf-chatbot__history').should('not.have.class', 'pf-m-expanded');
    cy.get('button[aria-label="Chat history menu"]').should('have.attr', 'aria-expanded', 'false').and('have.focus');
  });

  it('closes the history drawer on Escape from the drawer close button', () => {
    const { manager } = createManager();
    mountEmbedded(manager);

    cy.get('button[aria-label="Chat history menu"]').click();
    cy.get('.pf-chatbot__history').find('button[aria-label*="lose"]').first().focus().type('{esc}');

    cy.get('.pf-chatbot__history').should('not.have.class', 'pf-m-expanded');
    cy.get('button[aria-label="Chat history menu"]').should('have.focus');
  });

  it('keeps new chat disabled while initialization is pending and after it reports a breached quota', () => {
    const { client, manager } = createManager();
    let resolveInit: (value: unknown) => void = () => undefined;
    client.init = cy.stub().returns(
      new Promise((resolve) => {
        resolveInit = resolve;
      })
    );
    mountEmbedded(manager, { autoInit: false });
    cy.then(() => {
      manager.stateManager.init();
    });

    cy.get('button[aria-label="New chat"]').should('have.attr', 'aria-disabled', 'true').click({ force: true });
    cy.get('.pf-v6-c-modal-box').should('not.exist');

    cy.then(() => resolveInit({ conversations: [], limitation: { reason: 'quota-breached' } }));

    cy.get('button[aria-label="New chat"]').should('have.attr', 'aria-disabled', 'true').click({ force: true });
    cy.get('.pf-v6-c-modal-box').should('not.exist');
    cy.wrap(client.createNewConversation).should('not.have.been.called');
  });
});
