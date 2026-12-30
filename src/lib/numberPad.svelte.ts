// The in-app number keypad (components/NumberPad.svelte), which replaces the OS keyboard for
// NumberInput fields. See DESIGN.md "Number keypad".
//
// Phone number pads differ by maker and OS version (some have no minus key, iOS has no Return),
// but our fields only ever take digits and, on a time keeper minute, a leading minus. So on touch
// screens held upright every phone gets the same keys: 0-9, minus (only where the field allows
// it), Delete, Previous, Next and Done.
//
// The fields stay real <input>s with inputmode="none": they keep focus, the caret, selection,
// bind:value and validation, and the OS keyboard stays down. Keys edit the input with
// setRangeText and fire an `input` event, exactly what typing does, so components can't tell
// the difference.
//
// The pad finds its field itself: one focusin and one focusout listener on the document
// (installNumberPad) follow any <input data-numpad>. A field needs that attribute, data-allow-minus
// where a leading minus is allowed, and use:releaseOnDestroy. A score card row is a <tr data-row>
// holding its index.
//
// On Android, coming from a text field, the OS keyboard is still sliding away when the number
// field takes focus. The keypad waits until it has gone (setOsKeyboardUp), or both would be on
// screen at once (issue #16).

import { tick } from 'svelte'
import { on } from 'svelte/events'
import { getRunMode } from '../platform'
import { keyTap } from './haptics'
import { keepVisible } from './keepFocusedVisible'
import { setCustomKeyboardHeight } from './keyboardState.svelte'

export type PadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | 'minus' | 'del' | 'prev' | 'next' | 'done'

/**
 * Touch screen held upright, so a mouse or a phone held sideways (web and PWA only; native phones
 * are locked to portrait) keep the OS keyboard. "Upright" is by aspect ratio,
 * not orientation: a portrait phone whose viewport another keyboard has shrunk is close to square
 * and must still count. Landscape phones are about 1.8:1 and landscape tablets about 1.33:1.
 */
export const NUMBER_PAD_QUERY = '(pointer: coarse) and (max-aspect-ratio: 5/4)'
/**
 * Native: any touch screen. The only native screens that can be wide are big enough for the keypad:
 * an open iPhone Duo (phones are locked to portrait) and an Android 16 tablet. Not by size: the OS
 * keyboard shrinks the web view, which would switch the keypad off while Name has focus.
 */
export const NATIVE_NUMBER_PAD_QUERY = '(pointer: coarse)'
// Not detected: a hardware keyboard on a touch screen (a Bluetooth keyboard on an iPad held upright).
// The keypad still shows there; the physical keys type into the field as usual.

export const numberPad = $state({
  /** The keypad is in use on this screen (see NUMBER_PAD_QUERY). */
  enabled: false,
  /** The focused NumberInput, or null: the keypad shows while this is set. */
  target: null as HTMLInputElement | null,
  /** Show the minus key: only time keeper minutes (data-allow-minus) can be negative. */
  allowMinus: false,
  canPrev: false,
  canNext: false,
  /** A field is focused, but the Android OS keyboard has not finished hiding. */
  waitingForOsKeyboard: false,
})

/** The keypad is on screen (its button bar is the top row, so the bar shows exactly when this is true). */
export function numberPadShowing(): boolean {
  return numberPad.enabled && numberPad.target !== null && !numberPad.waitingForOsKeyboard
}

/** Show the keypad anyway if Android never reports that its keyboard finished hiding. */
export const OS_KEYBOARD_TIMEOUT = 500

let osKeyboardUp = false
let osKeyboardTimer: ReturnType<typeof setTimeout> | undefined
let lastKeypadHeight = 0

/** Android only (lib/keyboard.ts): the OS keyboard started to show, or finished hiding. */
export function setOsKeyboardUp(up: boolean): void {
  osKeyboardUp = up
  if (!up) stopWaiting()
}

/** The keypad on screen measured itself (components/NumberPad.svelte). */
export function reportKeypadHeight(height: number): void {
  lastKeypadHeight = height
  setCustomKeyboardHeight(height)
}

function waitForOsKeyboard(): void {
  numberPad.waitingForOsKeyboard = true
  clearTimeout(osKeyboardTimer)
  // Timing out counts as hidden, or every later field would wait again.
  osKeyboardTimer = setTimeout(() => setOsKeyboardUp(false), OS_KEYBOARD_TIMEOUT)
  // Lay the page out for the keypad now, so the rows don't move again when it appears. Unknown
  // until the keypad has been up once.
  if (lastKeypadHeight > 0) setCustomKeyboardHeight(lastKeypadHeight)
}

function stopWaiting(): void {
  clearTimeout(osKeyboardTimer)
  numberPad.waitingForOsKeyboard = false
}

