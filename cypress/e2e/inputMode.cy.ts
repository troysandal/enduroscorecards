/// <reference types="cypress" />

// Number fields must open the numeric pad on Android, including in the
// Capacitor app's Android System WebView, which has no window.chrome.

import { seedRace } from './app_util';

const DB_KEY = 'enduro_time_card';
const SCHEMA_VERSION = 5;

const ANDROID_WEBVIEW_UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/UD1A.230803.041; wv) AppleWebKit/537.36 ' +
  '(KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36';

const tk = seedRace('tk1', 'Input Mode TK', 'time_keeper', '2026-03-01T10:00:00Z');
tk.timeCard = {
  riderMinute: '1',
  format: 'AMA',
  checkpoints: [
    { type: 'start', minute: 1, seconds: 0, drop: false },
    { type: 'emergency', minute: 12, seconds: 45, drop: false },
  ],
};

const sprint = seedRace('sp1', 'Input Mode Sprint', 'sprint', '2026-03-02T10:00:00Z');
sprint.timeCard = {
  tests: [{ enter: { hour: 9, minute: 1, second: 0 }, exit: { hour: 9, minute: 21, second: 31 } }],
};

function visitAs(race: object, id: string, userAgent?: string) {
  cy.visit('about:blank');
  cy.visit(`/#/edit/${id}`, {
    onBeforeLoad(win) {
      win.localStorage.setItem(
        DB_KEY,
        JSON.stringify({ schemaVersion: SCHEMA_VERSION, data: { races: [race] } }),
      );
      if (userAgent) {
        Object.defineProperty(win.navigator, 'userAgent', { value: userAgent });
        delete (win as any).chrome; // Android System WebView doesn't define it
      }
    },
  });
  cy.get('table').should('be.visible');
}

describe('number input keyboard', () => {
  it('Android WebView: TK minute and seconds use the numeric pad', () => {
    visitAs(tk, 'tk1', ANDROID_WEBVIEW_UA);
    cy.get('[data-cy=tkr]').each((row) => {
      cy.wrap(row)
        .find('input:not([type=checkbox])')
        .each((input) => {
          cy.wrap(input).should('have.attr', 'inputmode', 'numeric');
        });
    });
    // The emergency row has both minute and seconds.
    cy.get('[data-cy=tkr]').eq(1).find('input:not([type=checkbox])').should('have.length', 2);
  });

  it('Android WebView: Sprint times use the numeric pad', () => {
    visitAs(sprint, 'sp1', ANDROID_WEBVIEW_UA);
    cy.get('tbody input:not([type=checkbox])')
      .should('have.length.greaterThan', 0)
      .each((input) => {
        cy.wrap(input).should('have.attr', 'inputmode', 'numeric');
      });
  });

  it('desktop: no inputmode is forced', () => {
    visitAs(tk, 'tk1');
    cy.get('[data-cy=tkr] input:not([type=checkbox])').each((input) => {
      cy.wrap(input).should('not.have.attr', 'inputmode');
    });
  });
});
