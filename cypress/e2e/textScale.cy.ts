/// <reference types="cypress" />

// The time-keeper table must fit a 375pt-wide phone at every supported text
// scale (see src/lib/textScale.ts and DESIGN.md "Text scaling"). The OS text
// size can't be changed from Cypress, so we set the root font size directly,
// which is exactly what textScale.ts does on iOS.

import { openHeaderMenu, seedRace, visitHome } from './app_util';
import { MIN_TEXT_SCALE, MAX_TEXT_SCALE } from '../../src/lib/textScale';

const MIN_SCALE = MIN_TEXT_SCALE;
const MAX_SCALE = MAX_TEXT_SCALE;

const race = seedRace('tk1', 'Text Scale Sample', 'time_keeper', '2026-03-01T10:00:00Z');
race.timeCard = {
  riderMinute: '1',
  format: 'AMA',
  checkpoints: [
    { type: 'start', minute: 1, seconds: 0, drop: false },
    { type: 'secret', minute: 12, seconds: 45, drop: false },
    { type: 'known', minute: 123, seconds: 59, drop: false },
    { type: 'emergency', minute: -12, seconds: 30, drop: true },
  ],
};

const sprint = seedRace('sp1', 'Sprint Scale Sample', 'sprint', '2026-03-02T10:00:00Z');
sprint.timeCard = {
  tests: [
    { enter: { hour: 9, minute: 0, second: 0 }, exit: { hour: 9, minute: 30, second: 31 } },
    { enter: { hour: 10, minute: 45, second: 59 }, exit: { hour: 11, minute: 15, second: 8 } },
  ],
};

describe('text scaling (sprint)', () => {
  for (const scale of [MIN_SCALE, 1, MAX_SCALE]) {
    it(`sprint rows stay on one line at 375pt wide at ${scale * 100}% text`, () => {
      cy.viewport(375, 667);
      visitHome([sprint], '#/edit/sp1');
      cy.document().then((doc) => {
        doc.documentElement.style.fontSize = `${16 * scale}px`;
      });
      cy.get('table').should('be.visible');

      // Each row is two lines (In above Out) of three inputs, none wrapped.
      cy.get('tbody tr').each(($row) => {
        const tops = [...$row[0].querySelectorAll('input:not([disabled])')].map((e) =>
          Math.round(e.getBoundingClientRect().top),
        );
        expect(tops.length).to.eq(6);
        expect(new Set(tops).size, `time inputs wrapped (tops=${tops})`).to.eq(2);
        expect(tops.slice(0, 3).every((t) => t === tops[0])).to.eq(true);
        expect(tops[3]).to.be.greaterThan(tops[0]!);
      });

      // The wide # column shrinks as the text grows, so no scroll sideways at any scale.
      cy.get('table')
        .parent()
        .then(($c) => {
          expect($c[0].scrollWidth, 'table scrollWidth').to.be.at.most($c[0].clientWidth);
        });
      // No clipped digits at any scale.
      cy.get('tbody tr input:not([disabled])').each(($input) => {
        expect($input[0].scrollWidth, `input "${$input.val()}" scrollWidth`).to.be.at.most(
          $input[0].clientWidth,
        );
      });
    });
  }
});

