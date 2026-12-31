/// <reference types="cypress" />

// Unsaved edits survive the phone closing the app while another app is in front (src/db/draft.ts).

import {
  answerConfirm,
  DB_KEY,
  expectClean,
  expectConfirm,
  expectDirty,
  openRace,
  rowNames,
  saveAndExpectClean,
  seedRace,
  UNSAVED_MSG,
} from './app_util';

const DRAFT_KEY = `${DB_KEY}.draft`;
const RACES = [
  seedRace('tk', 'Cowbell', 'time_keeper', '2026-01-02T00:00:00Z'),
  seedRace('sp', 'JackHammer', 'sprint', '2026-01-01T00:00:00Z'),
];

const draft = () => cy.window().then((win) => win.localStorage.getItem(DRAFT_KEY));
const riderMinute = () => cy.getBySel('rider-minute');

/** Another app comes to the front: the web's version of the event the phones send. */
function leaveApp() {
  cy.document().then((doc) => {
    Object.defineProperty(doc, 'hidden', { value: true, configurable: true });
    doc.dispatchEvent(new Event('visibilitychange'));
    Reflect.deleteProperty(doc, 'hidden');
  });
}

/**
 * The app starts from nothing, at its first page. Takes the page's storage as it is now: unlike a phone
 * closing the app, leaving a web page sends the event of `leaveApp` once more.
 */
function relaunch(change: (storage: Storage) => void = () => {}) {
  cy.window().then((win) => {
    const saved = Object.entries({ ...win.localStorage });
    cy.visit('about:blank');
    cy.visit('/#', {
      onBeforeLoad(next) {
        next.localStorage.clear();
        for (const [key, value] of saved) {
          next.localStorage.setItem(key, value as string);
        }
        change(next.localStorage);
      },
    });
  });
}

function expectHome() {
  cy.getBySel('add-enduro').should('be.visible');
  cy.getBySel('save-button').should('not.exist');
}

describe('unsaved edits when the phone closes the app', () => {
  for (const [index, type] of ['time keeper', 'sprint'].entries()) {
    it(`come back unsaved on a ${type}, and can be saved`, () => {
      openRace(RACES, index);
      riderMinute().clear().type('42');
      expectDirty();
      leaveApp();
      relaunch();

      riderMinute().should('have.value', '42');
      cy.location('hash').should('match', /^#\/edit\//);
      cy.getBySel('welcome').should('not.exist');
      cy.getBySel('help').should('not.exist');
      saveAndExpectClean();
      riderMinute().should('have.value', '42');

      relaunch();
      expectHome();
      rowNames().eq(index).click();
      riderMinute().should('have.value', '42');
      expectClean();
    });
  }

  it('can be discarded after they came back', () => {
    openRace(RACES);
    riderMinute().clear().type('42');
    leaveApp();
    relaunch();

    expectDirty();
    cy.getBySel('back-button').click();
    expectConfirm(UNSAVED_MSG);
    answerConfirm(false);
    riderMinute().should('have.value', '42');
    cy.getBySel('back-button').click();
    answerConfirm(true);
    expectHome();

    relaunch();
    expectHome();
    rowNames().eq(0).click();
    riderMinute().should('have.value', '1');
  });

  it('survive being closed twice', () => {
    openRace(RACES);
    riderMinute().clear().type('42');
    leaveApp();
    relaunch();
    riderMinute().should('have.value', '42');
    draft().should('not.be.null');
    relaunch();
    riderMinute().should('have.value', '42');
    expectDirty();
  });

  it('can be undone after they came back', () => {
    openRace(RACES);
    riderMinute().clear().type('42');
    leaveApp();
    relaunch();
    expectDirty();
    riderMinute().clear().type('1');
    expectClean();
  });

  it('are written once each time', () => {
    openRace(RACES);
    riderMinute().clear().type('42');
    expectDirty();
    cy.window().then((win) => cy.spy(win.Storage.prototype, 'setItem').as('setItem'));
    leaveApp();
    cy.get('@setItem').should('have.been.calledOnceWith', DRAFT_KEY);
  });

  it('are not kept for a card without any, or once they are undone', () => {
    openRace(RACES);
    expectClean();
    leaveApp();
    draft().should('be.null');

    riderMinute().clear().type('42');
    expectDirty();
    leaveApp();
    draft().should('not.be.null');
    riderMinute().clear().type('1');
    leaveApp();
    draft().should('be.null');
  });

  it('are forgotten when the card is deleted', () => {
    openRace(RACES);
    riderMinute().clear().type('42');
    leaveApp();
    cy.getBySel('edit-menu-button').click();
    cy.getBySel('menu-delete').click();
    answerConfirm(true);
    expectHome();
    rowNames().should('have.length', 1);
    draft().should('be.null');
  });

  it('open Home when the draft is damaged', () => {
    openRace(RACES);
    riderMinute().clear().type('42');
    leaveApp();
    relaunch((storage) => storage.setItem(DRAFT_KEY, storage.getItem(DRAFT_KEY)!.slice(0, 40)));
    expectHome();
    cy.getBySel('recovery').should('not.exist');
    draft().should('be.null');
  });

  it('are deleted by Start fresh', () => {
    openRace(RACES);
    riderMinute().clear().type('42');
    leaveApp();
    relaunch((storage) => storage.setItem(DB_KEY, '{'));
    cy.getBySel('recovery-start-fresh').click();
    answerConfirm(true);
    cy.getBySel('empty-state').should('be.visible');
    draft().should('be.null');
  });

  it('wait on the recovery page until the database opens', () => {
    openRace(RACES);
    riderMinute().clear().type('42');
    leaveApp();
    let db: string;
    relaunch((storage) => {
      db = storage.getItem(DB_KEY)!;
      storage.setItem(DB_KEY, '{');
    });
    cy.getBySel('recovery').should('be.visible');
    leaveApp();
    draft().should('not.be.null');
    cy.window().then((win) => win.localStorage.setItem(DB_KEY, db));
    cy.getBySel('recovery-retry').click();
    riderMinute().should('have.value', '42');
    expectDirty();
  });
});
