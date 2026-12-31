/// <reference types="cypress" />

import { newTimeKeeper, setEmergency } from './timekeeper_util';

describe('Time Keeper seconds', () => {
  const secondsInput = () => cy.get('tbody tr:last-child input').eq(1);

  it('takes 0 to 59 and marks anything else as an error', () => {
    newTimeKeeper(10);
    setEmergency(10, 30);
    secondsInput().should('not.have.class', 'error');

    // Valid and invalid take turns, so that each step has to change the field's state
    const steps: [text: string, valid: boolean][] = [
      ['60', false],
      ['0', true],
      ['-1', false],
      ['59', true],
      ['5x', false],
      ['05', true],
      ['.5', false],
      ['30', true],
    ];
    for (const [text, valid] of steps) {
      secondsInput().type(`{selectAll}${text}`);
      secondsInput().should('have.value', text);
      secondsInput().should(valid ? 'not.have.class' : 'have.class', 'error');
    }

    secondsInput().clear();
    secondsInput().should('have.class', 'error');
  });
});
