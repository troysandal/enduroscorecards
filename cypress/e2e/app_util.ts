/// <reference types="cypress" />

export const DB_KEY = 'enduro_time_card';
const SCHEMA_VERSION = 9;

export interface SeedRace {
  id: string;
  name: string;
  raceType: 'time_keeper' | 'sprint';
  createdAt: string; // ISO date
  raceDate: string | null; // 'YYYY-MM-DD'
}

export function seedRace(
  id: string,
  name: string,
  raceType: SeedRace['raceType'],
  createdAt: string,
  raceDate: string | null = null,
): SeedRace & { timeCard: object } {
  const timeCard =
    raceType === 'time_keeper'
      ? { riderMinute: '1', format: 'AMA', checkpoints: [] }
      : { riderMinute: '', tests: [] };
  return { id, name, raceType, createdAt, raceDate, timeCard };
}

/**
 * Visit the app with a seeded database, empty by default. Seeding happens in
 * onBeforeLoad so it is in place before the app reads localStorage.
 * The help counts as shown, so it doesn't open over the first card a test adds.
 */
export function visitHome(
  races: object[] = [],
  hash: string = '#',
  hasTipped = false,
  helpShown = { time_keeper: true, sprint: true },
) {
  // Leave the app first. If the previous test ended on an Edit hash, visiting
  // a URL that differs only by hash is not a page load: it fires popstate in
  // the old page (hitting the unsaved-changes confirm) and cy.visit never
  // gets its load event.
  cy.visit('about:blank');
  cy.visit(`/${hash}`, {
    onBeforeLoad(win) {
      // Always written, even when empty: with no database the app adds the example races
      win.localStorage.setItem(
        DB_KEY,
        JSON.stringify({ schemaVersion: SCHEMA_VERSION, data: { races, hasTipped, helpShown } }),
      );
    },
  });
}

/** Open a header menu and wait until it is at its full size, so it can be measured. */
export function openHeaderMenu(menu: 'home-menu' | 'edit-menu') {
  cy.getBySel(`${menu}-button`).click();
  return cy
    .getBySel(menu)
    .should('be.visible')
    .and(($menu) => expect($menu[0]!.getAnimations(), 'running animations').to.have.length(0));
}

/** Whether `el` is in an animation that takes time (Svelte also starts empty ones). */
const isAnimating = (el: Element) =>
  el.getAnimations().some((a) => Number(a.effect!.getTiming().duration) > 0);

/**
 * Run `act`, then check that the header menu's panel faded in ('introstart') or out ('outrostart').
 * The fade is too short to look at from a Cypress command, so it is noted when Svelte says it
 * starts: the animation exists one microtask later. On the way out the panel must take no taps.
 */
export function expectMenuFades(
  menu: 'home-menu' | 'edit-menu',
  event: 'introstart' | 'outrostart',
  act: () => void,
) {
  const fades: { animating: boolean; inert: boolean }[] = [];
  cy.document().then((doc) => {
    // Capture: Svelte's transition events don't bubble.
    doc.addEventListener(
      event,
      ({ target }) => {
        const panel = target as HTMLElement;
        if (panel.dataset.cy !== menu) {
          return;
        }
        queueMicrotask(() => fades.push({ animating: isAnimating(panel), inert: panel.inert }));
      },
      { capture: true, once: true },
    );
  });
  act();
  cy.wrap(fades).should('deep.equal', [{ animating: true, inert: event === 'outrostart' }]);
  if (event === 'outrostart') {
    cy.getBySel(menu).should('not.exist');
  }
}

/**
 * Let Svelte finish what a click started. It works in microtasks, so no time passes: an animation
 * that was started is still there afterwards.
 */
export async function flushMicrotasks() {
  for (let i = 0; i < 10; i++) {
    await Promise.resolve();
  }
}

/** Make the page believe the OS asks for reduced motion: Chrome's emulation doesn't reach the app frame. */
export function stubReducedMotion(win: Window & typeof globalThis) {
  const realMatch = win.matchMedia.bind(win);
  win.matchMedia = ((query: string) =>
    /prefers-reduced-motion:\s*reduce/.test(query)
      ? ({ ...realMatch(query), matches: true } as MediaQueryList)
      : realMatch(query)) as typeof win.matchMedia;
}

export function rows() {
  return cy.getBySel('race-item');
}

export function rowNames() {
  return cy.getBySel('race-name');
}

/** Open a row's long-press menu (via the context-menu gesture, which is deterministic). */
export function openRaceActions(row: Cypress.Chainable<JQuery<HTMLElement>>) {
  row.find('[data-cy="race-edit"]').trigger('contextmenu');
  cy.getBySel('race-actions').should('be.visible');
}

/** Delete a row through its long-press menu. */
export function deleteRow(row: Cypress.Chainable<JQuery<HTMLElement>>) {
  openRaceActions(row);
  cy.getBySel('race-delete').click();
  cy.getBySel('race-actions').should('not.exist');
}

