/// <reference types="cypress" />

import {
  TK,
  SP,
  visitHome,
  rows,
  rowNames,
  openRace,
  expectClean,
  expectDirty,
  saveAndExpectClean,
  expectConfirm,
  answerConfirm,
  expectNoConfirm,
  UNSAVED_MSG,
  leaveEditPageAfterEach,
  nameInput,
  rename,
} from './app_util';

// Each race kind gets the same suite.
const kinds = [
  { label: 'Time Keeper', race: TK, id: 'tk1', name: 'Time Keeper Race' },
  { label: 'Sprint', race: SP, id: 'sp1', name: 'Sprint Race' },
];

describe('Edit Page: navigation', () => {
  leaveEditPageAfterEach();

  kinds.forEach(({ label, race, id, name }) => {
    const hash = `#/edit/${id}`;

    describe(`${label}: Back button`, () => {
      it('goes Home without a confirm when clean', () => {
        openRace([race]);
        cy.getBySel('back-button').click();
        cy.location('hash').should('eq', '#/');
        rows().should('have.length', 1);
        expectNoConfirm();
      });

      it('stays on Edit when the discard confirm is declined', () => {
        openRace([race]);
        rename('Unsaved');
        cy.getBySel('back-button').click();

        expectConfirm(UNSAVED_MSG);
        answerConfirm(false);
        cy.location('hash').should('eq', hash);
        nameInput().should('have.value', 'Unsaved');
        expectDirty();
      });

      it('can still leave after declining once', () => {
        openRace([race]);
        rename('Unsaved');
        cy.getBySel('back-button').click();
        answerConfirm(false);
        cy.location('hash').should('eq', hash);

        cy.getBySel('back-button').click();
        expectConfirm(UNSAVED_MSG);
        answerConfirm(true);
        cy.location('hash').should('eq', '#/');
        rowNames().eq(0).should('contain.text', name);
      });

      it('discards the edits when the confirm is accepted', () => {
        openRace([race]);
        rename('Unsaved');
        cy.getBySel('back-button').click();
        answerConfirm(true);
        cy.location('hash').should('eq', '#/');
        rowNames().eq(0).should('contain.text', name);

        rows().eq(0).find('[data-cy="race-edit"]').click();
        nameInput().should('have.value', name);
        expectClean();
      });
    });

    describe(`${label}: browser back and forward`, () => {
      it('goes Home without a confirm when clean', () => {
        openRace([race]);
        cy.go('back');
        cy.location('hash').should('eq', '#/');
        rows().should('have.length', 1);
        expectNoConfirm();
      });

      it('stays on Edit when dirty and the confirm is declined', () => {
        openRace([race]);
        rename('Unsaved');
        cy.go('back');

        expectConfirm(UNSAVED_MSG);
        answerConfirm(false);
        cy.location('hash').should('eq', hash);
        nameInput().should('have.value', 'Unsaved');
        expectDirty();
      });

      it('goes Home and discards when dirty and the confirm is accepted', () => {
        openRace([race]);
        rename('Unsaved');
        cy.go('back');

        expectConfirm(UNSAVED_MSG);
        answerConfirm(true);
        cy.location('hash').should('eq', '#/');
        rowNames().eq(0).should('contain.text', name);
        cy.reload();
        rowNames().eq(0).should('contain.text', name);
      });

      it('asks again on every back attempt after a decline', () => {
        openRace([race]);
        rename('Unsaved');
        cy.go('back');
        expectConfirm(UNSAVED_MSG);
        answerConfirm(false);
        cy.location('hash').should('eq', hash);
        cy.go('back');
        expectConfirm(UNSAVED_MSG);
        answerConfirm(false);
        cy.location('hash').should('eq', hash);

        cy.go('back');
        expectConfirm(UNSAVED_MSG);
        answerConfirm(true);
        cy.location('hash').should('eq', '#/');
      });

      it('handles navigation one step at a time: a forward while the discard dialog is open waits for the answer', () => {
        // The dialog is asynchronous, so a second popstate can arrive while it is open. If it were
        // handled at once, answering Discard afterwards would blank the Edit page that the URL
        // (now back on #/edit/...) says is showing.
        openRace([race]);
        rename('Unsaved');
        cy.go('back');
        expectConfirm(UNSAVED_MSG);
        cy.go('forward');
        answerConfirm(true);

        cy.location('hash').should('eq', hash);
        nameInput().should('have.value', name);
        expectClean();
        expectNoConfirm();
      });

      it('does not ask after a save', () => {
        openRace([race]);
        rename('Saved Name');
        saveAndExpectClean();
        cy.go('back');
        cy.location('hash').should('eq', '#/');
        expectNoConfirm();
      });

      it('reopens the saved race on forward, clean', () => {
        openRace([race]);
        rename('Saved Name');
        saveAndExpectClean();
        cy.go('back');
        cy.location('hash').should('eq', '#/');

        cy.go('forward');
        cy.location('hash').should('eq', hash);
        nameInput().should('have.value', 'Saved Name');
        expectClean();
      });

      it('reopens the original values on forward after a discard, clean', () => {
        openRace([race]);
        rename('Unsaved');
        cy.go('back');
        answerConfirm(true);
        cy.location('hash').should('eq', '#/');

        cy.go('forward');
        cy.location('hash').should('eq', hash);
        nameInput().should('have.value', name);
        expectClean();
      });

      it('guards a deep linked Edit page too', () => {
        visitHome([race], hash);
        rename('Unsaved');
        cy.go('back');
        answerConfirm(false);
        cy.location('hash').should('eq', hash);
        nameInput().should('have.value', 'Unsaved');

        cy.go('back');
        answerConfirm(true);
        cy.location('hash').should('eq', '#/');
        rows().should('have.length', 1);
      });
    });
  });
});
