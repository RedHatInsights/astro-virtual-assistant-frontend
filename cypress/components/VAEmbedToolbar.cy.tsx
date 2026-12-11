import React, { useEffect, useState } from 'react';
import { AIStateProvider } from '@redhat-cloud-services/ai-react-state';
import { createClientStateManager } from '@redhat-cloud-services/ai-client-state';
import { IAIClient } from '@redhat-cloud-services/ai-client-common';
import { ChatbotDisplayMode } from '@patternfly/chatbot';
import VAEmbedContent from '../../src/SharedComponents/VAEmbed/VAEmbedContent';
import UniversalChatbot from '../../src/Components/UniversalChatbot/UniversalChatbot';
import ARHFooter from '../../src/Components/ARHClient/ARHFooter';
import { Models, StateManagerConfiguration } from '../../src/aiClients/types';

import '../../src/SharedComponents/VAEmbed/VAEmbed.scss';

/** Embedded toolbar and fullscreen behavior, using the real VAEmbedContent with an injected state manager. */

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

interface HarnessProps {
  manager: StateManagerConfiguration<IAIClient>;
  onClose?: () => void;
}

const EmbeddedHarness = ({ manager, onClose }: HarnessProps) => {
  const [isMounted, setIsMounted] = useState(true);
  // Lets a test unmount the chat, as Chrome does when the Help panel closes.
  useEffect(() => {
    (window as unknown as { setPanelMounted: (mounted: boolean) => void }).setPanelMounted = setIsMounted;
  }, []);
  return (
    <>
      <div data-testid="embed-panel" style={{ width: 420, height: 600 }}>
        <AIStateProvider stateManager={manager.stateManager}>
          {isMounted && <VAEmbedContent managers={[manager]} currentModel={manager.model} setCurrentModel={() => undefined} onClose={onClose} />}
        </AIStateProvider>
      </div>
    </>
  );
};

const noop = () => undefined;

const mountEmbedded = (
  manager: StateManagerConfiguration<IAIClient>,
  { autoInit = true, onClose = noop }: { autoInit?: boolean; onClose?: (() => void) | null } = {}
) => {
  cy.mount(<EmbeddedHarness manager={manager} onClose={onClose ?? undefined} />);
  if (autoInit) {
    cy.wrap(manager.stateManager.init());
  }
};

// `have.focus` doesn't follow the re-parented chat, so read activeElement.
const expectActive = (selector: string) =>
  cy
    .document()
    .its('activeElement')
    .should(($el) => {
      expect($el.matches(selector), `active element matches ${selector}`).to.equal(true);
    });

const FULLSCREEN = 'button[aria-label="Switch chatbot to fullscreen mode"]';
const RESTORE = 'button[aria-label="Switch to default mode"]';

