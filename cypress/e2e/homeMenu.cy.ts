/// <reference types="cypress" />

// The Home header's app-icon menu, the About sheet and the credits sheet.
import {
  expectMenuFades,
  flushMicrotasks,
  openHeaderMenu,
  seedRace,
  stubReducedMotion,
  visitHome,
} from './app_util';

const openMenu = () => openHeaderMenu('home-menu');

const FEEDBACK_TO = /^mailto:scorecard@photagonist\.com\?subject=/;

describe('Home title', () => {
  const setScale = (scale: number) =>
    cy.document().then((doc) => {
      doc.documentElement.style.fontSize = `${16 * scale}px`;
    });

  beforeEach(() => {
    cy.viewport(375, 667);
    visitHome([]);
  });

  it('shows the whole name at the default text size', () => {
    cy.get('header h2')
      .should('contain.text', 'Enduro Score Cards')
      .and(($h) => {
        expect($h[0]!.getBoundingClientRect().height).to.be.lessThan(40);
      });
  });

  it('drops "Enduro" at large text rather than wrapping', () => {
    setScale(1.3);
    cy.get('header h2 span').should('not.be.visible');
    cy.get('header h2').should(($h) => {
      expect($h.text().trim()).to.contain('Score Cards');
      // One line: the line is about 1.5 × 1.3 × 16px tall times its line height.
      expect($h[0]!.getBoundingClientRect().height).to.be.lessThan(1.3 * 40);
    });
  });
});

// Tipping is native only, but what it leaves in the database shows on the web too.
describe('app logo', () => {
  const GOLD = '[fill="#FFC72C"]';

  [false, true].forEach((hasTipped) => {
    it(`is ${hasTipped ? 'a gold $ after' : 'a black S before'} a tip, on Home and in About`, () => {
      visitHome([], '#', hasTipped);
      openMenu();
      cy.getBySel('menu-about').click();
      cy.getBySel('about').should('be.visible');
      cy.getBySel('app-logo')
        .should('have.length', 2)
        .each(($logo) => {
          expect($logo.find('svg')).to.have.length(1);
          expect($logo.find(GOLD)).to.have.length(hasTipped ? 1 : 0);
          expect($logo).to.have.css('border-top-color', 'rgb(0, 0, 0)');
          expect(parseFloat($logo.css('border-top-width'))).to.be.at.least(2);
        });
    });
  });
});

describe('Home menu', () => {
  beforeEach(() => visitHome([]));

  it('lists its items in order', () => {
    openMenu();
    cy.get('[data-cy=home-menu] > *')
      .then(($els) => [...$els].map((el) => el.textContent!.trim()))
      .should('deep.equal', ['About', 'Feedback']); // no Tip Me! on the web
    cy.focused().should('not.exist');
  });

  it('paints above the race list, and its backdrop covers the screen', () => {
    visitHome([seedRace('a', 'Cowbell', 'time_keeper', '2026-11-06T17:00:00.000Z')]);
    openMenu();
    cy.document().then((doc) =>
      cy.getBySel('home-menu').then(($menu) => {
        const r = $menu[0]!.getBoundingClientRect();
        expect($menu[0]!.contains(doc.elementFromPoint(r.left + r.width / 2, r.bottom - 10))).to.eq(
          true,
        );
      }),
    );
    cy.getBySel('home-menu-backdrop').should(($b) => {
      expect($b[0]!.getBoundingClientRect().height).to.be.greaterThan(500);
    });
  });

  it('closes on Escape and on a tap outside', () => {
    openMenu();
    cy.get('body').type('{esc}');
    cy.getBySel('home-menu').should('not.exist');
    openMenu();
    cy.getBySel('home-menu-backdrop').click('bottomLeft');
    cy.getBySel('home-menu').should('not.exist');
  });

  it('fades in and out', () => {
    expectMenuFades('home-menu', 'introstart', openMenu);
    expectMenuFades('home-menu', 'outrostart', () => cy.get('body').type('{esc}'));
  });

  it('opens and closes at once when the OS asks for reduced motion', () => {
    cy.window().then(stubReducedMotion);
    cy.getBySel('home-menu-button').then(async ($button) => {
      const doc = $button[0]!.ownerDocument;
      const menu = () => doc.querySelector('[data-cy=home-menu]');
      $button[0]!.click();
      await flushMicrotasks();
      expect(menu()!.getAnimations()).to.have.length(0);
      doc.querySelector<HTMLElement>('[data-cy=home-menu-backdrop]')!.click();
      await flushMicrotasks();
      expect(menu()).to.eq(null);
    });
  });

  it('links Feedback to a mail with diagnostics and no card', () => {
    openMenu();
    cy.getBySel('menu-feedback')
      .should('have.attr', 'href')
      .and('match', FEEDBACK_TO)
      .then((href) => {
        const body = decodeURIComponent(String(href).split('&body=')[1]!);
        expect(body).to.contain('Platform:');
        expect(body).to.not.contain('schemaVersion');
      });
  });

  it('opens About, then the credits over it, and closes them one at a time', () => {
    openMenu();
    cy.getBySel('menu-about').click();
    cy.getBySel('home-menu').should('not.exist');
    cy.getBySel('about').should('be.visible').and('contain.text', 'Why I love racing Enduros');
    cy.getBySel('about-contact').should('contain.text', 'Send me Feedback');
    cy.getBySel('about-privacy').should('contain.text', 'How your data is handled');
    cy.getBySel('about-website').should('contain.text', 'Learn More');
    cy.getBySel('about-github').should('contain.text', 'Yes, it’s Open Source');
    cy.getBySel('about-tip').should('not.exist'); // iOS and Android only

    cy.getBySel('about-contact')
      .should('have.attr', 'href')
      .and('match', FEEDBACK_TO)
      .then((href) => {
        const body = decodeURIComponent(String(href).split('&body=')[1]!);
        expect(body).to.contain('Platform:');
        expect(body).to.not.contain('schemaVersion');
      });
    cy.getBySel('about-privacy')
      .should('have.attr', 'href', 'https://planettroy.com/enduroscorecards/privacy/')
      .and('have.attr', 'target', '_blank');
    cy.getBySel('about-website').should(
      'have.attr',
      'href',
      'https://planettroy.com/enduroscorecards/',
    );
    cy.getBySel('about-github').should(
      'have.attr',
      'href',
      'https://github.com/troysandal/enduroscorecards',
    );

    cy.getBySel('about-credits').click();
    cy.getBySel('credits').should('be.visible');
    cy.getBySel('credit').should('have.length.at.least', 4);
    cy.getBySel('credits')
      .should('contain.text', 'Google ML Kit')
      .and('contain.text', 'AndroidX')
      .and('contain.text', 'Ionic iOS');
    cy.getBySel('credit').first().find('summary').click();
    cy.getBySel('credit').first().find('pre').should('be.visible').and('contain.text', 'MIT');

    cy.get('body').type('{esc}');
    cy.getBySel('credits').should('not.exist');
    cy.getBySel('about').should('be.visible');
    cy.get('body').type('{esc}');
    cy.getBySel('about').should('not.exist');
  });

  it('closes About with Done', () => {
    openMenu();
    cy.getBySel('menu-about').click();
    cy.getBySel('about-done').click();
    cy.getBySel('about').should('not.exist');
  });
});
