import React, { act, useState } from 'react';
import { ResponseDuration } from '../../src/Components/MASClient/ResponseDuration';
import { ResponseTiming } from '../../src/Components/MASClient/responseTiming';

function TimingHarness({ outcome }: { outcome: NonNullable<ResponseTiming['outcome']> }) {
  const [timing] = useState<ResponseTiming>({ started: 0 });
  const [, render] = useState(0);
  return (
    <>
      <ResponseDuration timing={timing} answer="Partial answer" />
      <button
        onClick={() => {
          timing.outcome = outcome;
          render((value) => value + 1);
        }}
      >
        Finish
      </button>
    </>
  );
}

describe('ResponseDuration', () => {
  let now: number;
  let clock: Cypress.Clock;

  const tick = (milliseconds: number) => {
    cy.then(() => {
      act(() => {
        clock.tick(milliseconds);
      });
    });
  };

  beforeEach(() => {
    now = 0;
    // Keep React's timeout-based scheduler real while controlling the interval.
    cy.clock(0, ['setInterval', 'clearInterval']).then((controlledClock) => {
      clock = controlledClock;
    });
    cy.window().then((win) => {
      cy.stub(win.performance, 'now').callsFake(() => now);
      cy.spy(win, 'setInterval').as('setInterval');
    });
  });

  it('updates the visual timer without announcing ticks, then freezes on completion', () => {
    cy.mount(<TimingHarness outcome="completed" />);
    cy.get('@setInterval').should('have.been.called');
    cy.get('small[aria-hidden="true"]').should('have.text', 'Responding · 0 s');
    cy.get('[aria-live="polite"]').should('have.length', 2);
    cy.get('[aria-live="polite"]').first().should('have.text', 'Partial answer');
    cy.get('[role="status"]').should('be.empty');

    let observer: MutationObserver;
    const mutations: MutationRecord[] = [];
    cy.get('[aria-live="polite"]').then(($regions) => {
      observer = new MutationObserver((records) => mutations.push(...records));
      $regions.each((_index, region) => observer.observe(region, { childList: true, characterData: true, subtree: true }));
    });
    cy.then(() => {
      now = 2100;
    });
    tick(2000);
    cy.get('small[aria-hidden="true"]').should('have.text', 'Responding · 2 s');
    cy.get('[aria-live="polite"]').first().should('have.text', 'Partial answer');
    cy.get('[role="status"]').should('be.empty');
    cy.then(() => {
      expect([...mutations, ...observer.takeRecords()]).to.have.length(0);
      observer.disconnect();
      now = 3800;
    });
    cy.contains('button', 'Finish').click();
    cy.get('small[aria-hidden="true"]').should('have.text', 'Responded in 3.8 s');
    cy.get('[role="status"]').should('have.text', 'Responded in 3.8 s');
    cy.then(() => {
      now = 9000;
    });
    tick(5000);
    cy.get('small[aria-hidden="true"]').should('have.text', 'Responded in 3.8 s');
    cy.get('[role="status"]').should('have.text', 'Responded in 3.8 s');
  });

  (['failed', 'cancelled', 'ended'] as const).forEach((outcome) => {
    const label = { failed: 'Failed after', cancelled: 'Cancelled after', ended: 'Response ended after' }[outcome];
    it(`freezes the ${outcome} outcome without reporting success`, () => {
      cy.mount(<TimingHarness outcome={outcome} />);
      cy.get('@setInterval').should('have.been.called');
      cy.then(() => {
        now = 2100;
      });
      tick(2000);
      cy.get('small[aria-hidden="true"]').should('have.text', 'Responding · 2 s');
      cy.contains('button', 'Finish').click();
      cy.get('small[aria-hidden="true"]').should('have.text', `${label} 2.1 s`);
      cy.get('[role="status"]').should('have.text', `${label} 2.1 s`);
      cy.then(() => {
        now = 7000;
      });
      tick(5000);
      cy.get('small[aria-hidden="true"]').should('have.text', `${label} 2.1 s`);
      cy.get('[role="status"]').should('have.text', `${label} 2.1 s`);
    });
  });
});
