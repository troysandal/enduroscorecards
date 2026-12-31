/// <reference types="cypress" />

import {
  TK,
  SP,
  openRace,
  bar,
  expectClean,
  expectDirty,
  saveAndExpectClean,
  answerConfirm,
  leaveEditPageAfterEach,
} from './app_util';

describe('Edit Page: photo', () => {
  leaveEditPageAfterEach();

  // Tapping View (in the keypad's bar) must not pull focus out of a row input, so closing the photo puts it back there.
  const withPhoto = (r: object) => ({ ...r, imagePath: 'x/scoreCard-1.jpeg' });
  const photoKinds = [
    { label: 'Time Keeper', race: withPhoto(TK), add: 'add-check' },
    { label: 'Sprint', race: withPhoto(SP), add: 'add-test' },
  ];

  photoKinds.forEach(({ label, race, add }) => {
    describe(`${label}: photo button`, () => {
      it('is a single icon button that opens the viewer when a photo is attached', () => {
        openRace([race]);
        bar('view-photo').find('svg').should('exist');
        cy.contains('button', 'View').should('not.exist');
        bar('view-photo').click();
        cy.getBySel('photo-viewer').should('exist');
        // The browser has no camera, so there is nothing to retake with. Give canScan() (resolved in onMount) its
        // turn first, as the scan button test does, so a late Retake would be caught.
        if (!Cypress.expose('ENABLE_CARD_SCANNER')) {
          cy.wait(100);
          cy.getBySel('retake-photo').should('not.exist');
        }
      });
    });

    describe(`${label}: photo viewer close and delete`, () => {
      beforeEach(() => {
        openRace([race]);
        bar('view-photo').click();
      });

      it('closes with a round icon button', () => {
        cy.getBySel('close-photo')
          .should('have.attr', 'aria-label', 'Close')
          .find('svg')
          .should('exist');
      });

      it('keeps the photo when the delete confirm is cancelled', () => {
        cy.getBySel('delete-photo').click();
        answerConfirm(false);
        cy.getBySel('photo-viewer').should('exist');
        bar('view-photo').should('exist');
        expectClean();
      });

      it('removes the photo when the delete confirm is accepted', () => {
        cy.getBySel('delete-photo').click();
        answerConfirm(true);
        cy.getBySel('photo-viewer').should('not.exist');
        bar('view-photo').should('not.exist');
        expectDirty();
        saveAndExpectClean();
        bar('view-photo').should('not.exist');
      });
    });

    describe(`${label}: photo viewer zoom`, () => {
      // Two fingers, each a pointer id. Moves are relative to the wrapper's centre.
      const touch = (id: number, x: number, y: number) => ({
        pointerId: id,
        pointerType: 'touch',
        isPrimary: id === 1,
        clientX: x,
        clientY: y,
        force: true,
      });
      const scale = () => cy.getBySel('photo-zoom').invoke('attr', 'data-scale').then(Number);

      beforeEach(() => {
        // Freeze Date only, so the 300ms double-tap window can't be missed on a slow runner.
        cy.clock(Date.now(), ['Date']);
        cy.intercept('GET', '**/scoreCard-1.jpeg*', { fixture: 'scorecard.png' });
        openRace([race]);
        bar('view-photo').click();
        cy.getBySel('photo-zoom').find('img').should('be.visible');
      });

      it('opens at the fitted size', () => {
        scale().should('eq', 1);
      });

      it('zooms in with a pinch and never out past the fitted size', () => {
        cy.getBySel('photo-zoom').then(($el) => {
          const r = $el[0]!.getBoundingClientRect();
          const cx = r.left + r.width / 2;
          const cy0 = r.top + r.height / 2;
          const z = cy.getBySel('photo-zoom');
          z.trigger('pointerdown', touch(1, cx - 20, cy0));
          z.trigger('pointerdown', touch(2, cx + 20, cy0));
          z.trigger('pointermove', touch(1, cx - 60, cy0));
          z.trigger('pointermove', touch(2, cx + 60, cy0));
          z.trigger('pointerup', touch(1, cx - 60, cy0));
          z.trigger('pointerup', touch(2, cx + 60, cy0));
          scale().should('be.within', 2.9, 3.1);
          cy.getBySel('photo-zoom')
            .find('img')
            .should('have.css', 'transform')
            .and('match', /^matrix\((2\.9\d*|3(\.\d*)?), 0, 0, /);

          // Pinch back in further than the start: stops at 1.
          z.trigger('pointerdown', touch(1, cx - 100, cy0));
          z.trigger('pointerdown', touch(2, cx + 100, cy0));
          z.trigger('pointermove', touch(1, cx - 2, cy0));
          z.trigger('pointermove', touch(2, cx + 2, cy0));
          z.trigger('pointerup', touch(1, cx - 2, cy0));
          z.trigger('pointerup', touch(2, cx + 2, cy0));
          scale().should('eq', 1);
        });
      });

      it('toggles with a double tap', () => {
        const tap = () => {
          cy.getBySel('photo-zoom').trigger('pointerdown', touch(1, 100, 300));
          cy.getBySel('photo-zoom').trigger('pointerup', touch(1, 100, 300));
        };
        tap();
        tap();
        scale().should('eq', 2.5);
        tap();
        tap();
        scale().should('eq', 1);
      });

      it('only pans once zoomed', () => {
        const transform = () => cy.getBySel('photo-zoom').find('img').invoke('css', 'transform');
        cy.getBySel('photo-zoom').trigger('pointerdown', touch(1, 100, 300));
        cy.getBySel('photo-zoom').trigger('pointermove', touch(1, 160, 340));
        cy.getBySel('photo-zoom').trigger('pointerup', touch(1, 160, 340));
        transform().should('match', /^(none|matrix\(1, 0, 0, 1, 0, 0\))$/);
      });

      it('is still closable after zooming', () => {
        cy.getBySel('photo-zoom').trigger('pointerdown', touch(1, 100, 300));
        cy.getBySel('photo-zoom').trigger('pointerup', touch(1, 100, 300));
        cy.getBySel('photo-zoom').trigger('pointerdown', touch(1, 100, 300));
        cy.getBySel('photo-zoom').trigger('pointerup', touch(1, 100, 300));
        cy.getBySel('close-photo').click();
        cy.getBySel('photo-viewer').should('not.exist');
      });
    });

    describe(`${label}: photo viewer focus`, () => {
      beforeEach(() => {
        openRace([race]);
        bar(add).click();
        // Adding a row focuses it; remember which input that is.
        cy.focused()
          .should('match', 'tbody input')
          .then(($el) => cy.wrap($el).as('input'));
      });

      it('returns focus to the row input after Close', () => {
        bar('view-photo').click();
        cy.getBySel('photo-viewer').should('exist');
        cy.getBySel('close-photo').click();
        cy.getBySel('photo-viewer').should('not.exist');
        cy.focused().then(($f) => cy.get('@input').then(($el) => expect($f[0]).to.equal($el[0])));
      });

      it('returns focus to the row input after Escape', () => {
        bar('view-photo').click();
        cy.get('body').type('{esc}');
        cy.getBySel('photo-viewer').should('not.exist');
        cy.focused().then(($f) => cy.get('@input').then(($el) => expect($f[0]).to.equal($el[0])));
      });
    });
  });
});
