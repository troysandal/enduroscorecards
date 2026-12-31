/// <reference types="cypress" />

// Help for the open score card: from the Edit page's ≡ menu, and by itself on the first new card of a type.

import {
  addRace,
  DB_KEY,
  expectClean,
  expectDirty,
  openHeaderMenu,
  rows,
  seedRace,
  visitHome,
} from './app_util';

const TK = seedRace('tk', 'Cowbell', 'time_keeper', '2026-11-06T17:00:00.000Z');
const SPRINT = seedRace('sp', 'Sprinter', 'sprint', '2026-11-05T17:00:00.000Z');

/** From Home, so there is a history entry to go back to. */
function openCard(name: string) {
  visitHome([TK, SPRINT]);
  rows().contains('[data-cy=race-edit]', name).click();
}

function openHelp() {
  openHeaderMenu('edit-menu');
  cy.getBySel('menu-help').click();
  cy.getBySel('help').should('be.visible');
}

const headings = (sel: string) =>
  cy
    .getBySel(sel)
    .find('h3')
    .then(($h) => [...$h].map((h) => h.textContent!.trim()));

describe('Help', () => {
  it('explains a time keeper card, with the flags in the order tapping goes through them', () => {
    openCard('Cowbell');
    openHelp();
    cy.get('#help-title').should('have.text', 'Time Keeper Help');
    headings('help-item').should('deep.equal', [
      'Set up your card',
      'Add a photo',
      'Add your checks',
      'Set the check type',
      'Drop',
    ]);
    cy.contains('[data-cy=help-item]', 'Add a photo').find('svg').should('be.visible');
    headings('help-flag').should('deep.equal', ['Secret', 'Emergency', 'Known', 'Finish', 'Start']);
    cy.getBySel('help-flag')
      .find('img')
      .should(($flags) => {
        const names = [...$flags].map(
          (img) => (img as HTMLImageElement).src.match(/(\w+)\.png/)![1],
        );
        expect(names).to.deep.equal(['secret', 'emergency', 'known', 'finish', 'start']);
        $flags.each((_, img) => {
          expect((img as HTMLImageElement).naturalWidth).to.be.greaterThan(0);
        });
      });
    cy.getBySel('help-dq').find('h3').should('contain.text', 'DQ');
    cy.getBySel('help-dq').should('contain.text', 'the first check that disqualifies you');
  });

  it('explains a sprint card', () => {
    openCard('Sprinter');
    openHelp();
    cy.get('#help-title').should('have.text', 'Sprint Help');
    headings('help-item').should('deep.equal', [
      'Set up your card',
      'Add a photo',
      'Enter your tests',
      'Add or delete tests',
    ]);
    cy.contains('[data-cy=help-item]', 'Add a photo').find('svg').should('be.visible');
    cy.getBySel('help-flag').should('not.exist');
    cy.getBySel('help-dq').should('not.exist');
  });

  it('closes with Done, Escape and a tap outside, and leaves a clean card clean', () => {
    openCard('Cowbell');
    const closers = [
      () => cy.getBySel('help-done').should('be.visible').and('be.focused').click(),
      () => cy.get('body').type('{esc}'),
      () => cy.getBySel('sheet-backdrop').click('top'),
    ];
    for (const close of closers) {
      openHelp();
      close();
      cy.getBySel('help').should('not.exist');
    }
    expectClean();
  });

  it('keeps unsaved changes', () => {
    openCard('Cowbell');
    cy.getBySel('race-name-input').clear().type('Muddy');
    openHelp();
    cy.getBySel('help-done').click();
    cy.getBySel('race-name-input').should('have.value', 'Muddy');
    expectDirty();
  });

  it('keeps Done in view on a small phone, however far the text scrolls', () => {
    cy.viewport(375, 667);
    openCard('Cowbell');
    openHelp();
    const doneOnScreen = () =>
      cy
        .getBySel('help-done')
        .should(($b) => expect($b[0]!.getBoundingClientRect().bottom).to.be.at.most(667));
    doneOnScreen();
    cy.getBySel('help-item').last().scrollIntoView().should('be.visible');
    doneOnScreen();
  });

  it('goes away with browser Back, and does not come back with Forward', () => {
    openCard('Cowbell');
    openHelp();
    cy.go('back');
    cy.getBySel('race-list').should('be.visible');
    cy.getBySel('help').should('not.exist');
    cy.go('forward');
    cy.getBySel('race-name-input').should('have.value', 'Cowbell');
    cy.getBySel('help').should('not.exist');
  });

  it('goes away when the history moves straight to another card', () => {
    openCard('Cowbell');
    openHelp();
    cy.window().then((win) => {
      win.history.pushState({ page: 'edit', id: 'sp' }, '', '#/edit/sp');
      win.dispatchEvent(new PopStateEvent('popstate', { state: { page: 'edit', id: 'sp' } }));
    });
    cy.getBySel('race-name-input').should('have.value', 'Sprinter');
    cy.getBySel('help').should('not.exist');
  });
});

