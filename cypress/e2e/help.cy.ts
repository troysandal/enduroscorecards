/// <reference types="cypress" />

// Help for the open score card, from the Edit page's ≡ menu.

import { expectClean, expectDirty, openHeaderMenu, rows, seedRace, visitHome } from './app_util'

const TK = seedRace('tk', 'Cowbell', 'time_keeper', '2026-11-06T17:00:00.000Z')
const SPRINT = seedRace('sp', 'Sprinter', 'sprint', '2026-11-05T17:00:00.000Z')

/** From Home, so there is a history entry to go back to. */
function openCard(name: string) {
  visitHome([TK, SPRINT])
  rows().contains('[data-cy=race-edit]', name).click()
}

function openHelp() {
  openHeaderMenu('edit-menu')
  cy.getBySel('menu-help').click()
  cy.getBySel('help').should('be.visible')
}

const headings = (sel: string) =>
  cy.getBySel(sel).find('h3').then(($h) => [...$h].map((h) => h.textContent!.trim()))

describe('Help', () => {
  it('explains a time keeper card, with the flags in the order tapping goes through them', () => {
    openCard('Cowbell')
    openHelp()
    cy.get('#help-title').should('have.text', 'Time Keeper Help')
    headings('help-item').should('deep.equal', ['Set up your card', 'Add your checks', 'Set the check type', 'Drop'])
    headings('help-flag').should('deep.equal', ['Secret', 'Emergency', 'Known', 'Finish', 'Start'])
    cy.getBySel('help-flag').find('img').should(($flags) => {
      const names = [...$flags].map((img) => (img as HTMLImageElement).src.match(/(\w+)\.png/)![1])
      expect(names).to.deep.equal(['secret', 'emergency', 'known', 'finish', 'start'])
      $flags.each((_, img) => { expect((img as HTMLImageElement).naturalWidth).to.be.greaterThan(0) })
    })
    cy.getBySel('help-dq').find('h3').should('contain.text', 'DQ')
    cy.getBySel('help-dq').should('contain.text', 'the first check that disqualifies you')
  })

  it('explains a sprint card', () => {
    openCard('Sprinter')
    openHelp()
    cy.get('#help-title').should('have.text', 'Sprint Help')
    headings('help-item').should('deep.equal', ['Set up your card', 'Enter your tests', 'Add or delete tests'])
    cy.getBySel('help-flag').should('not.exist')
    cy.getBySel('help-dq').should('not.exist')
  })

  it('closes with Done, Escape and a tap outside, and leaves a clean card clean', () => {
    openCard('Cowbell')
    const closers = [
      () => cy.getBySel('help-done').should('be.visible').and('be.focused').click(),
      () => cy.get('body').type('{esc}'),
      () => cy.getBySel('sheet-backdrop').click('top'),
    ]
    for (const close of closers) {
      openHelp()
      close()
      cy.getBySel('help').should('not.exist')
    }
    expectClean()
  })

  it('keeps unsaved changes', () => {
    openCard('Cowbell')
    cy.getBySel('race-name-input').clear().type('Muddy')
    openHelp()
    cy.getBySel('help-done').click()
    cy.getBySel('race-name-input').should('have.value', 'Muddy')
    expectDirty()
  })

  it('keeps Done in view on a small phone, however far the text scrolls', () => {
    cy.viewport(375, 667)
    openCard('Cowbell')
    openHelp()
    const doneOnScreen = () =>
      cy.getBySel('help-done').should(($b) => expect($b[0]!.getBoundingClientRect().bottom).to.be.at.most(667))
    doneOnScreen()
    cy.getBySel('help-item').last().scrollIntoView().should('be.visible')
    doneOnScreen()
  })

  it('goes away with browser Back, and does not come back with Forward', () => {
    openCard('Cowbell')
    openHelp()
    cy.go('back')
    cy.getBySel('race-list').should('be.visible')
    cy.getBySel('help').should('not.exist')
    cy.go('forward')
    cy.getBySel('race-name-input').should('have.value', 'Cowbell')
    cy.getBySel('help').should('not.exist')
  })

  it('goes away when the history moves straight to another card', () => {
    openCard('Cowbell')
    openHelp()
    cy.window().then((win) => {
      win.history.pushState({ page: 'edit', id: 'sp' }, '', '#/edit/sp')
      win.dispatchEvent(new PopStateEvent('popstate', { state: { page: 'edit', id: 'sp' } }))
    })
    cy.getBySel('race-name-input').should('have.value', 'Sprinter')
    cy.getBySel('help').should('not.exist')
  })
})
