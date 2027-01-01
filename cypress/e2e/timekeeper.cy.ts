/// <reference types="cypress" />

import {
  saveAndExpectClean,
  rows,
  answerConfirm,
  bar,
  enablePad,
  expectRowHighlighted,
  expectRowNotHighlighted,
} from './app_util';

import {
  addCheck,
  setSecret,
  addSecret,
  addKnown,
  addEmergency,
  addStart,
  addFinish,
  setDropped,
  checkScore,
  newTimeKeeper,
} from './timekeeper_util';

/** Row `row` (0-based) shows these scores, both struck through or both not. */
function expectRowScore(row: number, points: string, epoints: string, struck: boolean) {
  const line = struck ? 'line-through' : 'none';
  cy.getBySel('tkr')
    .eq(row)
    .find('[data-cy=row-points]')
    .should('have.text', points)
    .and('have.css', 'text-decoration-line', line);
  cy.getBySel('tkr')
    .eq(row)
    .find('[data-cy=row-epoints]')
    .should('have.text', epoints)
    .and('have.css', 'text-decoration-line', line);
}

/** The rows that aren't struck through add up to the totals. */
function expectRowsAddUp() {
  cy.document().should((doc) => {
    for (const name of ['points', 'epoints']) {
      const counted = [...doc.querySelectorAll(`[data-cy=row-${name}]`)].filter(
        (cell) => doc.defaultView!.getComputedStyle(cell).textDecorationLine === 'none',
      );
      const total = doc.querySelector(`[data-cy=score-${name}]`)!.textContent;
      expect(
        Cypress._.sumBy(counted, (cell) => Number(cell.textContent)),
        name,
      ).to.eq(Number(total));
    }
  });
}