describe('Embedded VA toolbar', () => {
  it('shows the header toolbar and composer without a chat-level close', () => {
    const { manager } = createManager();
    mountEmbedded(manager);

    cy.get('.pf-chatbot__header').should('be.visible');
    cy.get('button[aria-label="Chat history menu"]').should('be.visible');
    cy.get('button[aria-label="New chat"]').should('be.visible');
    cy.get('button[aria-label="Close AI assistant"]').should('not.exist');
    cy.get('button[aria-label="Switch chatbot to fullscreen mode"]').should('be.visible');
  });

  it('switches to fullscreen and restores embedded mode from the header toggle', () => {
    const { manager } = createManager();
    mountEmbedded(manager);

    cy.get('.pf-chatbot').should('have.class', 'pf-chatbot--embedded');
    cy.get('button[aria-label="Close AI assistant"]').should('not.exist');
    cy.get('[data-testid="embed-panel"]').find('#ai-chatbot').should('exist');

    cy.get('button[aria-label="Switch chatbot to fullscreen mode"]').click();
    cy.get('.pf-chatbot').should('have.class', 'pf-chatbot--fullscreen');
    cy.get('button[aria-label="Close AI assistant"]').should('exist');
    cy.get('[data-testid="embed-panel"]').find('#ai-chatbot').should('not.exist');
    cy.get('body > .virtualAssistant #ai-chatbot').should('exist');

    cy.get('button[aria-label="Switch to default mode"]').click();
    cy.get('.pf-chatbot').should('have.class', 'pf-chatbot--embedded');
    cy.get('button[aria-label="Close AI assistant"]').should('not.exist');
    cy.get('[data-testid="embed-panel"]').find('#ai-chatbot').should('exist');
    cy.get('body > .virtualAssistant #ai-chatbot').should('not.exist');
  });

  it('keeps one chat instance and the composer draft across fullscreen and restore', () => {
    const { manager } = createManager();
    mountEmbedded(manager);

    let chatNode: HTMLElement;
    cy.get('#ai-chatbot').then(($el) => {
      chatNode = $el[0];
    });
    cy.get('.pf-chatbot__footer textarea').type('half-written question');

    cy.get(FULLSCREEN).click();
    cy.get('.pf-chatbot').should('have.class', 'pf-chatbot--fullscreen');
    cy.get('#ai-chatbot').then(($el) => expect($el[0], 'same DOM node (no remount)').to.equal(chatNode));
    cy.get('.pf-chatbot__footer textarea').should('have.value', 'half-written question');

    cy.get(RESTORE).click();
    cy.get('.pf-chatbot').should('have.class', 'pf-chatbot--embedded');
    cy.get('#ai-chatbot').then(($el) => expect($el[0], 'same DOM node (no remount)').to.equal(chatNode));
    cy.get('.pf-chatbot__footer textarea').should('have.value', 'half-written question');
  });

  it('keeps focus on the toggle through fullscreen and restore', () => {
    const { manager } = createManager();
    mountEmbedded(manager);

    cy.get(FULLSCREEN).click();
    expectActive(RESTORE);

    cy.get(RESTORE).click();
    expectActive(FULLSCREEN);
  });

  it('keeps focus in the composer when fullscreen is entered from code', () => {
    const { manager } = createManager();
    mountEmbedded(manager);

    cy.get('.pf-chatbot__footer textarea').focus();
    cy.get(FULLSCREEN).then(($btn) => $btn[0].click());
    cy.get('.pf-chatbot').should('have.class', 'pf-chatbot--fullscreen');
    expectActive('.pf-chatbot__footer textarea');
  });

  it('closes from the fullscreen header and restores embedded mode', () => {
    const { manager } = createManager();
    const onClose = cy.stub().as('onClose');
    mountEmbedded(manager, { onClose });

    cy.get('button[aria-label="Switch chatbot to fullscreen mode"]').click();
    cy.get('.pf-chatbot').should('have.class', 'pf-chatbot--fullscreen');

    cy.get('button[aria-label="Close AI assistant"]').click();
    cy.get('@onClose').should('have.been.calledOnce');

    cy.get('.pf-chatbot').should('have.class', 'pf-chatbot--embedded');
    cy.get('[data-testid="embed-panel"]').find('#ai-chatbot').should('exist');
  });

  it('shows only Restore in fullscreen when there is no onClose', () => {
    const { manager } = createManager();
    mountEmbedded(manager, { onClose: null });

    cy.get(FULLSCREEN).click();
    cy.get(RESTORE).should('exist');
    cy.get('button[aria-label="Close AI assistant"]').should('not.exist');
  });

  it('removes the host when the chat unmounts while fullscreen', () => {
    const { manager } = createManager();
    mountEmbedded(manager);

    cy.get(FULLSCREEN).click();
    cy.get('.pf-chatbot').should('have.class', 'pf-chatbot--fullscreen');

    cy.window().invoke('setPanelMounted', false);
    cy.get('#ai-chatbot').should('not.exist');
    cy.get('body > .virtualAssistant').should('not.exist');
  });

  it('does not create a second session or send requests when toggling', () => {
    const { client, manager } = createManager();
    mountEmbedded(manager);

    cy.wrap(client.init).should('have.been.calledOnce');
    cy.get(FULLSCREEN).click();
    cy.get('.pf-chatbot').should('have.class', 'pf-chatbot--fullscreen');
    cy.get(RESTORE).click();
    cy.get('.pf-chatbot').should('have.class', 'pf-chatbot--embedded');

    cy.wrap(client.init).should('have.been.calledOnce');
    cy.wrap(client.createNewConversation).should('not.have.been.called');
    cy.wrap(client.sendMessage).should('not.have.been.called');
  });

  it('announces mode changes to assistive technology', () => {
    const { manager } = createManager();
    mountEmbedded(manager);

    cy.get('#ai-chatbot [role="status"]').should('have.text', '');
    cy.get(FULLSCREEN).click();
    cy.get('#ai-chatbot [role="status"]').should('have.text', 'Assistant expanded to fullscreen');
    cy.get(RESTORE).click();
    cy.get('#ai-chatbot [role="status"]').should('have.text', 'Assistant restored');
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

describe('Standalone chatbot fullscreen (regression)', () => {
  it('toggles fullscreen', () => {
    const { manager } = createManager();
    cy.mount(
      <AIStateProvider stateManager={manager.stateManager}>
        <UniversalChatbot managers={[manager]} currentModel={manager.model} setCurrentModel={() => undefined} setOpen={() => undefined} />
      </AIStateProvider>
    );
    cy.wrap(manager.stateManager.init());

    cy.get(FULLSCREEN).click();
    cy.get('.pf-chatbot').should('have.class', 'pf-chatbot--fullscreen');
    cy.get('button[aria-label="Close AI assistant"]').should('exist');

    cy.get(RESTORE).click();
    cy.get('.pf-chatbot').should('have.class', 'pf-chatbot--default');
  });
});
