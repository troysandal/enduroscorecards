/// <reference types="cypress" />

// The in-app number keypad (DESIGN.md "Number keypad"). Cypress runs with a mouse, so the keypad
// is forced on through the app's test hook, as a touch screen held upright would turn it on.

import { answerConfirm, seedRace, visitHome } from './app_util'

const PHONE = { width: 375, height: 667 }

const tk = seedRace('tk1', 'Keypad TK', 'time_keeper', '2026-03-01T10:00:00Z')
tk.timeCard = {
  riderMinute: 1,
  format: 'AMA',
  checkpoints: [
    { type: 'start', minute: 1, seconds: 0, drop: false },
    { type: 'secret', minute: 12, seconds: 45, drop: false },
    { type: 'emergency', minute: 13, seconds: 20, drop: false },
    { type: 'known', minute: 15, seconds: 0, drop: false },
  ],
}

const sprint = seedRace('sp1', 'Keypad Sprint', 'sprint', '2026-03-02T10:00:00Z')
sprint.timeCard = {
  tests: [1, 2].map((i) => ({
    enter: { hour: 9, minute: i, second: 0 },
    exit: { hour: 9, minute: i + 20, second: 31 },
  })),
}

type PadWindow = Window & { __setNumberPadEnabled: (on: boolean) => void }

function open(race: ReturnType<typeof seedRace>, id: string) {
  cy.viewport(PHONE.width, PHONE.height)
  visitHome([race], `#/edit/${id}`)
  cy.get('table').should('be.visible')
  cy.window().then((win) => (win as unknown as PadWindow).__setNumberPadEnabled(true))
  // Start every test with nothing focused, whatever the page focused on open.
  cy.document().then((doc) => (doc.activeElement as HTMLElement | null)?.blur())
  cy.getBySel('number-pad').should('not.exist')
}

/** The editable number fields of row `row`: minute, then seconds on an emergency check. */
function rowInput(row: number, n = 0) {
  return cy.get('tbody tr').eq(row).find('input[data-numpad]').eq(n)
}

function tap(...keys: string[]) {
  keys.forEach((k) => cy.getBySel(`pad-${k}`).click())
}

/** The keypad element, remembered so a test can prove it never went away (unmounted and remounted). */
let pad: HTMLElement | null = null
function rememberPad() {
  cy.getBySel('number-pad').then(($p) => { pad = $p[0] })
}
function expectSamePad() {
  cy.getBySel('number-pad').should(($p) => {
    expect(pad?.isConnected, 'the keypad stayed mounted').to.eq(true)
    expect($p[0] === pad, 'same keypad element').to.eq(true)
  })
}

function expectSelected(el: Cypress.Chainable<JQuery<HTMLElement>>) {
  el.should('have.focus').then(($i) => {
    const i = $i[0] as HTMLInputElement
    expect([i.selectionStart, i.selectionEnd], 'whole value selected').to.deep.equal([0, i.value.length])
  })
}

function selectAll(el: Cypress.Chainable<JQuery<HTMLElement>>) {
  return el.focus().then(($i) => ($i[0] as HTMLInputElement).select())
}