/**
 * Move to a field: focus it, select all of it, and bring its whole row into view (both lines of a
 * sprint test, below the sticky header). The browser's own scroll on focus is unreliable here (iOS
 * skips it with inputmode="none", and it ignores the row and the header), so it is turned off.
 */
function focusField(input: HTMLInputElement): void {
  input.focus({ preventScroll: true })
  input.select()
  keepVisible(input.closest('tr') ?? input, 8, input)
}

/**
 * Auto-advance (a sprint time field filled up) moves to another field. With the keypad up it goes
 * the same way as Next: selected, and its row in view. Otherwise a plain focus, as before.
 */
export function advanceTo(input: HTMLInputElement | undefined): void {
  if (!input) return
  if (numberPadShowing()) focusField(input)
  else input.focus()
}

/** The score card row (<tr data-row>) the keypad's field is in, or null. */
function focusedRow(): HTMLTableRowElement | null {
  return numberPad.target?.closest<HTMLTableRowElement>('tr[data-row]') ?? null
}

/**
 * The index of the score card row the keypad's field is in, or undefined (no field, or not in a row).
 * This is what "the selected row" is: the bar's Delete acts on it, and the row is highlighted while
 * focus is inside it (`focus-within`), so no component keeps a selection of its own.
 */
export function focusedRowIndex(): number | undefined {
  const index = focusedRow()?.dataset.row
  return index ? Number(index) : undefined
}

/** Focus and select the first number field of row `index` in a score card body. */
export function focusRowField(body: Element | null, index: number): void {
  const input = body?.querySelector<HTMLInputElement>(`tr[data-row="${index}"] input[data-numpad]`)
  if (input) focusField(input)
}

/** The <tbody> of the score card rows the keypad's field is in, or null (a menu action, say). */
function focusedRows(): Element | null {
  return focusedRow()?.closest('tbody') ?? null
}

/** Run `act`, which changes the rows and returns the index of the row to land on; then, if `body` is the list that had focus, keep typing there. */
async function actThenFocusRow(body: Element | null, act: () => number): Promise<void> {
  const index = act()
  if (body) {
    await tick() // the rows have been drawn
    focusRowField(body, index)
  }
}

/**
 * The bar's Add: `act` adds a row and returns its index. With a row field focused, the new row takes
 * focus with its first value selected, as Next would leave it.
 */
export function focusRowAfter(act: () => number): Promise<void> {
  return actThenFocusRow(focusedRows(), act)
}

/**
 * The bar's Delete and Reset: ask first, then `act` changes the rows and returns the index of the row
 * to land on (the one that took a deleted row's place; the fresh row after a reset). With a row field
 * focused, focus follows, so the keypad stays up. On Cancel focus goes back to the field it was in: a
 * native dialog takes it away. Resolves to whether it was confirmed.
 */
export async function confirmThenFocusRow(ask: () => Promise<boolean>, act: () => number): Promise<boolean> {
  const previous = numberPad.target // read now: the dialog blurs it
  const body = focusedRows()
  if (!(await ask())) {
    if (body && previous?.isConnected) previous.focus()
    return false
  }
  await actThenFocusRow(body, act)
  return true
}

/**
 * Turn the keypad on or off (screen rotated or resized, or the test hook). A number field that has
 * focus at that moment loses it: its inputmode changes, but an OS keyboard already up would stay up
 * under our keypad, and one that is down would not come back. A tap brings up the right keyboard.
 */
export function setNumberPadEnabled(enabled: boolean): void {
  if (enabled === numberPad.enabled) return
  numberPad.enabled = enabled
  const focused = document.activeElement
  if (focused instanceof HTMLInputElement && focused.matches('[data-numpad]')) focused.blur()
}

/** The `wide:` variant (app.css): the race screen has two panes and the keypad sits in the right one. */
export const WIDE_QUERY = '(min-width: 940px) and (max-width: 992px) and (min-aspect-ratio: 5/4)'

let installed = false

export function installNumberPad(): void {
  if (installed) return
  installed = true
  // Svelte's `on`, not addEventListener: Chromium fires focusout while Svelte removes a focused row,
  // inside its effect, where setting state is an error. `on` runs the handler outside that context,
  // as it does for onblur.
  on(document, 'focusin', (e) => {
    const input = numberField(e.target)
    if (input) attach(input)
  })
  on(document, 'focusout', (e) => {
    const input = numberField(e.target)
    if (input) detach(input)
  })
  if (typeof window.matchMedia !== 'function') return
  const mq = window.matchMedia(getRunMode() === 'native' ? NATIVE_NUMBER_PAD_QUERY : NUMBER_PAD_QUERY)
  setNumberPadEnabled(mq.matches)
  mq.addEventListener('change', () => setNumberPadEnabled(mq.matches))
  // Cypress has a mouse, so tests turn the keypad on themselves. Dev server only.
  if (import.meta.env.DEV) {
    ;(window as unknown as { __setNumberPadEnabled?: typeof setNumberPadEnabled }).__setNumberPadEnabled = setNumberPadEnabled
  }
}