describe('text scaling', () => {
  for (const scale of [MIN_SCALE, 1, MAX_SCALE]) {
    it(`time-keeper table fits 375pt wide at ${scale * 100}% text`, () => {
      cy.viewport(375, 667);
      visitHome([race], '#/edit/tk1');
      cy.document().then((doc) => {
        doc.documentElement.style.fontSize = `${16 * scale}px`;
      });
      cy.get('table').should('be.visible');

      // No horizontal scrolling inside the table's scroll container.
      cy.get('table')
        .parent()
        .then(($c) => {
          expect($c[0].scrollWidth, 'table scrollWidth').to.be.at.most($c[0].clientWidth);
        });

      // Header labels stay on one line (no "E-" / "Pts" split at the hyphen).
      cy.get('thead th span:visible').each(($label) => {
        const rects = $label[0]!.getClientRects();
        expect(rects.length, `header "${$label.text()}" line boxes`).to.eq(1);
      });

      // No clipped numbers in the editable cells.
      cy.get('tbody tr input:not([disabled]):not([type=checkbox])').each(($input) => {
        expect($input[0].scrollWidth, `input "${$input.val()}" scrollWidth`).to.be.at.most(
          $input[0].clientWidth,
        );
      });

      // The four score stats stay on one row (no orphaned "# Checks").
      cy.get(
        '[data-cy=score-points], [data-cy=score-epoints], [data-cy=score-disqualified], [data-cy=score-checks]',
      ).then(($stats) => {
        const tops = [...$stats].map((e) => Math.round(e.getBoundingClientRect().top));
        expect(new Set(tops).size, `score footer rows (tops=${tops})`).to.eq(1);
      });

      // Inputs are at least 16px so iOS never auto-zooms on focus.
      cy.get('tbody tr input:not([disabled]):not([type=checkbox])')
        .first()
        .then(($input) => {
          const inputSize = getComputedStyle($input[0]).fontSize;
          expect(parseFloat(inputSize)).to.be.at.least(16);

          // Read-only scores are the same size as the inputs beside them.
          cy.get('[data-cy=row-points], [data-cy=row-epoints]').each(($score) => {
            expect(getComputedStyle($score[0]!).fontSize, 'score font size').to.eq(inputSize);
          });
        });
    });
  }
});

// Twelve checks, so the DQ row has a two-digit number: an early arrival at a known check DQs.
const dqRace = seedRace('tk2', 'DQ Scale Sample', 'time_keeper', '2026-03-03T10:00:00Z');
dqRace.timeCard = {
  riderMinute: '20',
  format: 'AMA',
  checkpoints: [
    ...Array.from({ length: 11 }, (_, i) => ({
      type: 'secret',
      minute: 20 + i,
      seconds: 0,
      drop: false,
    })),
    { type: 'known', minute: 1, seconds: 0, drop: false },
  ],
};

describe('text scaling (DQ row)', () => {
  for (const scale of [MIN_SCALE, 1, MAX_SCALE]) {
    it(`fits the DQ pill at 375pt wide at ${scale * 100}% text`, () => {
      cy.viewport(375, 667);
      visitHome([dqRace], '#/edit/tk2');
      cy.document().then((doc) => {
        doc.documentElement.style.fontSize = `${16 * scale}px`;
      });

      cy.get('table')
        .parent()
        .should(($c) => {
          expect($c[0]!.scrollWidth, 'table scrollWidth').to.be.at.most($c[0]!.clientWidth);
        });
      cy.getBySel('row-dq').should(($pill) => {
        const pill = $pill[0]!.getBoundingClientRect();
        const cell = $pill[0]!.closest('td')!.getBoundingClientRect();
        expect(pill.left, 'pill left').to.be.at.least(cell.left);
        expect(pill.right, 'pill right').to.be.at.most(cell.right);
      });
      // The pill doesn't make the row taller than the others.
      cy.getBySel('tkr').eq(11).should('have.attr', 'data-dq');
      cy.getBySel('tkr').should(($rows) => {
        const height = (i: number) => $rows[i]!.getBoundingClientRect().height;
        expect(height(11), 'DQ row height').to.be.closeTo(height(10), 0.5);
      });
    });
  }
});

describe('text scaling (home)', () => {
  // The score gives way to the race name once the card is too narrow for both.
  const cases = [
    [375, MIN_SCALE, true],
    [375, 1, true],
    [360, 1, true],
    [320, 1, false],
    [375, 1.15, false],
    [375, MAX_SCALE, false],
  ] as const;
  for (const [width, scale, shown] of cases) {
    it(`${shown ? 'shows' : 'hides'} the score at ${width}pt wide at ${scale * 100}% text`, () => {
      cy.viewport(width, 667);
      visitHome([race, sprint]);
      cy.document().then((doc) => {
        doc.documentElement.style.fontSize = `${16 * scale}px`;
      });
      cy.getBySel('race-score').should(shown ? 'be.visible' : 'not.be.visible');
      cy.getBySel('race-name').each(($name) => {
        if (shown) {
          expect($name[0]!.clientWidth, 'name width').to.be.at.least(8 * 16 * scale);
        }
      });
      cy.get('main').then(($main) => {
        expect($main[0]!.scrollWidth, 'main scrollWidth').to.be.at.most($main[0]!.clientWidth);
      });
    });
  }
});

