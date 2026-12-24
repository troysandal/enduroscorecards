import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../src/lib/haptics', () => ({ keyTap: vi.fn() }))

import { keyTap } from '../../src/lib/haptics'
import { getCustomKeyboardHeight, setCustomKeyboardHeight } from '../../src/lib/keyboardState.svelte'
import { focusRowField, installNumberPad, numberPad, numberPadShowing, press, OS_KEYBOARD_TIMEOUT, releaseOnDestroy, reportKeypadHeight, selectOnNextAttach, setNumberPadEnabled, setOsKeyboardUp, type PadKey } from '../../src/lib/numberPad.svelte'

// A race details field (Rider Minute) above a score card body of two rows: minute, minute + seconds.
function build() {
  document.body.innerHTML = `
    <input data-numpad id="rider">
    <table><tbody>
      <tr>
        <td><input data-numpad data-allow-minus id="m0"></td>
      </tr>
      <tr>
        <td><input data-numpad data-allow-minus id="m1"></td>
        <td><input data-numpad id="s1" maxlength="2"></td>
      </tr>
    </tbody></table>`
  const get = (id: string) => document.getElementById(id) as HTMLInputElement
  return { rider: get('rider'), m0: get('m0'), m1: get('m1'), s1: get('s1') }
}

function type(...keys: PadKey[]) {
  keys.forEach(press)
}