describe('Time Keeper Enduro', () => {
  describe('AMA Format', () => {
    beforeEach(() => {
      newTimeKeeper(17);
    });

    it('scores correctly', () => {
      setSecret(16); // #1
      addSecret(17); // #2
      addEmergency(17, 30); // #3
      addSecret(17); // #4
      addSecret(17); // #5
      addSecret(17); // #6
      addEmergency(18, 23); // #7
      addSecret(17); // #8
      addStart(17); // #9
      addEmergency(26, 3); // #10
      addSecret(17, true); // #11
      addEmergency(21, 40); // #12
      addKnown(17); // #13

      checkScore(13, 16, 816, false);
      // Per-row scores add up to the totals above
      const sum = (cells: JQuery) =>
        Cypress._.sumBy(cells.toArray(), (cell) => Number(cell.textContent));
      cy.getBySel('row-points').should((cells) => expect(sum(cells)).to.eq(16));
      cy.getBySel('row-epoints').should((cells) => expect(sum(cells)).to.eq(816));

      // Check that dropped emergencies drop epoints
      setDropped(12, true);
      checkScore(13, 12, 566, false);

      // Dropped rows show 0 and nothing is struck through
      expectRowScore(11, '0', '0', false);
      cy.getBySel('tkr')
        .eq(11)
        .find('input[data-numpad]')
        .should('have.css', 'text-decoration-line', 'none');
      expectRowsAddUp();

      // Check that < 15s early to known DQs
      addKnown(1); // #14
      checkScore(13, 12, 566, true);

      // The row that causes the DQ is the only one marked
      cy.getBySel('tkr').filter('[data-dq]').should('have.length', 1);
      cy.getBySel('tkr').eq(13).should('have.attr', 'data-dq');
      cy.getBySel('row-dq').should('have.length', 1).and('contain.text', 'DQ');
      cy.getBySel('tkr').eq(13).find('[data-cy=row-dq]').should('be.visible');

      // From the DQ row on, only the points are struck through
      addSecret(20); // #15
      checkScore(13, 12, 566, true);
      expectRowScore(12, '0', '0', false);
      expectRowScore(13, '77', '0', true);
      expectRowScore(14, '3', '0', true);
      cy.getBySel('tkr')
        .eq(13)
        .find('input[data-numpad]')
        .should('have.css', 'text-decoration-line', 'none');
      expectRowsAddUp();

      // Check that dropped DQ checks don't DQ you
      setDropped(14, true);
      checkScore(15, 15, 566, false);
      cy.getBySel('tkr').filter('[data-dq]').should('have.length', 0);
      cy.getBySel('row-dq').should('not.exist');
      expectRowScore(13, '0', '0', false);
      expectRowScore(14, '3', '0', false);
      expectRowsAddUp();
      saveAndExpectClean();
    });

    it('is free to be early to a Finish, unlike a Known, up to 15 minutes', () => {
      setSecret(18); // #1
      addKnown(2); // #2, 15 early
      addFinish(2); // #3, 15 early
      expectRowScore(1, '72', '0', false);
      expectRowScore(2, '0', '0', false);
      checkScore(3, 73, 0, false);

      addFinish(1); // #4, 16 early
      cy.getBySel('tkr').eq(3).should('have.attr', 'data-dq');
      checkScore(3, 73, 0, true);
      saveAndExpectClean();
    });

    it('does not score invalid rows', () => {
      setSecret(18);
      addSecret(18);

      checkScore(2, 2, 0, false);

      setSecret(NaN);
      checkScore(1, 1, 0, true);
      saveAndExpectClean();
    });

    it('shows 0 for a dropped row with no time', () => {
      setSecret(18);
      addSecret(18);
      setSecret(NaN);
      checkScore(1, 1, 0, true);

      setDropped(2, true);
      checkScore(1, 1, 0, false);
      expectRowScore(1, '0', '0', false);
      expectRowsAddUp();
      saveAndExpectClean();
    });
  });

  describe('Brand X', () => {
    beforeEach(() => {
      newTimeKeeper(17, 'BrandX');
    });

    it('Scores Properly', () => {
      setSecret(18);
      addSecret(18);

      checkScore(2, 1, 0, false);
      saveAndExpectClean();
    });

    it('is free to be early to a Finish, unlike a Known, up to 15 minutes', () => {
      setSecret(18); // #1
      addKnown(16); // #2, 1 early
      addFinish(2); // #3, 15 early
      expectRowScore(1, '2', '0', false);
      expectRowScore(2, '0', '0', false);
      checkScore(3, 3, 0, false);

      addFinish(1); // #4, 16 early
      cy.getBySel('tkr').eq(3).should('have.attr', 'data-dq');
      checkScore(3, 3, 0, true);
      saveAndExpectClean();
    });

    it('does not score invalid rows', () => {
      setSecret(18);
      addSecret(18);

      checkScore(2, 1, 0, false);

      setSecret(NaN);
      checkScore(1, 1, 0, true);
      saveAndExpectClean();
    });
  });

  describe('Rider minute with a row letter', () => {
    beforeEach(() => {
      newTimeKeeper();
    });

    it('is kept as "5B", and scores from the minute', () => {
      cy.getBySel('rider-minute').clear().type('5b').blur();
      cy.getBySel('rider-minute')
        .should('have.value', '5B')
        .and('have.attr', 'aria-invalid', 'false');
      addCheck(); // the new check starts at the rider minute
      cy.get('tbody tr').eq(1).find('input').first().should('have.value', '5');
      setSecret(7);
      checkScore(2, 19, 0, false); // 4 early on the minute 1 check (17), then 2 late
      saveAndExpectClean();
      cy.reload();
      cy.getBySel('rider-minute').should('have.value', '5B');
    });

    it('flags text that is not a minute and a letter', () => {
      cy.getBySel('rider-minute').clear().type('B5').blur();
      cy.getBySel('rider-minute')
        .should('have.value', 'B5')
        .and('have.attr', 'aria-invalid', 'true');
    });
  });

  describe('Delete button', () => {
    beforeEach(() => {
      newTimeKeeper();
    });

    it('is off on the last remaining row, so a card always keeps one', () => {
      bar('delete-check').should('have.attr', 'aria-disabled', 'true');
      cy.getBySel('tkr').should('have.length', 1);
    });

    it('is on with two or more rows and a row focused (that row is highlighted)', () => {
      addCheck(); // two rows now; the new one has focus
      cy.getBySel('delete-check').should('not.have.attr', 'aria-disabled');
      expectRowHighlighted(cy.get('tbody tr').last());
      expectRowNotHighlighted(cy.get('tbody tr').first());
      cy.get('tbody tr').first().find('input').first().focus();
      cy.getBySel('delete-check').should('not.have.attr', 'aria-disabled');
      expectRowHighlighted(cy.get('tbody tr').first());
      expectRowNotHighlighted(cy.get('tbody tr').last());
    });

    it('deletes the focused row after confirming', () => {
      enablePad();
      cy.get('tbody tr').first().find('input').first().clear().type('11');
      addCheck();
      cy.get('tbody tr').eq(1).find('input').first().clear().type('22');
      cy.getBySel('tkr').should('have.length', 2);
      cy.get('tbody tr').first().find('input').first().focus();
      cy.getBySel('delete-check').click();
      answerConfirm(true);
      cy.getBySel('tkr').should('have.length', 1);
      cy.get('tbody tr').first().find('input').first().should('have.value', '22');
      // Focus moves to the row that took its place, so typing carries on there. It is the last row now, so Delete is off.
      cy.get('tbody tr').first().find('input').first().should('have.focus');
      cy.getBySel('delete-check').should('have.attr', 'aria-disabled', 'true');
    });

    it('keeps the row when cancelled', () => {
      addCheck();
      cy.get('tbody tr').first().find('input').first().focus();
      cy.getBySel('delete-check').click();
      answerConfirm(false);
      cy.getBySel('tkr').should('have.length', 2);
      cy.get('tbody tr').first().find('input').first().should('have.focus');
    });
  });

  describe('Pressing Enter key in checkpoint', () => {
    beforeEach(() => {
      newTimeKeeper();
    });

    function verifyNumberOfChecks(expected: number) {
      cy.getBySel('tkr').its('length').should('eq', expected);
    }

    it('does nothing when the last row is blank', () => {
      cy.get('tbody tr:last-child')
        .first()
        .within(() => {
          cy.get('input').first().clear().type('{enter}');
        });
      verifyNumberOfChecks(1);
      saveAndExpectClean();
    });

    it('adds a check when the last row is valid, and focuses the new row', () => {
      cy.get('tbody tr:last-child')
        .first()
        .within(() => {
          cy.get('input').first().clear().type('17');
          cy.get('input').first().type('{enter}');
        });
      verifyNumberOfChecks(2);
      cy.get('tbody tr:last-child input').first().should('have.focus');
      saveAndExpectClean();
    });

    it('does nothing in an earlier row, even if valid', () => {
      cy.get('tbody tr:last-child')
        .first()
        .within(() => {
          cy.get('input').first().clear().type('17');
          cy.get('input').first().type('{enter}');
        });
      verifyNumberOfChecks(2);

      cy.get('tbody tr:first-child')
        .first()
        .within(() => {
          cy.get('input').first().type('{enter}');
        });
      verifyNumberOfChecks(2);
      saveAndExpectClean();
    });

    it('does nothing for an Emergency check with only a minute', () => {
      cy.get('tbody tr:last-child')
        .first()
        .within(() => {
          cy.get('img').first().click();
          cy.get('input').first().clear().type('17');
          cy.get('input').eq(1).clear();
          cy.get('input').first().type('{enter}');
        });
      verifyNumberOfChecks(1);
      saveAndExpectClean();
    });

    it('adds a check in seconds once an Emergency check is complete', () => {
      cy.get('tbody tr:last-child')
        .first()
        .within(() => {
          cy.get('img').first().click();
          cy.get('input').first().clear().type('17');
          cy.get('input').eq(1).clear().type('30');
          cy.get('input').eq(1).type('{enter}');
        });
      verifyNumberOfChecks(2);
      saveAndExpectClean();
    });
  });
  describe('Focus on add check', () => {
    function noRowInputFocused() {
      cy.getBySel('tkr').find('input:focus').should('not.exist');
    }

    beforeEach(() => {
      newTimeKeeper();
    });

    it('does not focus a row when a new enduro opens; Add Check focuses the new row only', () => {
      noRowInputFocused();
      cy.getBySel('tkr').first().find('input').first().focus();
      cy.getBySel('tkr').first().find('input').first().should('have.focus');

      bar('add-check').click();
      cy.getBySel('tkr').should('have.length', 2);
      cy.getBySel('tkr').last().find('input').first().should('have.focus');
      cy.getBySel('tkr').first().find('input').first().should('not.have.focus');
    });

    describe('Flag tap keeps focus', () => {
      const firstRow = () => cy.getBySel('tkr').first();
      const flagButton = () => cy.getBySel('row-flag').first();
      const flagSrc = () => flagButton().find('img').invoke('attr', 'src');
      const rowInputs = () => firstRow().find('input:not([disabled]):not([type=checkbox])');

      it('keeps focus in the minute input when the flag changes the type', () => {
        rowInputs().first().focus();
        flagSrc().then((before: string | undefined) => {
          flagButton().click();
          flagSrc().should('not.eq', before);
        });
        rowInputs().first().should('have.focus');
      });

      it('moves focus from seconds to minute when leaving Emergency', () => {
        flagButton().click(); // a new row is Secret -> Emergency
        rowInputs().should('have.length', 2);
        rowInputs().eq(1).focus();
        flagButton().click(); // -> Known
        rowInputs().should('have.length', 1);
        rowInputs().first().should('have.focus');
      });

      it('cycles Secret -> Emergency -> Known -> Finish -> Start -> Secret', () => {
        const expectFlag = (name: string) => {
          flagSrc().should('include', name.toLowerCase());
          flagButton().should('have.attr', 'aria-label', `Check 1 type: ${name}`);
        };
        expectFlag('Secret');
        for (const name of ['Emergency', 'Known', 'Finish', 'Start', 'Secret']) {
          flagButton().click();
          expectFlag(name);
        }
      });

      it('does not focus anything when nothing was focused', () => {
        flagButton().click();
        noRowInputFocused();
      });
    });

    it('keeps the column headers pinned while the rows scroll', () => {
      for (let i = 0; i < 20; i++) {
        bar('add-check').click();
      }
      cy.get('thead').closest('div.overflow-y-auto').as('scroller').scrollTo('bottom');
      cy.get('@scroller').then(($box) => {
        const box = $box[0]!.getBoundingClientRect();
        cy.get('thead').should(($head) => {
          const head = $head[0]!.getBoundingClientRect();
          expect(Math.abs(head.top - box.top)).to.be.lessThan(2);
        });
      });
      cy.get('thead').should('be.visible');
    });

    it('does not focus any row when reopening a saved race', () => {
      addSecret(17);
      saveAndExpectClean();
      cy.go('back');
      rows().first().find('[data-cy="race-edit"]').click();
      cy.getBySel('tkr').should('have.length', 2);
      noRowInputFocused();
    });
  });
});