describe('number keypad (time keeper)', () => {
  beforeEach(() => open(tk, 'tk1'))

  it('replaces the OS keyboard on number fields', () => {
    rowInput(1).should('have.attr', 'inputmode', 'none').focus()
    cy.getBySel('number-pad').should('be.visible')
    cy.focused().blur()
    cy.getBySel('number-pad').should('not.exist')
  })

  it('types a negative minute, keeping focus in the field', () => {
    selectAll(rowInput(1))
    tap('minus', '1', '2')
    rowInput(1).should('have.value', '-12').and('have.focus')
    tap('del')
    rowInput(1).should('have.value', '-1')
  })

  it('shows minus on minutes only; without it 0 spans the three digit columns', () => {
    rowInput(1).focus()
    cy.getBySel('pad-minus').should('be.visible')
    cy.getBySel('pad-0').then(($z) => {
      const one = Cypress.$('[data-cy="pad-1"]')[0].getBoundingClientRect().width
      expect($z[0].getBoundingClientRect().width).to.be.closeTo(one * 2 + 6, 1)
    })
    rowInput(2, 1).focus() // emergency seconds
    cy.getBySel('pad-minus').should('not.exist')
    cy.getBySel('pad-0').then(($z) => {
      const one = Cypress.$('[data-cy="pad-1"]')[0].getBoundingClientRect().width
      expect($z[0].getBoundingClientRect().width).to.be.closeTo(one * 3 + 12, 1)
    })
  })

  it('Next and Previous walk the rows and select the whole value', () => {
    rowInput(1).focus()
    tap('next')
    rowInput(2).should('have.focus').then(($i) => {
      const i = $i[0] as HTMLInputElement
      expect([i.selectionStart, i.selectionEnd]).to.deep.equal([0, 2])
    })
    tap('next')
    rowInput(2, 1).should('have.focus') // the emergency seconds
    tap('7') // replaces the selected 20
    rowInput(2, 1).should('have.value', '7')
    tap('prev', 'prev')
    rowInput(1).should('have.focus')
  })

  it('never leaves the rows for Rider Minute', () => {
    rowInput(0).focus()
    cy.getBySel('pad-prev').should('have.attr', 'aria-disabled', 'true')
    tap('prev')
    rowInput(0).should('have.focus')
    cy.getBySel('rider-minute').focus()
    cy.getBySel('pad-prev').should('have.attr', 'aria-disabled', 'true')
    cy.getBySel('pad-next').should('have.attr', 'aria-disabled', 'true')
    cy.getBySel('pad-minus').should('not.exist')
  })

  it('Done closes the keypad and leaves the field', () => {
    selectAll(rowInput(2, 1))
    tap('5', 'done')
    cy.getBySel('number-pad').should('not.exist')
    rowInput(2, 1).should('have.value', '5').and('not.have.focus')
  })

  it('lays the page out above the keypad and keeps the field in view', () => {
    rowInput(3).focus()
    cy.getBySel('summary').should('not.be.visible')
    cy.getBySel('number-pad').then(($pad) => {
      const pad = $pad[0].getBoundingClientRect()
      cy.document().its('documentElement.style').invoke('getPropertyValue', '--app-height')
        .should('eq', `${PHONE.height - Math.round(pad.height)}px`)
      rowInput(3).then(($i) => expect($i[0].getBoundingClientRect().bottom).to.be.at.most(pad.top))
    })
    cy.focused().blur()
    cy.getBySel('summary').should('be.visible')
    cy.document().its('documentElement.style').invoke('getPropertyValue', '--app-height').should('eq', `${PHONE.height}px`)
  })

  it('Next stops at the last field and adds no row (the bar\'s + does that)', () => {
    rowInput(3).focus() // the last row's minute, complete and valid
    cy.getBySel('pad-next').should('have.attr', 'aria-disabled', 'true')
    tap('next')
    cy.get('tbody tr').should('have.length', 4)
    rowInput(3).should('have.focus')
    cy.getBySel('number-pad').should('be.visible')
  })

  it('goes away when the page goes, even though the field never blurs', () => {
    rowInput(1).focus()
    cy.getBySel('number-pad').should('be.visible')
    // Browser or Android Back: focus stays in the field as the page unmounts.
    cy.window().then((win) => win.history.back())
    cy.getBySel('race-list').should('be.visible')
    cy.getBySel('number-pad').should('not.exist')
    cy.document().its('documentElement.style').invoke('getPropertyValue', '--app-height').should('eq', `${PHONE.height}px`)
  })

  it('keys are at least 44pt and do not grow or shrink with the text size, like the system keyboard', () => {
    rowInput(1).focus()
    const heights: number[] = []
    for (const scale of [0.85, 1, 1.3]) {
      cy.document().then((doc) => (doc.documentElement.style.fontSize = `${16 * scale}px`))
      cy.get('button[data-cy^="pad-"]').each(($k) => {
        const r = $k[0].getBoundingClientRect()
        expect(r.width, `${$k.attr('data-cy')} width`).to.be.at.least(44)
        expect(r.height, `${$k.attr('data-cy')} height`).to.be.at.least(44)
      })
      cy.getBySel('pad-1').then(($k) => heights.push($k[0].getBoundingClientRect().height))
      cy.getBySel('pad-1').find('span').should('have.css', 'font-size', '26px')
    }
    cy.wrap(heights).should('deep.equal', [52, 52, 52])
    cy.document().then((doc) => (doc.documentElement.style.fontSize = ''))
  })
})