describe('Help on the first card', () => {
  const NOT_SHOWN = { time_keeper: false, sprint: false };
  const visitNew = () => visitHome([], '#', false, NOT_SHOWN);

  const expectHelp = (title: string) => {
    cy.getBySel('help').should('be.visible');
    cy.get('#help-title').should('have.text', title);
  };
  /** Add a card and check that the help stays closed. It would open when the slide ends. */
  const addWithoutHelp = (type: 'time_keeper' | 'sprint') => {
    addRace(type);
    cy.getBySel('race-name-input').should('be.visible');
    cy.get('html').should('not.have.attr', 'data-nav');
    cy.wait(100);
    cy.getBySel('help').should('not.exist');
  };
  const goHome = () => {
    cy.getBySel('back-button').click();
    cy.getBySel('add-enduro').should('be.visible');
    cy.get('html').should('not.have.attr', 'data-nav');
  };

  it('opens once for each type, also after a reload', () => {
    visitNew();
    addRace('time_keeper');
    expectHelp('Time Keeper Help');
    cy.getBySel('help-done').click();
    cy.getBySel('help').should('not.exist');
    expectClean();
    goHome();
    addWithoutHelp('time_keeper');
    goHome();

    addRace('sprint');
    expectHelp('Sprint Help');
    cy.getBySel('help-done').click();
    goHome();
    cy.reload();
    addWithoutHelp('sprint');
    goHome();
    addWithoutHelp('time_keeper');
  });

  it('opens when the only cards are the examples', () => {
    cy.visit('about:blank');
    cy.visit('/#', { onBeforeLoad: (win) => win.localStorage.clear() });
    cy.getBySel('welcome-continue').click();
    rows().should('have.length', 3);
    addRace('time_keeper');
    expectHelp('Time Keeper Help');
  });

  it('opens for someone who updates and has cards already', () => {
    cy.visit('about:blank');
    cy.visit('/#', {
      onBeforeLoad: (win) =>
        win.localStorage.setItem(
          DB_KEY,
          JSON.stringify({ schemaVersion: 8, data: { races: [TK, SPRINT], hasTipped: false } }),
        ),
    });
    addRace('sprint');
    expectHelp('Sprint Help');
  });

  it('still opens by itself after it was opened from the menu', () => {
    visitHome([TK], '#', false, NOT_SHOWN);
    rows().first().find('[data-cy=race-edit]').click();
    openHelp();
    cy.getBySel('help-done').click();
    goHome();
    addRace('time_keeper');
    expectHelp('Time Keeper Help');
  });

  it('does not flash when Back is pressed during the slide, and opens on the next card', () => {
    visitNew();
    cy.getBySel('add-enduro').click();
    cy.getBySel('add-time-keeper').then(async ($add) => {
      const doc = $add[0]!.ownerDocument;
      const win = doc.defaultView!;
      let flashed = false;
      const observer = new win.MutationObserver(() => {
        flashed ||= !!doc.querySelector('[data-cy=help]');
      });
      const appears = async (sel: string) => {
        while (!doc.querySelector(`[data-cy=${sel}]`)) {
          await new Promise((next) => setTimeout(next, 5));
        }
      };
      observer.observe(doc.body, { childList: true, subtree: true });
      $add[0]!.click();
      await appears('race-name-input');
      expect(doc.documentElement.dataset.nav, 'still sliding').to.eq('push');
      win.history.back();
      await appears('race-list');
      await new Promise((next) => setTimeout(next, 500));
      observer.disconnect();
      expect(flashed, 'the help showed').to.eq(false);
    });
    addRace('time_keeper');
    expectHelp('Time Keeper Help');
  });
});
