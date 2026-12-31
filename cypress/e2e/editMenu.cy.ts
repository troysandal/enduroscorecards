/// <reference types="cypress" />

// The Edit header's ≡ menu.
import {
  answerConfirm,
  expectConfirm,
  expectMenuFades,
  expectNoConfirm,
  flushMicrotasks,
  openHeaderMenu,
  openRace,
  rowNames,
  seedRace,
  UNSAVED_MSG,
} from './app_util';

const TK = {
  ...seedRace('tk', 'Cowbell', 'time_keeper', '2026-11-06T17:00:00.000Z'),
  timeCard: {
    riderMinute: '1',
    format: 'AMA',
    checkpoints: [
      { type: 'secret', minute: 10, seconds: 30, drop: false },
      { type: 'secret', minute: 20, seconds: 30, drop: false },
    ],
  },
};

const openMenu = () => openHeaderMenu('edit-menu');

describe('Edit menu', () => {
  beforeEach(() => openRace([TK]));

  it('lists its items in order', () => {
    openMenu();
    cy.get('[data-cy=edit-menu] > *')
      .then(($els) =>
        [...$els].map((el) =>
          el.getAttribute('role') === 'separator' ? '---' : el.textContent!.trim(),
        ),
      )
      .should('deep.equal', [
        'Share',
        'Preview',
        '---',
        'Reset Card',
        'Delete Card',
        '---',
        'Help',
        'Feedback',
      ]);
    cy.focused().should('not.exist');
  });

  it('closes on Escape and on a tap outside', () => {
    openMenu();
    cy.get('body').type('{esc}');
    cy.getBySel('edit-menu').should('not.exist');
    openMenu();
    cy.getBySel('edit-menu-backdrop').click('bottomLeft');
    cy.getBySel('edit-menu').should('not.exist');
  });

  it('fades out on a choice, which runs at once', () => {
    openMenu();
    expectMenuFades('edit-menu', 'outrostart', () => cy.getBySel('menu-reset').click());
    expectConfirm('Are you sure you want to reset the score card?');
  });

  it('takes no second tap while it closes, on a row or on the page', () => {
    openMenu();
    cy.getBySel('menu-preview').then(async ($row) => {
      const doc = $row[0]!.ownerDocument;
      /** What a tap in the middle of `el` would hit. */
      const hit = (el: Element) => {
        const r = el.getBoundingClientRect();
        return doc
          .elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)!
          .getAttribute('data-cy');
      };
      const under = ['menu-preview', 'menu-reset', 'back-button'].map((sel) =>
        doc.querySelector(`[data-cy=${sel}]`)!,
      );
      expect(hit($row[0]!)).to.eq('menu-preview');
      $row[0]!.click();
      await flushMicrotasks();
      expect(under.map(hit)).to.deep.equal(Array(3).fill('edit-menu-backdrop'));
    });
    cy.getBySel('edit-menu').should('not.exist');
    cy.getBySel('edit-menu-backdrop').should('not.exist');
  });

  it('resets the card only after confirming', () => {
    openMenu();
    cy.getBySel('menu-reset').click();
    cy.getBySel('edit-menu').should('not.exist');
    expectConfirm('Are you sure you want to reset the score card?');
    answerConfirm(false);
    cy.get('tbody tr').should('have.length', 2);
    openMenu();
    cy.getBySel('menu-reset').click();
    answerConfirm(true);
    cy.get('tbody tr').should('have.length', 1);
  });

  it('keeps the card when the delete is cancelled', () => {
    openMenu();
    cy.getBySel('menu-delete').click();
    expectConfirm('Are you sure you want to delete "Cowbell"? This can\'t be undone.');
    answerConfirm(false);
    cy.location('hash').should('eq', '#/edit/tk');
  });

  it('deletes the card, unsaved edits and all, without asking about them', () => {
    cy.getBySel('race-name-input').type(' 2');
    openMenu();
    cy.getBySel('menu-delete').click();
    answerConfirm(true);
    cy.getBySel('add-enduro').should('be.visible');
    expectNoConfirm();
    rowNames().should('not.exist');
    cy.window()
      .its('localStorage')
      .invoke('getItem', 'enduro_time_card')
      .should('not.contain', 'Cowbell');
  });

  [false, true].forEach((dirty) => {
    it(`deletes the card when browser Back comes before the answer (${dirty ? 'unsaved edits' : 'clean'})`, () => {
      if (dirty) {
        cy.getBySel('race-name-input').type(' 2');
      }
      openMenu();
      cy.getBySel('menu-delete').click();
      cy.getBySel('confirm-sheet').should('be.visible');
      cy.go('back');
      cy.location('hash').should('eq', '#/');
      answerConfirm(true);
      // Back is handled after the answer, and by then there is nothing to discard.
      expectNoConfirm();
      cy.getBySel('add-enduro').should('be.visible');
      rowNames().should('not.exist');
      cy.window()
        .its('localStorage')
        .invoke('getItem', 'enduro_time_card')
        .should('not.contain', 'Cowbell');
    });
  });

  it('still asks about unsaved edits when the delete is cancelled after browser Back', () => {
    cy.getBySel('race-name-input').type(' 2');
    openMenu();
    cy.getBySel('menu-delete').click();
    cy.getBySel('confirm-sheet').should('be.visible');
    cy.go('back');
    cy.getBySel('confirm-cancel').click();
    expectConfirm(UNSAVED_MSG);
    answerConfirm(false);
    cy.location('hash').should('eq', '#/edit/tk');
    cy.getBySel('race-name-input').should('have.value', 'Cowbell 2');
  });

  it('links Feedback to a mail holding the card as it is on screen', () => {
    cy.getBySel('race-name-input').type(' 2');
    openMenu();
    cy.getBySel('menu-feedback')
      .should('have.attr', 'href')
      .and('match', /^mailto:scorecard@photagonist\.com\?subject=/)
      .then((href) => {
        const body = decodeURIComponent(String(href).split('&body=')[1]!);
        expect(body).to.contain('"schemaVersion"');
        expect(body).to.contain('"name":"Cowbell 2"');
      });
  });
});

describe('Edit menu: photo', () => {
  it('opens the viewer when the card has a photo', () => {
    openRace([{ ...TK, imagePath: 'x/scoreCard-1.jpeg' }]);
    openMenu();
    cy.getBySel('menu-photo').click();
    cy.getBySel('photo-viewer').should('exist');
    cy.getBySel('edit-menu').should('not.exist');
  });

  it('keeps the photo when the card is reset', () => {
    openRace([{ ...TK, imagePath: 'x/scoreCard-1.jpeg' }]);
    openMenu();
    cy.getBySel('menu-reset').click();
    answerConfirm(true);
    cy.get('tbody tr').should('have.length', 1);
    openMenu();
    cy.getBySel('menu-photo').click();
    cy.getBySel('photo-viewer').should('exist');
  });
});
