/// <reference types="cypress" />

// Share and Preview from the Edit header's ≡ menu. The image is drawn on a canvas, so these check
// its size and that it gets shared; look at cypress/screenshots for what it holds.
import { openRace, seedRace } from './app_util';

const check = (type: string, minute: number, seconds = 0, drop = false) => ({
  type,
  minute,
  seconds,
  drop,
});

const timeKeeper = (checkpoints: object[], name = 'Mill Creek Enduro') => ({
  ...seedRace('tk', name, 'time_keeper', '2026-11-06T17:00:00.000Z', '2026-12-14'),
  timeCard: { riderMinute: '42B', format: 'AMA', checkpoints },
});

const CHECKS = [
  check('start', 42),
  check('known', 54),
  check('secret', 69),
  check('emergency', 83, 38),
  check('secret', 97, 0, true),
  check('secret', 140),
  check('finish', 152),
];

const SPRINT = {
  ...seedRace('sp', 'Sand Sprint', 'sprint', '2026-11-06T17:00:00.000Z', '2026-12-14'),
  timeCard: {
    tests: [
      { enter: { hour: 9, minute: 1, second: 0 }, exit: { hour: 9, minute: 9, second: 41 } },
      { enter: { hour: 10, minute: 30, second: 5 }, exit: { hour: 10, minute: 39, second: 0 } },
    ],
  },
};

const choose = (item: 'menu-share' | 'menu-preview') => {
  cy.getBySel('edit-menu-button').click();
  cy.getBySel(item).click();
};

const imageSize = () =>
  cy
    .getBySel('preview-image')
    .should(($img) => expect(($img[0] as HTMLImageElement).naturalWidth).to.be.greaterThan(0))
    .then(($img) => {
      const { naturalWidth, naturalHeight } = $img[0] as HTMLImageElement;
      return { width: naturalWidth, height: naturalHeight };
    });

/** Save the preview's PNG to cypress/screenshots, to look at. */
const keepImage = (name: string) =>
  cy
    .getBySel('preview-image')
    .then(($img) => fetch(($img[0] as HTMLImageElement).src).then((response) => response.blob()))
    .then((blob) => Cypress.Blob.blobToBase64String(blob))
    .then((data) => cy.writeFile(`cypress/screenshots/share/${name}.png`, data, 'base64'));

const preview = (race: object) => {
  openRace([race]);
  choose('menu-preview');
};

describe('Share the score card', () => {
  it('previews every row at 3x, however many there are', () => {
    preview(timeKeeper(CHECKS.slice(0, 1)));
    imageSize().then((one) => {
      expect(one.width).to.eq(1125);
      preview(timeKeeper(CHECKS));
      keepImage('time-keeper');
      imageSize().then((all) => {
        expect(all.width).to.eq(1125);
        // Six more rows of 44px, drawn at 3x.
        expect(all.height - one.height).to.eq(6 * 44 * 3);
      });
    });
  });

  it('draws the same image at a larger text size', () => {
    preview(timeKeeper(CHECKS));
    imageSize().then((normal) => {
      cy.getBySel('close-preview').click();
      cy.document().then((doc) => (doc.documentElement.style.fontSize = '20.8px'));
      choose('menu-preview');
      imageSize().should('deep.equal', normal);
    });
  });

  it('previews a sprint, and a long name', () => {
    preview(SPRINT);
    imageSize().its('width').should('eq', 1125);
    keepImage('sprint');
    preview(
      timeKeeper(CHECKS, 'The Extraordinarily Long Annual Memorial Sandy Lane Enduro Weekend'),
    );
    imageSize().its('width').should('eq', 1125);
    keepImage('long-name');
  });

  it('closes on Escape and leaves the card clean', () => {
    preview(timeKeeper(CHECKS));
    cy.getBySel('share-preview').should('exist');
    cy.get('body').type('{esc}');
    cy.getBySel('share-preview').should('not.exist');
    cy.getBySel('save-button').should('contain.text', 'Saved');
  });

  it('hands the browser a PNG named after the race, from the menu and the preview', () => {
    openRace([timeKeeper(CHECKS)]);
    cy.window().then((win) => {
      const nav = win.navigator as any;
      Object.defineProperty(nav, 'canShare', { configurable: true, value: () => true });
      Object.defineProperty(nav, 'share', {
        configurable: true,
        value: cy.stub().as('share').resolves(),
      });
    });
    choose('menu-share');
    cy.get('@share').should('have.been.calledOnce');
    cy.get('@share')
      .its('firstCall.args.0')
      .then(({ title, files }) => {
        expect(title).to.eq('Mill Creek Enduro');
        expect(files).to.have.length(1);
        expect(files[0].name).to.eq('Mill-Creek-Enduro-2026-12-14.png');
        expect(files[0].type).to.eq('image/png');
      });
    choose('menu-preview');
    cy.getBySel('preview-share').click();
    cy.get('@share').should('have.been.calledTwice');
  });
});