describe('text scaling (header menus)', () => {
  /** How many lines a row's label takes. Its text node has template whitespace around it, which is left out. */
  const labelLines = (row: Element) => {
    const node = [...row.childNodes].find(
      (n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim(),
    )!;
    const text = node.textContent!;
    const range = row.ownerDocument.createRange();
    range.setStart(node, text.length - text.trimStart().length);
    range.setEnd(node, text.trimEnd().length);
    return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
  };

  const cases = [
    ['home-menu', '#', 2],
    ['edit-menu', '#/edit/tk1', 7], // Photo too: the tallest this menu gets
  ] as const;
  for (const [menu, hash, count] of cases) {
    for (const scale of [MIN_SCALE, 1, MAX_SCALE]) {
      it(`${menu} fits 375pt wide without wrapping or scrolling at ${scale * 100}% text`, () => {
        cy.viewport(375, 667);
        visitHome([{ ...race, imagePath: 'x/scoreCard-1.jpeg' }], hash);
        cy.document().then((doc) => {
          doc.documentElement.style.fontSize = `${16 * scale}px`;
        });
        openHeaderMenu(menu).should(($menu) => {
          const panel = $menu[0]!;
          const box = panel.getBoundingClientRect();
          expect(box.left, 'menu left').to.be.at.least(0);
          expect(box.right, 'menu right').to.be.at.most(375);
          expect(box.bottom, 'menu bottom').to.be.at.most(667);
          expect(panel.scrollWidth, 'menu scrollWidth').to.be.at.most(panel.clientWidth);
          expect(panel.scrollHeight, 'menu scrollHeight').to.be.at.most(panel.clientHeight);
          const rows = [...panel.querySelectorAll('[role=menuitem]')];
          expect(rows).to.have.length(count);
          for (const row of rows) {
            expect(labelLines(row), `lines in "${row.textContent!.trim()}"`).to.eq(1);
            expect(row.scrollWidth, 'row scrollWidth').to.be.at.most(row.clientWidth);
          }
        });
      });
    }
  }
});

describe('text scaling (About)', () => {
  for (const scale of [MIN_SCALE, 1, MAX_SCALE]) {
    it(`fits a 375x667 phone, and scrolls to the privacy policy, at ${scale * 100}% text`, () => {
      cy.viewport(375, 667);
      visitHome([]);
      cy.document().then((doc) => {
        doc.documentElement.style.fontSize = `${16 * scale}px`;
      });
      openHeaderMenu('home-menu');
      cy.getBySel('menu-about').click();
      cy.getBySel('about-privacy').scrollIntoView();
      cy.getBySel('about-privacy').should(($link) => {
        const link = $link[0]!;
        const box = link.getBoundingClientRect();
        // The box the row scrolls in, so a row clipped at its edge fails.
        const scroller = link.closest('.overflow-y-auto')!;
        const view = scroller.getBoundingClientRect();
        const done = link.ownerDocument
          .querySelector('[data-cy=about-done]')!
          .getBoundingClientRect();
        expect(box.left, 'link left').to.be.at.least(0);
        expect(box.right, 'link right').to.be.at.most(375);
        expect(link.scrollWidth, 'link scrollWidth').to.be.at.most(link.clientWidth);
        // 0.5px of slack for sub-pixel layout.
        expect(box.top, 'link top').to.be.at.least(view.top - 0.5);
        expect(box.bottom, 'link bottom').to.be.at.most(view.bottom + 0.5);
        expect(view.bottom, 'list bottom, above Done').to.be.at.most(done.top);
        expect(done.bottom, 'Done bottom').to.be.at.most(667);
        expect(scroller.scrollWidth, 'sheet scrollWidth').to.be.at.most(scroller.clientWidth);
      });
    });
  }
});