/** The fields Previous and Next move through: the score card rows (their <tbody>), never the race details above. */
function rowFields(input: HTMLInputElement): HTMLInputElement[] {
  const body = input.closest('tr[data-row]')?.closest('tbody')
  return body ? Array.from(body.querySelectorAll<HTMLInputElement>('tr[data-row] input[data-numpad]')) : []
}

function updateNeighbours(input: HTMLInputElement): void {
  const fields = rowFields(input)
  const i = fields.indexOf(input)
  numberPad.canPrev = i > 0
  // Next stops at the last field, like Previous at the first: the bar's + adds a row.
  numberPad.canNext = i >= 0 && i < fields.length - 1
}

function numberField(el: EventTarget | null): HTMLInputElement | null {
  return el instanceof HTMLInputElement && el.matches('[data-numpad]') ? el : null
}

/** A number field got focus. */
function attach(input: HTMLInputElement): void {
  numberPad.target = input
  numberPad.allowMinus = input.hasAttribute('data-allow-minus')
  updateNeighbours(input)
  if (numberPad.enabled && osKeyboardUp) waitForOsKeyboard()
}

/**
 * A number field lost focus. Focus moving to another one attaches it in the same task, so the keypad
 * never flickers.
 */
function detach(input: HTMLInputElement): void {
  if (numberPad.target !== input) return
  numberPad.target = null
  if (numberPad.waitingForOsKeyboard) {
    stopWaiting()
    // The keypad never mounted, so nothing else gives the reserved height back.
    setCustomKeyboardHeight(0)
  }
}

/**
 * Svelte action for a number field (NumberInput): let the keypad go when the field is destroyed. A
 * field removed while it has focus (Back, Reset, a deleted row) sends WebKit no blur or focusout, so
 * the document listeners would never hear of it.
 */
export function releaseOnDestroy(input: HTMLInputElement): { destroy(): void } {
  return { destroy: () => detach(input) }
}

/** Replace start..end with text, as typing would. False when maxlength refuses it. */
function edit(input: HTMLInputElement, text: string, start: number, end: number): boolean {
  const max = input.maxLength
  const length = input.value.length - (end - start) + text.length
  if (max >= 0 && length > max && text !== '') return false
  input.setRangeText(text, start, end, 'end')
  input.dispatchEvent(new Event('input', { bubbles: true }))
  return true
}

function selection(input: HTMLInputElement): [number, number] {
  const len = input.value.length
  return [input.selectionStart ?? len, input.selectionEnd ?? len]
}

function toggleMinus(input: HTMLInputElement): void {
  const [start, end] = selection(input)
  const value = input.value
  // The whole value selected (after Previous or Next): minus replaces it and starts a new negative
  // value, as a digit would start a new value. That holds for a negative value too ('-3' becomes '-').
  if (value !== '' && start === 0 && end === value.length) {
    edit(input, '-', 0, end)
    return
  }
  if (value.startsWith('-')) {
    edit(input, '', 0, 1)
    const caret = Math.max(0, start - 1)
    input.setSelectionRange(caret, Math.max(caret, end - 1))
  } else if (edit(input, '-', 0, 0)) {
    input.setSelectionRange(start + 1, end + 1)
  }
}

function backspace(input: HTMLInputElement): void {
  const [start, end] = selection(input)
  if (start !== end) edit(input, '', start, end)
  else if (start > 0) edit(input, '', start - 1, start)
}

/** Move to another row field and select all of it, so the next key replaces the value. */
function move(input: HTMLInputElement, step: 1 | -1): void {
  const fields = rowFields(input)
  const i = fields.indexOf(input)
  if (i < 0) return
  const to = fields[i + step]
  if (to) focusField(to)
}

/** A key was pressed. Every press ticks, even on a disabled key, as a system keyboard does. */
export function press(key: PadKey): void {
  keyTap()
  const input = numberPad.target
  if (!input) return
  switch (key) {
    case 'minus':
      if (numberPad.allowMinus) toggleMinus(input)
      break
    case 'del':
      backspace(input)
      break
    case 'prev':
      if (numberPad.canPrev) move(input, -1)
      break
    case 'next':
      if (numberPad.canNext) move(input, 1)
      break
    case 'done':
      input.blur()
      break
    default: {
      const [start, end] = selection(input)
      edit(input, key, start, end)
    }
  }
  // Rows can change type (an emergency's seconds appear or go): recount.
  if (numberPad.target) updateNeighbours(numberPad.target)
}
