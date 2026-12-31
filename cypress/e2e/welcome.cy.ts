/// <reference types="cypress" />

// The welcome sheet: shown once, on first launch (no saved database).

import { visitHome } from './app_util';

function visitFirstLaunch() {
  cy.visit('about:blank');
  cy.visit('/#', {
    onBeforeLoad(win) {
      win.localStorage.clear();
    },
  });
}

describe('welcome sheet', () => {
  it('explains the app on first launch, and only then', () => {
    visitFirstLaunch();
    cy.getBySel('welcome')
      .should('be.visible')
      .and('contain.text', 'Welcome to Enduro Score Cards');
    cy.getBySel('welcome-feature').should('have.length', 3);

    cy.getBySel('welcome-continue').click();
    cy.getBySel('welcome').should('not.exist');

    cy.reload();
    cy.getBySel('race-list').should('be.visible');
    cy.getBySel('welcome').should('not.exist');
  });

  it('closes on Escape', () => {
    visitFirstLaunch();
    cy.getBySel('welcome-continue').should('be.focused');
    cy.get('body').type('{esc}');
    cy.getBySel('welcome').should('not.exist');
  });

  it('is not shown when there is a saved database, even an empty one', () => {
    visitHome();
    cy.getBySel('empty-state').should('be.visible');
    cy.getBySel('welcome').should('not.exist');
  });
});
