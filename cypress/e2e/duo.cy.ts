/// <reference types="cypress" />

// An open iPhone Duo: 951x669 sideways (status bar in a strip on the right) and 669x951 upright
// (status bar in the top right corner). Insets are the ones measured on the iOS 27.3 simulator.

import { answerConfirm, expectClean, saveAndExpectClean, seedRace, visitHome } from './app_util'

const tk = seedRace('tk1', 'Duo TK', 'time_keeper', '2026-03-01T10:00:00Z')
tk.timeCard = {
  riderMinute: '1',
  format: 'AMA',
  checkpoints: Array.from({ length: 15 }, (_, i) => ({
    type: i === 0 ? 'start' : i % 3 ? 'secret' : 'emergency', minute: i + 1, seconds: 10 + i, drop: false,
  })),
}
const sprint = seedRace('sp1', 'Duo Sprint', 'sprint', '2026-03-02T10:00:00Z')
sprint.timeCard = {
  tests: [1, 2, 3, 4, 5, 6].map((i) => ({ enter: { hour: 9, minute: i, second: 0 }, exit: { hour: 9, minute: i + 20, second: 31 } })),
}

function insets(top: number, right: number, bottom: number) {
  cy.document().then((doc) => {
    doc.documentElement.style.setProperty('--safe-top', `${top}px`)
    doc.documentElement.style.setProperty('--safe-right', `${right}px`)
    doc.documentElement.style.setProperty('--safe-bottom', `${bottom}px`)
  })
}
// What iOS says about a 44pt bar along the top edge (src/lib/topBar.ts).
const topBar = (safeTop: number, top: number, left: number, right: number) =>
  cy.window().then((win) => (win as unknown as { __applyTopBar(r: object): void }).__applyTopBar({ safeTop, top, left, right }))
const keypadOn = () =>
  cy.window().then((win) => (win as unknown as { __setNumberPadEnabled(on: boolean): void }).__setNumberPadEnabled(true))
const rect = (sel: string) => cy.get(sel).then(($e) => $e[0].getBoundingClientRect())

describe('open Duo, sideways', () => {
  beforeEach(() => cy.viewport(951, 669))

  for (const [id, race] of [['tk1', tk], ['sp1', sprint]] as const) {
    it(`Edit ${id}: rows left, everything else right, and typing hides nothing`, () => {
      visitHome([race], `#/edit/${id}`)
      insets(0, 84, 34)
      keypadOn()
      cy.get('tr[data-row] input[data-numpad]').first().focus()
      cy.getBySel('number-pad').should('be.visible')
      cy.getBySel('summary').should('be.visible')
      cy.getBySel('race-details-wrap').should('be.visible')
      cy.window().then((win) => {
        const box = (s: string) => win.document.querySelector(s)!.getBoundingClientRect()
        const list = win.document.querySelector('table')!.parentElement as HTMLElement
        const pad = box('[data-cy=number-pad]')
        expect(list.getBoundingClientRect().right, 'rows end where the keypad starts').to.be.at.most(pad.left + 1)
        expect(box('[data-cy=summary]').bottom, 'score is above the keypad').to.be.at.most(pad.top + 1)
        expect(list.scrollWidth, 'rows fit their pane').to.be.at.most(list.clientWidth)
        expect(list.clientHeight, 'the list keeps its height').to.be.greaterThan(500)
      })
    })
  }

  it('the last row is reachable with the keypad up', () => {
    visitHome([tk], '#/edit/tk1')
    insets(0, 84, 34)
    keypadOn()
    cy.get('tr[data-row] input[data-numpad]').last().focus()
    cy.get('tr[data-row]').last().scrollIntoView()
    rect('tr[data-row="14"]').then((r) => expect(r.bottom).to.be.at.most(669 - 34 + 1))
  })

  it('the score stays above the keypad at the largest text size', () => {
    visitHome([tk], '#/edit/tk1')
    insets(0, 84, 34)
    cy.document().then((doc) => { doc.documentElement.style.fontSize = '20.8px' })
    keypadOn()
    cy.get('tr[data-row] input[data-numpad]').first().focus()
    rect('[data-cy=number-pad]').then((pad) =>
      rect('[data-cy=score-points]').then((r) => expect(r.bottom).to.be.at.most(pad.top)))
  })

  it('stays in two panes when the OS keyboard shortens the page', () => {
    visitHome([tk], '#/edit/tk1')
    insets(0, 84, 34)
    cy.getBySel('race-name-input').focus()
    cy.viewport(951, 330)
    cy.getBySel('race-name-input').should('be.visible')
    cy.window().then((win) => {
      const app = win.document.querySelector('.h-app') as HTMLElement
      expect(getComputedStyle(app).display).to.eq('grid')
      expect(app.scrollHeight, 'the page does not scroll').to.be.at.most(app.clientHeight)
    })
  })

  it('with the status bar on the left, the panes still meet in the middle', () => {
    visitHome([tk], '#/edit/tk1')
    insets(0, 0, 34)
    cy.document().then((doc) => doc.documentElement.style.setProperty('--safe-left', '84px'))
    keypadOn()
    cy.get('tr[data-row] input[data-numpad]').first().focus()
    rect('[data-cy=pad-1]').then((r) => expect(r.left).to.be.within(475, 490))
    cy.get('table').then(($t) => expect($t[0].parentElement!.getBoundingClientRect().right).to.be.closeTo(475.5, 1.5))
  })

  it('Home fills the width', () => {
    visitHome([tk, sprint])
    rect('main').then((r) => expect(r.width).to.be.greaterThan(900))
  })
})

