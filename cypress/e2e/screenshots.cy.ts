/// <reference types="cypress" />

// Visual-verification captures for the mobile UI.
// Opt-in so normal `cypress run` stays fast:
//   npm run test:screenshots
// Output: cypress/screenshots/screenshots.cy.ts/<name>.png (git-ignored)

import { openHeaderMenu, seedRace, visitHome } from './app_util';
import { MAX_TEXT_SCALE } from '../../src/lib/textScale';

const VIEWPORTS = [
  { name: 'se', width: 375, height: 667 },
  { name: 'iphone', width: 390, height: 844 },
] as const;

const SCHEMES = ['light', 'dark'] as const;

const races = [
  seedRace('tk1', 'Time Keeper Sample', 'time_keeper', '2026-03-01T10:00:00Z'),
  seedRace('sp1', 'Sprint Sample', 'sprint', '2026-02-01T10:00:00Z'),
];

/** Emulate prefers-color-scheme through Chrome DevTools Protocol (Chrome only). */
function emulateColorScheme(scheme: (typeof SCHEMES)[number]) {
  return Cypress.automation('remote:debugger:protocol', {
    command: 'Emulation.setEmulatedMedia',
    params: { features: [{ name: 'prefers-color-scheme', value: scheme }] },
  });
}

const enabled = Boolean(Cypress.expose('SCREENSHOTS'));

(enabled ? describe : describe.skip)('screenshots', () => {
  for (const vp of VIEWPORTS) {
    for (const scheme of SCHEMES) {
      describe(`${vp.name} ${scheme}`, () => {
        beforeEach(() => {
          cy.viewport(vp.width, vp.height);
          emulateColorScheme(scheme);
        });

        it('home (empty)', () => {
          visitHome();
          cy.getBySel('empty-state').should('be.visible');
          // Proves the emulation took effect (the app has no dark styling until step 1).
          cy.window().then((win) => {
            expect(win.matchMedia('(prefers-color-scheme: dark)').matches).to.eq(scheme === 'dark');
          });
          cy.screenshot(`home-empty-${vp.name}-${scheme}`, { capture: 'viewport' });
        });

        it('welcome', () => {
          cy.visit('about:blank');
          cy.visit('/#', { onBeforeLoad: (win) => win.localStorage.clear() });
          cy.getBySel('welcome').should('be.visible');
          cy.screenshot(`welcome-${vp.name}-${scheme}`, { capture: 'viewport' });
        });

        it('welcome at max text scale', () => {
          cy.visit('about:blank');
          cy.visit('/#', { onBeforeLoad: (win) => win.localStorage.clear() });
          cy.getBySel('welcome').should('be.visible');
          cy.document().then((doc) => {
            doc.documentElement.style.fontSize = `${16 * MAX_TEXT_SCALE}px`;
          });
          cy.screenshot(`welcome-maxtext-${vp.name}-${scheme}`, { capture: 'viewport' });
        });

        it('home (with races)', () => {
          visitHome(races);
          cy.getBySel('race-list').should('be.visible');
          cy.screenshot(`home-races-${vp.name}-${scheme}`, { capture: 'viewport' });
        });

        it('edit time keeper with checks at max text scale', () => {
          const withChecks = seedRace(
            'tk2',
            'Checks Sample',
            'time_keeper',
            '2026-03-02T10:00:00Z',
          );
          withChecks.timeCard = {
            riderMinute: '1',
            format: 'AMA',
            checkpoints: [
              { type: 'start', minute: 1, seconds: 0, drop: false },
              { type: 'secret', minute: 12, seconds: 45, drop: false },
              { type: 'known', minute: 123, seconds: 59, drop: false },
              { type: 'emergency', minute: -12, seconds: 30, drop: true },
            ],
          };
          visitHome([withChecks], '#/edit/tk2');
          cy.document().then((doc) => {
            doc.documentElement.style.fontSize = `${16 * MAX_TEXT_SCALE}px`;
          });
          cy.get('table').should('be.visible');
          cy.screenshot(`edit-tk-checks-maxtext-${vp.name}-${scheme}`, { capture: 'viewport' });
        });

        it('edit sprint with tests, default and max text scale', () => {
          const sp = seedRace('sp2', 'Sprint Sample 2', 'sprint', '2026-03-03T10:00:00Z');
          sp.timeCard = {
            tests: [
              {
                enter: { hour: 9, minute: 0, second: 0 },
                exit: { hour: 9, minute: 30, second: 31 },
              },
              {
                enter: { hour: 10, minute: 45, second: 59 },
                exit: { hour: 11, minute: 15, second: 8 },
              },
            ],
          };
          visitHome([sp], '#/edit/sp2');
          cy.get('table').should('be.visible');
          cy.screenshot(`edit-sprint-${vp.name}-${scheme}`, { capture: 'viewport' });
          cy.document().then((doc) => {
            doc.documentElement.style.fontSize = `${16 * MAX_TEXT_SCALE}px`;
          });
          cy.screenshot(`edit-sprint-maxtext-${vp.name}-${scheme}`, { capture: 'viewport' });
        });

        for (const [name, scale] of [
          ['', 1],
          ['-maxtext', MAX_TEXT_SCALE],
        ] as const) {
          for (const race of races) {
            it(`help, ${race.raceType}${name}`, () => {
              visitHome(races, `#/edit/${race.id}`);
              cy.document().then((doc) => {
                doc.documentElement.style.fontSize = `${16 * scale}px`;
              });
              openHeaderMenu('edit-menu');
              cy.getBySel('menu-help').click();
              cy.getBySel('edit-menu').should('not.exist');
              cy.getBySel('help').should('be.visible');
              cy.screenshot(`help-${race.id}${name}-${vp.name}-${scheme}`, { capture: 'viewport' });
              cy.getBySel('help-item').last().scrollIntoView();
              cy.screenshot(`help-${race.id}-end${name}-${vp.name}-${scheme}`, {
                capture: 'viewport',
              });
            });
          }
        }

        for (const [name, scale] of [
          ['', 1],
          ['-maxtext', MAX_TEXT_SCALE],
        ] as const) {
          it(`header menus${name}`, () => {
            const setScale = () =>
              cy.document().then((doc) => {
                doc.documentElement.style.fontSize = `${16 * scale}px`;
              });
            visitHome(races);
            setScale();
            openHeaderMenu('home-menu');
            cy.screenshot(`home-menu${name}-${vp.name}-${scheme}`, { capture: 'viewport' });
            visitHome([{ ...races[0]!, imagePath: 'x/scoreCard-1.jpeg' }], '#/edit/tk1');
            setScale();
            openHeaderMenu('edit-menu');
            cy.screenshot(`edit-menu${name}-${vp.name}-${scheme}`, { capture: 'viewport' });
          });
        }

        it('edit time keeper', () => {
          visitHome(races, '#/edit/tk1');
          cy.screenshot(`edit-tk-${vp.name}-${scheme}`, { capture: 'viewport' });
        });
      });
    }
  }
});