describe('number keypad: the race bar is its top row, and exists only with it (time keeper)', () => {
  beforeEach(() => open(tk, 'tk1'))

  it('the bar is the keypad\'s top row: there with the keypad, gone when it closes', () => {
    cy.getBySel('race-bar').should('not.exist')
    cy.getBySel('add-check').should('not.exist')
    rowInput(1).focus()
    cy.getBySel('add-check').should('have.length', 1)
    cy.getBySel('number-pad').find('[data-cy=race-bar]').should('be.visible')
    cy.getBySel('number-pad').then(($pad) => {
      const pad = $pad[0]
      cy.getBySel('race-bar').should(($bar) => {
        const bar = $bar[0].getBoundingClientRect()
        const keys = pad.querySelector('[data-cy=pad-1]')!.getBoundingClientRect()
        expect(bar.top, 'bar is the first row of the keypad').to.be.at.least(pad.getBoundingClientRect().top)
        expect(bar.bottom, 'bar sits above the digits').to.be.at.most(keys.top)
      })
    })
    tap('done')
    cy.getBySel('race-bar').should('not.exist')
    cy.getBySel('number-pad').should('not.exist')
  })

  it('has Add, Delete, Reset and no Photo button when the card has no photo (a browser can\'t scan)', () => {
    rowInput(1).focus()
    cy.getBySel('add-check').should('be.visible')
    cy.getBySel('delete-check').should('be.visible')
    cy.getBySel('race-bar').contains('button', 'Reset').should('be.visible')
    cy.getBySel('view-photo').should('not.exist')
  })

  it('Add from Rider Minute adds a row and moves the keypad to it', () => {
    cy.getBySel('rider-minute').focus()
    rememberPad()
    cy.getBySel('add-check').click()
    cy.get('tbody tr').should('have.length', 5)
    expectSelected(rowInput(4))
    expectSamePad()
  })

  it('the photo viewer opened from the bar stays open, and the keypad comes back when it closes', () => {
    cy.visit('about:blank')
    cy.viewport(PHONE.width, PHONE.height)
    visitHome([{ ...tk, imagePath: 'x/scoreCard-1.jpeg' }], '#/edit/tk1')
    cy.get('table').should('be.visible')
    cy.window().then((win) => (win as unknown as PadWindow).__setNumberPadEnabled(true))
    rowInput(1).focus()
    cy.getBySel('number-pad').find('[data-cy=view-photo]').should('be.visible')
    cy.getBySel('view-photo').click()
    cy.getBySel('photo-viewer').should('be.visible')
    cy.wait(300)
    cy.getBySel('photo-viewer').should('be.visible') // not torn down by the keypad closing
    cy.getBySel('close-photo').click()
    cy.getBySel('photo-viewer').should('not.exist')
    rowInput(1).should('have.focus')
    cy.getBySel('number-pad').should('be.visible')
  })

  it('Add keeps the keypad up and moves to the new row with its value selected', () => {
    rowInput(1).focus()
    rememberPad()
    cy.getBySel('add-check').click()
    cy.get('tbody tr').should('have.length', 5)
    expectSelected(rowInput(4))
    expectSamePad()
    tap('2', '0')
    rowInput(4).should('have.value', '20')
  })

  it('Delete moves the keypad to the row that took its place, or the new last row', () => {
    rowInput(1).focus()
    cy.getBySel('delete-check').click()
    answerConfirm(true)
    cy.get('tbody tr').should('have.length', 3)
    expectSelected(rowInput(1)) // was row 3 (the emergency, minute 13)
    rowInput(1).should('have.value', '13')
    cy.getBySel('number-pad').should('be.visible')

    rowInput(2).focus() // the last row
    cy.getBySel('delete-check').click()
    answerConfirm(true)
    cy.get('tbody tr').should('have.length', 2)
    expectSelected(rowInput(1))
  })

  it('Delete cancelled keeps the field', () => {
    rowInput(2).focus()
    cy.getBySel('delete-check').click()
    answerConfirm(false)
    rowInput(2).should('have.focus')
    cy.getBySel('number-pad').should('be.visible')
  })

  it('Delete is off on the last row, so a card always keeps one and the keypad stays reachable', () => {
    for (let n = 4; n > 1; n--) {
      rowInput(0).focus()
      cy.getBySel('delete-check').should('not.have.attr', 'aria-disabled')
      cy.getBySel('delete-check').click()
      answerConfirm(true)
      cy.get('tbody tr').should('have.length', n - 1)
    }
    cy.getBySel('delete-check').should('have.attr', 'aria-disabled', 'true')
    cy.getBySel('number-pad').should('be.visible')
    cy.get('tbody tr').should('have.length', 1)
  })

  it('tapping the greyed-out Delete does nothing: the keypad stays up and the field keeps focus', () => {
    for (let n = 4; n > 1; n--) {
      rowInput(0).focus()
      cy.getBySel('delete-check').click()
      answerConfirm(true)
      cy.get('tbody tr').should('have.length', n - 1)
    }
    cy.getBySel('delete-check').should('have.attr', 'aria-disabled', 'true')
    rememberPad()
    cy.getBySel('delete-check').click()
    expectSamePad()
    rowInput(0).should('have.focus')
    cy.get('tbody tr').should('have.length', 1)
    // Rider Minute has no row to delete, so Delete is greyed there too and must not close the keypad.
    tap('done') // the details panel is hidden while a row has focus
    cy.getBySel('rider-minute').focus()
    cy.getBySel('delete-check').should('have.attr', 'aria-disabled', 'true')
    cy.getBySel('delete-check').click()
    cy.getBySel('rider-minute').should('have.focus')
    cy.getBySel('number-pad').should('be.visible')
  })

  it('Delete is off while Rider Minute has focus, even with several rows', () => {
    cy.getBySel('rider-minute').focus()
    cy.getBySel('number-pad').should('be.visible')
    cy.getBySel('delete-check').should('have.attr', 'aria-disabled', 'true')
    rowInput(1).focus()
    cy.getBySel('delete-check').should('not.have.attr', 'aria-disabled')
  })

  it('Reset moves the keypad to the fresh row', () => {
    rowInput(2).focus()
    cy.getBySel('race-bar').contains('button', 'Reset').click()
    answerConfirm(true)
    cy.get('tbody tr').should('have.length', 1)
    expectSelected(rowInput(0))
    cy.getBySel('number-pad').should('be.visible')
  })

  it('Reset from Rider Minute keeps the keypad there, cancelled or confirmed', () => {
    cy.getBySel('rider-minute').focus()
    cy.getBySel('race-bar').contains('button', 'Reset').click()
    answerConfirm(false)
    cy.getBySel('rider-minute').should('have.focus')
    cy.getBySel('number-pad').should('be.visible')
    cy.getBySel('race-bar').contains('button', 'Reset').click()
    answerConfirm(true)
    cy.get('tbody tr').should('have.length', 1)
    cy.getBySel('rider-minute').should('have.focus')
    cy.getBySel('number-pad').should('be.visible')
  })

  it('Drop toggles while the field keeps focus and the keypad stays up', () => {
    rowInput(1).focus()
    rememberPad()
    cy.get('tbody tr').eq(1).find('[data-cy=row-drop]').parent('label').click()
    cy.get('tbody tr').eq(1).find('[data-cy=row-drop]').should('be.checked')
    cy.get('tbody tr').eq(1).find('[data-cy=row-points]').should('have.text', '0')
    rowInput(1).should('have.focus')
    expectSamePad()
    cy.get('tbody tr').eq(1).find('[data-cy=row-drop]').parent('label').click()
    cy.get('tbody tr').eq(1).find('[data-cy=row-drop]').should('not.be.checked')
    cy.get('tbody tr').eq(1).find('[data-cy=row-points]').should('have.text', '11')
    rowInput(1).should('have.focus')
    expectSamePad()
  })

  it('Drop with no field focused toggles without taking focus or opening the keypad', () => {
    cy.get('tbody tr').eq(2).find('[data-cy=row-drop]').parent('label').click()
    cy.get('tbody tr').eq(2).find('[data-cy=row-drop]').should('be.checked')
    cy.get('tbody tr').eq(2).find('[data-cy=row-points]').should('have.text', '0')
    cy.getBySel('number-pad').should('not.exist')
    cy.document().its('activeElement.tagName').should('eq', 'BODY')
  })
})

