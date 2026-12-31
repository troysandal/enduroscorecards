/// <reference types="cypress" />

import {
  TK,
  SP,
  seedRace,
  visitHome,
  rows,
  rowNames,
  addRace,
  openRace,
  bar,
  expectClean,
  expectDirty,
  saveAndExpectClean,
  answerConfirm,
  expectNoConfirm,
  leaveEditPageAfterEach,
  nameInput,
  rename,
} from './app_util';

// The plugin's web fallback is a real dialog with a native date input, so tests drive it directly.
const pickerDialog = () => cy.get('[role=dialog] input[type=date]');
const pickDate = (date: string) => {
  cy.getBySel('race-date-button').click();
  pickerDialog().should('be.visible').invoke('val', date).trigger('input').trigger('change');
  cy.contains('[role=dialog] button', 'OK').click();
  cy.get('[role=dialog]').should('not.exist');
};
const localToday = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

// Each race kind gets the same suite, plus a few kind specific edits.
const kinds = [
  {
    label: 'Time Keeper',
    race: TK,
    id: 'tk1',
    name: 'Time Keeper Race',
    type: 'time_keeper' as const,
  },
  { label: 'Sprint', race: SP, id: 'sp1', name: 'Sprint Race', type: 'sprint' as const },
];

describe('Edit Page', () => {
  leaveEditPageAfterEach();

  kinds.forEach(({ label, race, id, name, type }) => {
    const hash = `#/edit/${id}`;

    describe(`${label}: scan button`, () => {
      // With VITE_ENABLE_CARD_SCANNER off, scanning is a native-only camera photo (canScan checks
      // Capacitor.isNativePlatform), so the browser and PWA must not offer a button that can't work.
      // With it on, canScan asks the plugin instead, so this assertion doesn't apply.
      it('is not offered in the browser', function () {
        if (Cypress.expose('ENABLE_CARD_SCANNER')) {
          this.skip();
        }
        openRace([race]);
        // Reset renders right beside Scan; once it is there, canScan() (resolved in onMount) has had its turn.
        bar('reset-card').should('be.visible');
        cy.wait(100);
        cy.getBySel('scan-button').should('not.exist');
      });
    });

    describe(`${label}: dirty indicator`, () => {
      it('is clean when a seeded race is opened', () => {
        openRace([race]);
        expectClean();
      });

      it('is clean when a new race is created', () => {
        visitHome();
        addRace(type);
        expectClean();
      });

      it('goes dirty on rename, and clean again when the name is restored', () => {
        openRace([race]);
        rename('Something Else');
        expectDirty();
        rename(name);
        expectClean();
      });
    });

    describe(`${label}: race date`, () => {
      // The plugin's web dialog calls input.showPicker(), which needs a real user gesture;
      // Cypress's synthetic click doesn't count. The dialog itself works, so ignore only that error.
      beforeEach(() => {
        cy.on('uncaught:exception', (err) => !err.message.includes('showPicker'));
      });

      it('defaults a new race to today', () => {
        visitHome();
        addRace(type);
        cy.getBySel('race-date-button').should('have.text', localToday());
      });

      it('lines up with the Name input, dated or not', () => {
        const edges = () =>
          cy.getBySel('race-name-input').then(($n) =>
            cy.getBySel('race-date-button').then(($d) => {
              const n = $n[0]!.getBoundingClientRect();
              const d = $d[0]!.getBoundingClientRect();
              expect(Math.abs(n.top - d.top), 'top').to.be.lessThan(0.5);
              expect(Math.abs(n.bottom - d.bottom), 'bottom').to.be.lessThan(0.5);
            }),
          );
        openRace([race]);
        edges();
        pickDate('2026-05-02');
        edges();
      });

      it('shows "Set date" for a race with no date', () => {
        openRace([race]);
        cy.getBySel('race-date-button').should('contain.text', 'Set date');
      });

      it('goes dirty when picked, saves, and persists across reload', () => {
        openRace([race]);
        pickDate('2026-05-02');
        cy.getBySel('race-date-button').should('have.text', '2026-05-02');
        saveAndExpectClean();
        cy.reload();
        cy.getBySel('race-date-button').should('have.text', '2026-05-02');
        expectClean();
      });

      it('keeps the date and stays clean when the picker is cancelled', () => {
        openRace([seedRace(id, name, type, '2026-03-01T10:00:00Z', '2026-05-02')]);
        cy.getBySel('race-date-button').click();
        cy.contains('[role=dialog] button', 'Cancel').click();
        cy.getBySel('race-date-button').should('have.text', '2026-05-02');
        expectClean();
      });
    });

    describe(`${label}: Save button`, () => {
      it('saves, goes clean, and persists across reload', () => {
        openRace([race]);
        rename('Saved Name');
        saveAndExpectClean();

        cy.reload();
        cy.location('hash').should('eq', hash);
        nameInput().should('have.value', 'Saved Name');
        expectClean();
      });

      it('goes dirty again when edited after a save', () => {
        openRace([race]);
        rename('First');
        saveAndExpectClean();
        rename('Second');
        expectDirty();
        saveAndExpectClean();
      });

      it('is harmless when clicked while clean', () => {
        openRace([race]);
        cy.getBySel('save-button').click();
        expectClean();
        cy.reload();
        nameInput().should('have.value', name);
        expectClean();
      });

      it('lets you leave with Back without a confirm after saving', () => {
        openRace([race]);
        rename('Saved Name');
        saveAndExpectClean();
        cy.getBySel('back-button').click();
        cy.location('hash').should('eq', '#/');
        expectNoConfirm();
        rowNames().eq(0).should('contain.text', 'Saved Name');
      });
    });
  });

  describe('Time Keeper: what makes it dirty', () => {
    beforeEach(() => openRace([TK]));

    it('rider minute', () => {
      cy.getBySel('rider-minute').first().clear().type('17');
      expectDirty();
    });

    it('format', () => {
      cy.getBySel('format-select').select('BrandX');
      expectDirty();
      cy.getBySel('format-select').select('AMA');
      expectClean();
    });

    it('adding a check', () => {
      bar('add-check').click();
      expectDirty();
    });
  });

  describe('Sprint: what makes it dirty', () => {
    beforeEach(() => openRace([SP]));

    it('adding a test', () => {
      bar('add-test').click();
      expectDirty();
    });

    it('entering a time', () => {
      bar('add-test').click();
      saveAndExpectClean();
      cy.get('tbody tr:last-child input.enterTime').eq(0).clear().type('09');
      expectDirty();
    });
  });

  describe('multiple races', () => {
    it('does not carry dirty state from a discarded race into the next one', () => {
      openRace([TK, SP], 0);
      rename('Unsaved');
      expectDirty();
      cy.getBySel('back-button').click();
      answerConfirm(true);
      cy.location('hash').should('eq', '#/');

      rows().eq(1).find('[data-cy="race-edit"]').click();
      cy.location('hash').should('eq', '#/edit/sp1');
      nameInput().should('have.value', 'Sprint Race');
      expectClean();

      // and leaving the clean race must not prompt
      cy.getBySel('back-button').click();
      cy.location('hash').should('eq', '#/');
      expectNoConfirm();
    });
  });
});
