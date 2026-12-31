import { rowNames, rows } from './app_util';

describe('Example races', () => {
  it('are added on first launch, once', () => {
    cy.visit('about:blank');
    cy.visit('/#', {
      onBeforeLoad(win) {
        win.localStorage.clear();
      },
    });
    cy.getBySel('welcome-continue').click();
    const expectExamples = () => {
      rows().should('have.length', 3);
      for (const name of ['Example Sprint', 'Example AMA', 'Example BrandX']) {
        rowNames().should('contain.text', name);
      }
    };
    expectExamples();
    // The scores on Home confirm the cards were transcribed into scoreable races
    cy.getBySel('race-score').should('have.length', 3);
    for (const [i, score] of ['2:44:27', '40(664)', '42(660)'].entries()) {
      cy.getBySel('race-score').eq(i).should('contain.text', score);
    }

    cy.reload();
    expectExamples();
  });
});