describe('number keypad (sprint)', () => {
  beforeEach(() => open(sprint, 'sp1'))

  it('walks hh mm ss across In and Out, with no minus', () => {
    rowInput(0, 0).focus()
    cy.getBySel('pad-minus').should('not.exist')
    tap('next', 'next', 'next')
    rowInput(0, 3).should('have.focus') // Out hour
    tap('next', 'next', 'next')
    rowInput(1, 0).should('have.focus') // next test's In hour
  })

  it('auto-advance selects the next field, so the next digits replace it', () => {
    rowInput(0, 0).focus()
    tap('next', 'next') // In second
    rowInput(0, 2).should('have.focus')
    tap('4', '5') // fills the field: on to Out hour, selected
    rowInput(0, 3).should('have.focus')
    rowInput(0, 3).should(($i) => {
      const el = $i[0] as HTMLInputElement
      expect(el.selectionStart).to.eq(0)
      expect(el.selectionEnd).to.eq(el.value.length)
    })
    tap('1', '2')
    rowInput(0, 3).should('have.value', '12')
  })

  it('Add keeps the keypad up and moves to the new test', () => {
    rowInput(1, 4).focus()
    rememberPad()
    cy.getBySel('add-test').click()
    cy.get('tbody tr').should('have.length', 3)
    rowInput(2, 0).should('have.focus')
    expectSamePad()
  })

  it('Delete moves the keypad to the next test', () => {
    rowInput(0, 2).focus()
    cy.getBySel('delete-test').click()
    answerConfirm(true)
    cy.get('tbody tr').should('have.length', 1)
    expectSelected(rowInput(0, 0))
    cy.getBySel('number-pad').should('be.visible')
  })

  it('types a time', () => {
    selectAll(rowInput(0, 1))
    tap('4', '5')
    rowInput(0, 1).should('have.value', '45')
  })

  it('Done pads a single digit, as leaving the field always has', () => {
    selectAll(rowInput(1, 2))
    tap('7', 'done')
    cy.getBySel('number-pad').should('not.exist')
    rowInput(1, 2).should('have.value', '07')
  })
})

