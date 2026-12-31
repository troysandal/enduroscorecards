/// <reference types="cypress" />

// The recovery page: shown instead of Home when the saved database can't be used.

import { answerConfirm, DB_KEY, rowNames, seedRace, visitHome } from './app_util';

const HALF_A_FILE = '{"schemaVersion":7,"data":{"races":[{"id":"a","na';

function visitWithSaved(text: string) {
  cy.visit('about:blank');
  cy.visit('/#', { onBeforeLoad: (win) => win.localStorage.setItem(DB_KEY, text) });
}

const expectSaved = (text: string) =>
  cy.window().should((win) => expect(win.localStorage.getItem(DB_KEY)).to.equal(text));

describe('recovery page', () => {
  it('replaces Home when the database is damaged, and leaves the database alone', () => {
    visitWithSaved(HALF_A_FILE);
    cy.getBySel('recovery-title').should('contain.text', 'Database Issue');
    cy.getBySel('add-enduro').should('not.exist');
    cy.getBySel('welcome').should('not.exist');
    cy.getBySel('recovery-email')
      .should('have.attr', 'href')
      .and('match', /^mailto:/);
    expectSaved(HALF_A_FILE);
  });

  it('is shown for a damaged race instead of a blank page', () => {
    const { timeCard, ...race } = seedRace('a', 'No card', 'sprint', '2026-01-01T00:00:00Z');
    visitHome([race]);
    cy.getBySel('recovery').should('be.visible');
  });

  it('opens Home when Try again works', () => {
    visitWithSaved(HALF_A_FILE);
    cy.getBySel('recovery-failed-again').should('not.exist');
    cy.getBySel('recovery-retry').click();
    cy.getBySel('recovery-failed-again').should('be.visible');
    expectSaved(HALF_A_FILE);

    const races = [seedRace('a', 'Back again', 'sprint', '2026-01-01T00:00:00Z')];
    cy.window().then((win) =>
      win.localStorage.setItem(
        DB_KEY,
        JSON.stringify({ schemaVersion: 7, data: { races, hasTipped: false } }),
      ),
    );
    cy.getBySel('recovery-retry').click();
    cy.getBySel('recovery').should('not.exist');
    rowNames().should('have.text', 'Back again');
  });

  it('Start fresh asks first, then keeps the old text and opens an empty Home', () => {
    visitWithSaved(HALF_A_FILE);
    cy.getBySel('recovery-start-fresh').click();
    answerConfirm(false);
    cy.getBySel('recovery').should('be.visible');
    expectSaved(HALF_A_FILE);

    cy.getBySel('recovery-start-fresh').click();
    answerConfirm(true);
    cy.getBySel('empty-state').should('be.visible');
    cy.window().then((win) => {
      const kept = Object.keys(win.localStorage).filter((key) =>
        key.startsWith(`${DB_KEY}.unreadable-`),
      );
      expect(kept.map((key) => win.localStorage.getItem(key))).to.deep.equal([HALF_A_FILE]);
    });

    // Not a first launch: no example races, no welcome
    cy.reload();
    cy.getBySel('empty-state').should('be.visible');
    cy.getBySel('welcome').should('not.exist');
  });

  it('changes nothing when the old database cannot be kept', () => {
    visitWithSaved(HALF_A_FILE);
    cy.window().then((win) =>
      cy.stub(win.Storage.prototype, 'setItem').throws(new Error('QuotaExceededError')),
    );
    cy.getBySel('recovery-start-fresh').click();
    cy.getBySel('confirm-ok').click();
    cy.getBySel('confirm-title').should('have.text', "Couldn't start fresh");
    cy.getBySel('confirm-ok').click();
    cy.getBySel('recovery').should('be.visible');
    expectSaved(HALF_A_FILE);
  });

  it('only asks for an update when the database is from a newer version', () => {
    const newer = JSON.stringify({ schemaVersion: 99, data: { races: [] } });
    visitWithSaved(newer);
    cy.getBySel('recovery-title').should('contain.text', 'Update');
    cy.getBySel('recovery-retry').should('not.exist');
    cy.getBySel('recovery-start-fresh').should('not.exist');
    cy.getBySel('recovery-email').should('not.exist');
    expectSaved(newer);
  });

  it('is not shown for a good database', () => {
    visitHome();
    cy.getBySel('empty-state').should('be.visible');
    cy.getBySel('recovery').should('not.exist');
  });
});