describe('open Duo, sideways: the photo beside the rows', () => {
  const withPhoto = { ...tk, imagePath: 'x/scoreCard-1.jpeg' }
  // The browser can't add photos: lib/scanCard.ts lets the dev server pretend it can.
  const canAddPhoto = () =>
    cy.on('window:before:load', (win) => { (win as unknown as { __canAddPhoto: boolean }).__canAddPhoto = true })
  const photoLoads = () => cy.intercept('GET', '**/scoreCard-1.jpeg*', { fixture: 'scorecard.png' })
  const photoMissing = () => cy.intercept('GET', '**/scoreCard-1.jpeg*', { statusCode: 404 }).as('photo')
  const open = (race: object) => {
    visitHome([race], '#/edit/tk1')
    insets(0, 84, 34)
    cy.getBySel('race-details-wrap').should('be.visible')
  }

  beforeEach(() => cy.viewport(951, 669))

  it('shows the photo and opens the viewer', () => {
    canAddPhoto()
    photoLoads()
    open(withPhoto)
    cy.getBySel('side-photo').should('be.visible').click()
    cy.getBySel('photo-viewer').should('exist')
    cy.getBySel('side-photo-add').should('not.exist')
  })

  for (const [label, race, text] of [
    ['a missing photo', withPhoto, 'Photo not found'],
    ['no photo', tk, ''],
  ] as const) {
    it(`${label}: tapping asks for a new one, and Cancel changes nothing`, function () {
      if (Cypress.expose('ENABLE_CARD_SCANNER')) this.skip() // the scanner has no source sheet
      canAddPhoto()
      photoMissing()
      open(race)
      cy.getBySel('side-photo-add').should('be.visible').and('contain.text', 'Add photo').and('contain.text', text)
      cy.getBySel('side-photo').should('not.exist')
      rect('[data-cy=side-photo-add]').then((r) => {
        expect(r.bottom, 'clear of the home indicator').to.be.at.most(669 - 34)
        expect(r.right, 'clear of the status strip').to.be.at.most(951 - 84)
        expect(r.height).to.be.at.least(44)
      })
      cy.getBySel('side-photo-add').click()
      cy.getBySel('photo-source').should('be.visible')
      cy.getBySel('photo-viewer').should('not.exist')
      cy.getBySel('photo-source-cancel').click()
      cy.getBySel('photo-source').should('not.exist')
      cy.getBySel('photo-viewer').should('not.exist')
      cy.getBySel('side-photo-add').should('be.visible')
      expectClean()
    })
  }

  it('where photos can\'t be added, a missing one opens the viewer and no photo shows nothing', () => {
    photoMissing()
    open(withPhoto)
    cy.getBySel('side-photo-missing').should('contain.text', 'Photo not found').and('not.contain.text', 'Add photo').click()
    cy.getBySel('photo-viewer').should('contain.text', 'Photo not found')
    open(tk)
    cy.wait(100) // canScan() has had its turn
    cy.get('[data-cy^=side-photo]').should('not.exist')
  })

  it('shows the photo where photos can\'t be added, and Save doesn\'t load it again', () => {
    photoLoads()
    open(withPhoto)
    cy.getBySel('side-photo').should('be.visible').find('img').then(($i) => { $i[0].dataset.kept = 'yes' })
    cy.getBySel('race-name-input').type('!').blur()
    saveAndExpectClean()
    cy.getBySel('side-photo').should('be.visible').find('img').should('have.attr', 'data-kept', 'yes')
  })

  it('deleting the photo leaves a place to add one', () => {
    canAddPhoto()
    photoLoads()
    open(withPhoto)
    cy.getBySel('side-photo').should('be.visible').click()
    cy.getBySel('delete-photo').click()
    answerConfirm(true)
    cy.getBySel('side-photo').should('not.exist')
    cy.getBySel('side-photo-add').should('be.visible').and('not.contain.text', 'Photo not found')
  })

  it('hides under either keyboard and comes back without loading again', () => {
    canAddPhoto()
    photoMissing()
    open(withPhoto)
    cy.getBySel('side-photo-add').should('be.visible')
    cy.getBySel('race-name-input').focus()
    cy.viewport(951, 330)
    cy.getBySel('side-photo-add').should('not.be.visible')
    cy.viewport(951, 669)
    cy.getBySel('race-name-input').blur()
    cy.getBySel('side-photo-add').should('be.visible')
    keypadOn()
    cy.get('tr[data-row] input[data-numpad]').first().focus()
    cy.getBySel('number-pad').should('be.visible')
    cy.getBySel('side-photo-add').should('not.be.visible')
    cy.getBySel('pad-done').click()
    cy.getBySel('side-photo-add').should('be.visible')
    cy.get('@photo.all').should('have.length', 1)
  })

  it('fits at the largest text size', () => {
    canAddPhoto()
    photoMissing()
    open(withPhoto)
    cy.document().then((doc) => { doc.documentElement.style.fontSize = '20.8px' })
    cy.getBySel('side-photo-add').should(($b) => {
      expect($b[0].scrollHeight).to.be.at.most($b[0].clientHeight)
      expect($b[0].getBoundingClientRect().bottom).to.be.at.most(669 - 34)
    })
  })

  it('is not there at phone size', () => {
    canAddPhoto()
    cy.viewport(466, 678)
    open(tk)
    cy.wait(100)
    cy.get('[data-cy^=side-photo]').should('not.exist')
  })
})