// The focused field's whole row must be inside the list: below the sticky header, above the list's bottom.
function expectRowInView() {
  cy.focused().then(($i) => {
    const row = $i[0].closest('tr')!
    const list = $i[0].closest('table')!.parentElement as HTMLElement
    const head = $i[0].closest('table')!.querySelector('thead')
    const box = list.getBoundingClientRect()
    const top = head ? head.getBoundingClientRect().bottom : box.top
    const r = row.getBoundingClientRect()
    expect(r.top, 'row top vs header bottom').to.be.at.least(top - 0.5)
    expect(r.bottom, 'row bottom vs list bottom').to.be.at.most(box.bottom + 0.5)
  })
}

describe('number keypad: Next and Previous bring the row into view', () => {
  it('time keeper, 11 rows: every row on the way down and back up', () => {
    const long = seedRace('tk11', 'Keypad TK 11', 'time_keeper', '2026-03-03T10:00:00Z')
    long.timeCard = {
      riderMinute: 1,
      format: 'AMA',
      checkpoints: Array.from({ length: 11 }, (_, i) => ({ type: i === 0 ? 'start' : 'known', minute: i + 1, seconds: 0, drop: false })),
    }
    open(long, 'tk11')
    rowInput(0).focus()
    for (let i = 1; i < 11; i++) {
      tap('next')
      rowInput(i).should('have.focus')
      expectRowInView()
    }
    for (let i = 9; i >= 0; i--) {
      tap('prev')
      rowInput(i).should('have.focus')
      expectRowInView()
    }
  })

  it('sprint, 6 tests: both lines of the test show as Next walks In and Out', () => {
    const long = seedRace('sp6', 'Keypad Sprint 6', 'sprint', '2026-03-04T10:00:00Z')
    long.timeCard = {
      tests: Array.from({ length: 6 }, (_, i) => ({ enter: { hour: 9, minute: i, second: 0 }, exit: { hour: 9, minute: i + 20, second: 31 } })),
    }
    open(long, 'sp6')
    rowInput(0, 0).focus()
    for (let i = 1; i < 36; i++) {
      tap('next')
      rowInput(Math.floor(i / 6), i % 6).should('have.focus')
      expectRowInView()
    }
  })
})