describe('numberPad', () => {
  let f: ReturnType<typeof build>
  let inputs: string[]

  beforeEach(() => {
    installNumberPad() // the document listeners that follow focus; a second call does nothing
    setNumberPadEnabled(true)
    vi.mocked(keyTap).mockClear()
    f = build()
    inputs = []
    for (const el of [f.rider, f.m0, f.m1, f.s1]) {
      el.addEventListener('input', () => inputs.push(el.value))
    }
  })

  afterEach(() => {
    // Blur first, so the pad lets go of its field. Clearing the DOM fires no blur, as when a row unmounts.
    ;(document.activeElement as HTMLElement | null)?.blur()
    document.body.innerHTML = ''
    setNumberPadEnabled(false)
  })

  describe('while the Android keyboard is hiding', () => {
    beforeEach(() => {
      vi.useFakeTimers()
      reportKeypadHeight(300) // the keypad has been up once...
      setCustomKeyboardHeight(0) // ...and closed
      setOsKeyboardUp(true)
    })

    afterEach(() => {
      setOsKeyboardUp(false)
      vi.useRealTimers()
    })

    it('holds the keypad, with its height reserved, until the keyboard has gone', () => {
      f.m0.focus()
      expect(numberPadShowing()).toBe(false)
      expect(getCustomKeyboardHeight()).toBe(300)
      setOsKeyboardUp(false)
      expect(numberPadShowing()).toBe(true)
      expect(getCustomKeyboardHeight()).toBe(300)
    })

    it('shows the keypad anyway if the hide is never reported', () => {
      f.m0.focus()
      vi.advanceTimersByTime(OS_KEYBOARD_TIMEOUT)
      expect(numberPadShowing()).toBe(true)
      type('next')
      expect(document.activeElement).toBe(f.m1)
      expect(numberPadShowing()).toBe(true)
    })

    it('gives the height back if focus leaves during the wait', () => {
      f.m0.focus()
      f.m0.blur()
      expect(numberPad.waitingForOsKeyboard).toBe(false)
      expect(getCustomKeyboardHeight()).toBe(0)
    })

    it('shows at once when the keyboard is already down', () => {
      setOsKeyboardUp(false)
      f.m0.focus()
      expect(numberPadShowing()).toBe(true)
    })

    it('gives the height back if the field is destroyed during the wait (Back sends no blur)', () => {
      f.m0.focus()
      expect(getCustomKeyboardHeight()).toBe(300)
      f.m0.remove()
      releaseOnDestroy(f.m0).destroy()
      expect(numberPad.waitingForOsKeyboard).toBe(false)
      expect(numberPad.target).toBeNull()
      expect(getCustomKeyboardHeight()).toBe(0)
    })
  })

  it('types digits at the caret and fires input events like typing', () => {
    f.m0.focus()
    type('1', '2')
    expect(f.m0.value).toBe('12')
    expect(inputs).toEqual(['1', '12'])
  })

  it('stops at maxlength', () => {
    f.s1.focus()
    type('5', '9', '3')
    expect(f.s1.value).toBe('59')
  })

  it('replaces a selection', () => {
    f.m0.value = '123'
    f.m0.focus()
    f.m0.setSelectionRange(1, 3)
    type('7')
    expect(f.m0.value).toBe('17')
  })

  it('toggles a leading minus where the field allows it', () => {
    f.m0.focus()
    type('1', '2', 'minus')
    expect(f.m0.value).toBe('-12')
    type('minus')
    expect(f.m0.value).toBe('12')
  })

  it('ignores minus where the field does not allow it, and says so', () => {
    f.s1.focus()
    expect(numberPad.allowMinus).toBe(false)
    type('3', 'minus')
    expect(f.s1.value).toBe('3')
  })

  it('reports allowMinus per field so the key is shown only on minutes', () => {
    f.m1.focus()
    expect(numberPad.allowMinus).toBe(true)
    f.s1.focus()
    expect(numberPad.allowMinus).toBe(false)
  })

  it('deletes the character before the caret, or the selection', () => {
    f.m0.value = '123'
    f.m0.focus()
    f.m0.setSelectionRange(3, 3)
    type('del')
    expect(f.m0.value).toBe('12')
    f.m0.setSelectionRange(0, 2)
    type('del')
    expect(f.m0.value).toBe('')
    type('del')
    expect(f.m0.value).toBe('')
  })

  it('moves through the row fields and selects all of the field it lands on', () => {
    f.m1.value = '14'
    f.s1.value = '30'
    f.m0.focus()
    type('next')
    expect(document.activeElement).toBe(f.m1)
    expect([f.m1.selectionStart, f.m1.selectionEnd]).toEqual([0, 2])
    type('5') // replaces the selected value
    expect(f.m1.value).toBe('5')
    type('next')
    expect(document.activeElement).toBe(f.s1)
    expect([f.s1.selectionStart, f.s1.selectionEnd]).toEqual([0, 2])
    type('prev', 'prev')
    expect(document.activeElement).toBe(f.m0)
  })

  it('minus on a fully selected value starts a new negative value', () => {
    f.m1.value = '14'
    f.m0.focus()
    type('next', 'minus', '3')
    expect(f.m1.value).toBe('-3')
  })

  it('never leaves the score card rows for the race details', () => {
    f.m0.focus()
    expect(numberPad.canPrev).toBe(false)
    type('prev')
    expect(document.activeElement).toBe(f.m0)
  })

  it('disables Previous and Next outside the rows', () => {
    f.rider.focus()
    expect(numberPad.canPrev).toBe(false)
    expect(numberPad.canNext).toBe(false)
    type('next')
    expect(document.activeElement).toBe(f.rider)
  })

  it('stops Next at the last field, like Previous at the first (the bar\'s + adds rows)', () => {
    f.s1.focus()
    expect(numberPad.canNext).toBe(false)
    type('next')
    expect(document.activeElement).toBe(f.s1)
    expect(document.querySelectorAll('tbody tr')).toHaveLength(2)
  })

  it('Done blurs the field and hides the keypad', () => {
    f.m0.focus()
    expect(numberPad.target).toBe(f.m0)
    type('done')
    expect(document.activeElement).not.toBe(f.m0)
    expect(numberPad.target).toBeNull()
  })

  it('ticks a haptic on every press, disabled keys too', () => {
    f.m0.focus()
    type('1', 'prev', 'minus', 'del')
    expect(keyTap).toHaveBeenCalledTimes(4)
  })

  it('minus refused by maxlength leaves the caret where it was', () => {
    f.m0.maxLength = 2
    f.m0.value = '12'
    f.m0.focus()
    f.m0.setSelectionRange(0, 0)
    type('minus')
    expect(f.m0.value).toBe('12')
    expect(f.m0.selectionStart).toBe(0)
  })

  it('turning the keypad off or on blurs a focused number field, so the right keyboard comes up on the next tap', () => {
    f.m0.focus()
    setNumberPadEnabled(false)
    expect(document.activeElement).not.toBe(f.m0)
    expect(numberPad.target).toBeNull()
    f.m0.focus()
    setNumberPadEnabled(true)
    expect(document.activeElement).not.toBe(f.m0)
  })

  it('focusRowField focuses and selects a row\'s first number field', () => {
    f.m1.value = '14'
    focusRowField(document.querySelector('tbody'), 1)
    expect(document.activeElement).toBe(f.m1)
    expect([f.m1.selectionStart, f.m1.selectionEnd]).toEqual([0, 2])
    focusRowField(document.querySelector('tbody'), 9) // no such row: nothing happens
    expect(document.activeElement).toBe(f.m1)
  })

  it('selectOnNextAttach selects the next field to take focus (a row just added), once', () => {
    f.m1.value = '14'
    f.s1.value = '30'
    selectOnNextAttach()
    f.m1.focus()
    expect([f.m1.selectionStart, f.m1.selectionEnd]).toEqual([0, 2])
    f.s1.focus()
    f.s1.setSelectionRange(2, 2)
    f.m1.focus()
    f.s1.focus()
    expect(f.s1.selectionStart).toBe(f.s1.selectionEnd)
  })

  it('is showing only while enabled with a field attached', () => {
    expect(numberPadShowing()).toBe(false)
    f.m0.focus()
    expect(numberPadShowing()).toBe(true)
    f.m0.blur()
    expect(numberPadShowing()).toBe(false)
  })

  it('releaseOnDestroy lets the keypad go for a field removed while focused (WebKit sends no blur)', () => {
    f.m0.focus()
    expect(numberPadShowing()).toBe(true)
    f.m0.remove() // nothing is heard of it...
    expect(numberPad.target).toBe(f.m0)
    releaseOnDestroy(f.m0).destroy() // ...until NumberInput is destroyed
    expect(numberPad.target).toBeNull()
    expect(numberPadShowing()).toBe(false)
  })

  it('releaseOnDestroy leaves the keypad alone when another field has taken over', () => {
    f.m0.focus()
    f.m1.focus()
    releaseOnDestroy(f.m0).destroy()
    expect(numberPad.target).toBe(f.m1)
    expect(numberPadShowing()).toBe(true)
  })

  it('follows only number fields: other inputs leave the keypad alone', () => {
    const name = document.createElement('input')
    document.body.append(name)
    f.m0.focus()
    name.focus()
    expect(numberPad.target).toBeNull()
    name.blur()
  })

  it('minus on a fully selected negative value replaces it with a new minus', () => {
    f.m1.value = '-3'
    f.m0.focus()
    type('next', 'minus')
    expect(f.m1.value).toBe('-')
    type('5')
    expect(f.m1.value).toBe('-5')
  })
})

