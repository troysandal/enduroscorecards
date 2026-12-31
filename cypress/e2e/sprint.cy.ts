/// <reference types="cypress" />

import {
  visitHome,
  addRace,
  answerConfirm,
  expectClean,
  saveAndExpectClean,
  rows,
  bar,
  enablePad,
  expectRowHighlighted,
  expectRowNotHighlighted,
} from './app_util';

describe('Sprint Enduro', () => {
  function verifyNumberOfChecks(expected: number) {
    cy.get('tbody tr').should('have.length', expected);
  }

  describe('Standard Format', () => {
    function createTest(enter: string, exit: string) {
      bar('add-test').click();
      cy.get('tbody tr:last-child').within(() => {
        let fragments = enter.split(':');
        cy.get('input.enterTime').eq(0).clear().type(fragments[0]);
        cy.get('input.enterTime').eq(1).clear().type(fragments[1]);
        cy.get('input.enterTime').eq(2).clear().type(fragments[2]);
        fragments = exit.split(':');
        cy.get('input.exitTime').eq(0).clear().type(fragments[0]);
        cy.get('input.exitTime').eq(1).clear().type(fragments[1]);
        cy.get('input.exitTime').eq(2).clear().type(fragments[2]);
      });
    }

    // Delete is in the keypad's bar and acts on the focused row; the card keeps at least one row.
    function deleteTest(index: number) {
      enablePad();
      cy.get('tbody tr').eq(index).find('input.enterTime').eq(0).focus();
      cy.getBySel('delete-test').click();
      answerConfirm(true);
    }

    function checkScore(expected: string) {
      const sels = ['hour', 'minute', 'second'];
      expected.split(':').forEach((v, ix) => {
        cy.getBySel(`score-${sels[ix]}`).should('have.text', v);
      });
    }

    beforeEach(() => {
      visitHome();
      addRace('sprint');
      expectClean(); // a brand new race starts clean
    });

    it('always keeps one row: Delete is off on the last one', () => {
      bar('delete-test').should('have.attr', 'aria-disabled', 'true');
      verifyNumberOfChecks(1);
    });

    it('supports 24 hour time', () => {
      createTest('09:18:00', '09:47:19');
      createTest('09:56:20', '10:03:32');
      createTest('10:32:40', '11:20:01');
      createTest('12:28:20', '12:53:09');
      createTest('12:59:40', '13:06:10');
      createTest('13:22:00', '14:09:04');
      createTest('14:21:40', '14:24:28');
      deleteTest(0); // the blank test a new sprint starts with

      checkScore('02:45:03');
      saveAndExpectClean();
    });

    it('supports am/pm', () => {
      createTest('09:18:00', '09:47:19');
      createTest('09:56:20', '10:03:32');
      createTest('10:32:40', '11:20:01');
      createTest('12:28:20', '12:53:09');
      createTest('12:59:40', '1:06:10');
      createTest('1:22:00', '2:09:04');
      createTest('2:21:40', '2:24:28');
      deleteTest(0); // the blank test a new sprint starts with

      checkScore('02:45:03');
      saveAndExpectClean();
    });

    it('advances on 00', () => {
      cy.get('tbody tr:last-child').within(() => {
        cy.get('input.enterTime').eq(0).clear().type('00');
        cy.get('input.enterTime').eq(1).should('have.focus');
      });
      saveAndExpectClean();
    });

    it('can delete single sprint', () => {
      createTest('01:00:00', '01:20:00');
      createTest('02:00:00', '02:15:00');
      createTest('03:00:00', '03:30:00');
      deleteTest(0); // the blank test a new sprint starts with

      checkScore('01:05:00');
      deleteTest(1);
      checkScore('00:50:00');
      saveAndExpectClean();
    });
  });

  describe('Rider minute', () => {
    beforeEach(() => {
      visitHome();
      addRace('sprint');
    });

    it('starts blank without an error, and is kept as "32C"', () => {
      cy.getBySel('rider-minute')
        .should('have.value', '')
        .and('have.attr', 'aria-invalid', 'false');
      cy.getBySel('rider-minute').type('32c').blur();
      cy.getBySel('rider-minute')
        .should('have.value', '32C')
        .and('have.attr', 'aria-invalid', 'false');
      saveAndExpectClean();
      cy.reload();
      cy.getBySel('rider-minute').should('have.value', '32C');
    });

    it('treats spaces alone as blank', () => {
      cy.getBySel('rider-minute').type('   ').blur();
      cy.getBySel('rider-minute')
        .should('have.value', '')
        .and('have.attr', 'aria-invalid', 'false');
      expectClean();
    });

    it('flags text that is not a minute and a letter', () => {
      cy.getBySel('rider-minute').type('B5').blur();
      cy.getBySel('rider-minute')
        .should('have.value', 'B5')
        .and('have.attr', 'aria-invalid', 'true');
    });
  });

  describe('Delete button', () => {
    beforeEach(() => {
      visitHome();
      addRace('sprint');
    });

    it('is off on the last remaining row, and on with two or more and a row focused (that row is highlighted)', () => {
      bar('add-test').click(); // two rows now; the new one has focus
      verifyNumberOfChecks(2);
      cy.getBySel('delete-test').should('not.have.attr', 'aria-disabled');
      expectRowHighlighted(cy.get('tbody tr').last());
      expectRowNotHighlighted(cy.get('tbody tr').first());
      cy.get('tbody tr').first().find('input.exitTime').eq(1).focus();
      cy.getBySel('delete-test').should('not.have.attr', 'aria-disabled');
      expectRowHighlighted(cy.get('tbody tr').first());
      expectRowNotHighlighted(cy.get('tbody tr').last());
      // Race details are not a row: nothing to delete there (and no keypad bar either).
      cy.getBySel('race-name-input').focus();
      cy.getBySel('race-bar').should('not.exist');
    });

    it('keeps the row when cancelled', () => {
      bar('add-test').click();
      verifyNumberOfChecks(2);
      cy.get('tbody tr').first().find('input.enterTime').eq(0).focus();
      cy.getBySel('delete-test').click();
      answerConfirm(false);
      verifyNumberOfChecks(2);
      cy.get('tbody tr').first().find('input.enterTime').eq(0).should('have.focus');
    });
  });

  describe('Pressing Enter key in checkpoint', () => {
    function fillTime(selector: string, time: string) {
      const fragments = time.split(':');
      cy.get(selector).eq(0).clear().type(fragments[0]);
      cy.get(selector).eq(1).clear().type(fragments[1]);
      cy.get(selector).eq(2).clear().type(fragments[2]);
    }

    beforeEach(() => {
      visitHome();
      addRace('sprint');
      expectClean(); // a brand new race starts clean
    });

    it('does nothing when the row is blank', () => {
      cy.get('tbody tr:last-child').within(() => {
        cy.get('input.enterTime').eq(0).type('{enter}');
      });
      verifyNumberOfChecks(1);
      expectClean();
    });

    it('does nothing when only the enter time is filled', () => {
      cy.get('tbody tr:last-child').within(() => {
        fillTime('input.enterTime', '09:18:00');
        cy.get('input.enterTime').eq(2).type('{enter}');
      });
      verifyNumberOfChecks(1);
      saveAndExpectClean();
    });

    it('adds a test once the row is a complete, valid test, and focuses the new row', () => {
      cy.get('tbody tr:last-child').within(() => {
        fillTime('input.enterTime', '09:18:00');
        fillTime('input.exitTime', '09:47:19');
        cy.get('input.exitTime').eq(2).type('{enter}');
      });
      verifyNumberOfChecks(2);
      cy.get('tbody tr:last-child input.enterTime').eq(0).should('have.focus');
      saveAndExpectClean();
    });

    it('does nothing in an earlier row, even if valid', () => {
      cy.get('tbody tr:last-child').within(() => {
        fillTime('input.enterTime', '09:18:00');
        fillTime('input.exitTime', '09:47:19');
        cy.get('input.exitTime').eq(2).type('{enter}');
      });
      verifyNumberOfChecks(2);

      cy.get('tbody tr:first-child').within(() => {
        cy.get('input.exitTime').eq(2).type('{enter}');
      });
      verifyNumberOfChecks(2);
      saveAndExpectClean();
    });

    it('adds a test pressed in an enter-time field', () => {
      cy.get('tbody tr:last-child').within(() => {
        fillTime('input.enterTime', '09:18:00');
        fillTime('input.exitTime', '09:47:19');
        cy.get('input.enterTime').eq(0).type('{enter}');
      });
      verifyNumberOfChecks(2);
      saveAndExpectClean();
    });
  });
  describe('Focus on add test', () => {
    function noRowInputFocused() {
      cy.get('tbody input:focus').should('not.exist');
    }

    beforeEach(() => {
      visitHome();
      addRace('sprint');
      expectClean();
    });

    it('does not focus a row on a new sprint; Add Test focuses the new row only', () => {
      noRowInputFocused();
      cy.get('tbody tr').first().find('input.enterTime').eq(0).focus();
      cy.get('tbody tr').first().find('input.enterTime').eq(0).should('have.focus');

      bar('add-test').click();
      verifyNumberOfChecks(2);
      cy.get('tbody tr').last().find('input.enterTime').eq(0).should('have.focus');
      cy.get('tbody tr').first().find('input.enterTime').eq(0).should('not.have.focus');
    });

    it('does not move focus when reopening a saved, filled-in sprint', () => {
      cy.get('tbody tr:last-child').within(() => {
        ['enterTime', 'exitTime'].forEach((cls, i) => {
          const t = i === 0 ? ['09', '18', '00'] : ['09', '47', '19'];
          t.forEach((v, ix) => cy.get(`input.${cls}`).eq(ix).clear().type(v));
        });
      });
      saveAndExpectClean();
      cy.go('back');
      rows().first().find('[data-cy="race-edit"]').click();
      verifyNumberOfChecks(1);
      noRowInputFocused();
    });
  });
});