export function addRace(type: 'time_keeper' | 'sprint') {
  cy.getBySel('add-enduro').click();
  cy.getBySel(type === 'sprint' ? 'add-sprint' : 'add-time-keeper').click();
}

export const UNSAVED_MSG = 'You have unsaved changes. Are you sure you want to discard them?';

/**
 * The web confirm dialog (components/ConfirmHost.svelte; native builds use the system dialog,
 * which tests can't see). It is a real sheet, so tests read it and press its buttons.
 */
export function expectConfirm(message: string) {
  cy.getBySel('confirm-sheet').should('be.visible');
  cy.getBySel('confirm-message').should('have.text', message);
}

/** Press OK (accept) or Cancel (decline) and wait for the dialog to go away. */
export function answerConfirm(accept: boolean) {
  cy.getBySel(accept ? 'confirm-ok' : 'confirm-cancel').click();
  cy.getBySel('confirm-sheet').should('not.exist');
}

/** No confirm dialog is showing. */
export function expectNoConfirm() {
  cy.getBySel('confirm-sheet').should('not.exist');
}

// One race of each kind, for the specs of the Edit page.
export const TK = seedRace('tk1', 'Time Keeper Race', 'time_keeper', '2026-03-01T10:00:00Z');
export const SP = seedRace('sp1', 'Sprint Race', 'sprint', '2026-02-01T10:00:00Z');

export const nameInput = () => cy.getBySel('race-name-input');
export const rename = (name: string) => nameInput().clear().type(name);

/**
 * For specs that open the Edit page: call it inside `describe`.
 * Cypress hangs starting the next test if one ends on a dirty Edit page
 * whose back navigation was declined (popstate re-pushed the Edit entry).
 * Always leave the Edit page, discarding anything unsaved, when a test ends.
 */
export function leaveEditPageAfterEach() {
  afterEach(() => {
    cy.location('hash').then((hash) => {
      if (!hash.startsWith('#/edit/')) {
        return;
      }
      cy.get('body').then(($body) => {
        // A dirty page asks before it lets go.
        const dirty = $body.find('[data-cy=save-button].bg-destructive').length > 0;
        cy.go('back');
        if (dirty) {
          answerConfirm(true);
        }
        cy.location('hash').should('eq', '#/');
      });
    });
  });
}

/** Visit Home with the given seeded races, then open the race at `index`. */
export function openRace(races: object[], index: number = 0) {
  visitHome(races);
  rows().eq(index).find('[data-cy="race-edit"]').click();
}

/** Save button reads "Saved" (green): no unsaved changes. */
export function expectClean() {
  cy.getBySel('save-button').should('contain.text', 'Saved').and('have.class', 'bg-green-600');
}

/** Save button reads "Save" (primary): there are unsaved changes. */
export function expectDirty() {
  cy.getBySel('save-button')
    .should('not.contain.text', 'Saved')
    .and('contain.text', 'Save')
    .and('have.class', 'bg-destructive');
}

/** The race has been modified: it must be dirty, then Save makes it clean. */
export function saveAndExpectClean() {
  expectDirty();
  cy.getBySel('save-button').click();
  expectClean();
}

// The race screen's button bar (Add, Delete, Reset, Photo) is the number keypad's top row, and desktop
// Chrome never shows the keypad (pointer: fine). Turn the keypad on, then use the bar.
export function enablePad() {
  cy.window().then((win) =>
    (win as unknown as { __setNumberPadEnabled(on: boolean): void }).__setNumberPadEnabled(true),
  );
}

/** Make sure the keypad (and so the bar) is up, focusing the first row field if nothing has focus. */
export function showBar() {
  enablePad();
  cy.get('body').then(($body) => {
    if ($body.find('[data-cy=number-pad]').length) {
      return;
    }
    cy.wrap($body.find('tbody input[data-numpad]').first()).focus();
  });
  cy.getBySel('number-pad').should('be.visible');
}

/** A bar button, with the keypad up. */
export function bar(sel: string) {
  showBar();
  return cy.getBySel(sel);
}

/** The selected row is the one holding the focused field: focus is inside it and it is highlighted. */
export function expectRowHighlighted(row: Cypress.Chainable<JQuery<HTMLElement>>) {
  // Native matches(): the jQuery inside Cypress does not know :focus-within.
  row.should(($tr) => {
    expect($tr[0]!.matches(':focus-within'), 'focus is inside the row').to.eq(true);
    expect($tr.css('background-color'), 'row highlight').not.to.eq('rgba(0, 0, 0, 0)');
  });
}

/** A row with no focus inside it has no highlight. */
export function expectRowNotHighlighted(row: Cypress.Chainable<JQuery<HTMLElement>>) {
  row.should(($tr) => {
    expect($tr[0]!.matches(':focus-within'), 'no focus inside the row').to.eq(false);
    expect($tr.css('background-color'), 'no row highlight').to.eq('rgba(0, 0, 0, 0)');
  });
}