describe('open Duo, upright', () => {
  beforeEach(() => cy.viewport(669, 951))

  for (const right of [144, 200]) {
    it(`the title bar leaves the ${right}pt iOS asks for beside the status bar`, () => {
      visitHome([tk], '#/edit/tk1')
      insets(82, 0, 34)
      topBar(82, 26, 16, right)
      cy.getBySel('safe-area-top').should('not.be.visible')
      rect('[data-cy=back-button]').then((r) => {
        expect(r.top).to.eq(26)
        expect(r.left).to.eq(16)
      })
      cy.get('header button').last().then(($b) => expect($b[0].getBoundingClientRect().right).to.eq(669 - right))
    })
  }

  it('Home: the title stays centered on one line, also at the largest text size', () => {
    visitHome([tk])
    insets(82, 0, 34)
    topBar(82, 26, 16, 144)
    for (const size of ['16px', '20.8px']) {
      cy.document().then((doc) => { doc.documentElement.style.fontSize = size })
      cy.get('header h2').should(($h) => {
        const r = $h[0].getBoundingClientRect()
        expect((r.left + r.right) / 2).to.be.closeTo(334.5, 1)
        expect(r.height).to.be.at.most(parseFloat(getComputedStyle($h[0]).lineHeight) + 1)
      })
    }
  })

  it('at the smallest text size the content still starts below the status bar', () => {
    for (const [page, content] of [['#/edit/tk1', '[data-cy=race-name-input]'], ['#/', 'main']] as const) {
      visitHome([tk], page)
      insets(82, 0, 34)
      topBar(82, 26, 16, 144)
      cy.document().then((doc) => { doc.documentElement.style.fontSize = '13.6px' })
      rect('header').then((r) => expect(r.bottom).to.be.at.least(82))
      rect(content).then((r) => expect(r.top).to.be.at.least(82))
    }
  })

  it('without a corner to clear, the title bar stays below the safe area', () => {
    visitHome([tk], '#/edit/tk1')
    insets(82, 0, 34)
    topBar(82, 82, 16, 16)
    cy.get('html[data-status-corner]').should('not.exist')
    rect('[data-cy=back-button]').then((r) => expect(r.top).to.be.at.least(82))
  })

  it('fills the width at the smallest text size', () => {
    visitHome([tk])
    cy.document().then((doc) => { doc.documentElement.style.fontSize = '13.6px' })
    rect('main').then((r) => expect(r.width).to.eq(669))
  })

  it('a sheet is a centered dialog', () => {
    visitHome([tk])
    cy.getBySel('add-enduro').click()
    rect('[role=dialog]').then((r) => {
      expect(Math.abs(r.left - (669 - r.right))).to.be.at.most(1)
      expect(r.bottom).to.be.lessThan(900)
    })
  })
})

describe('closed Duo', () => {
  it('keeps the phone layout, clear of the status strip', () => {
    cy.viewport(466, 678)
    visitHome([tk], '#/edit/tk1')
    insets(0, 84, 34)
    cy.get('html[data-status-corner]').should('not.exist')
    cy.get('.h-app').then(($a) => expect(getComputedStyle($a[0]).display).to.eq('flex'))
    cy.get('header button').last().then(($b) => expect($b[0].getBoundingClientRect().right).to.be.at.most(466 - 84))
    cy.get('table').then(($t) => expect($t[0].parentElement!.scrollWidth).to.be.at.most($t[0].parentElement!.clientWidth))
  })
})
