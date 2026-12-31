import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/lib/haptics', () => ({ keyTap: vi.fn() }));

import { keyTap } from '../../src/lib/haptics';
import {
  getCustomKeyboardHeight,
  setCustomKeyboardHeight,
} from '../../src/lib/keyboardState.svelte';
import {
  confirmThenFocusRow,
  focusedRowIndex,
  focusRowAfter,
  focusRowField,
  installNumberPad,
  numberPad,
  numberPadShowing,
  press,
  OS_KEYBOARD_TIMEOUT,
  releaseOnDestroy,
  reportKeypadHeight,
  setNumberPadEnabled,
  setOsKeyboardUp,
  type PadKey,
} from '../../src/lib/numberPad.svelte';

// A race details field (Rider Minute) above a score card body of two rows: minute, minute + seconds.
function build() {
  document.body.innerHTML = `
    <input data-numpad id="rider">
    <table><tbody>
      <tr data-row="0">
        <td><input data-numpad data-allow-minus id="m0"></td>
      </tr>
      <tr data-row="1">
        <td><input data-numpad data-allow-minus id="m1"></td>
        <td><input data-numpad id="s1" maxlength="2"></td>
      </tr>
    </tbody></table>`;
  const get = (id: string) => document.getElementById(id) as HTMLInputElement;
  return { rider: get('rider'), m0: get('m0'), m1: get('m1'), s1: get('s1') };
}

function type(...keys: PadKey[]) {
  keys.forEach(press);
}

describe('numberPad', () => {
  let f: ReturnType<typeof build>;
  let inputs: string[];

  beforeEach(() => {
    installNumberPad(); // the document listeners that follow focus; a second call does nothing
    setNumberPadEnabled(true);
    vi.mocked(keyTap).mockClear();
    f = build();
    inputs = [];
    for (const el of [f.rider, f.m0, f.m1, f.s1]) {
      el.addEventListener('input', () => inputs.push(el.value));
    }
  });

  afterEach(() => {
    // Blur first, so the pad lets go of its field. Clearing the DOM fires no blur, as when a row unmounts.
    (document.activeElement as HTMLElement | null)?.blur();
    document.body.innerHTML = '';
    setNumberPadEnabled(false);
  });

  describe('while the Android keyboard is hiding', () => {
    beforeEach(() => {
      vi.useFakeTimers();
      reportKeypadHeight(300); // the keypad has been up once...
      setCustomKeyboardHeight(0); // ...and closed
      setOsKeyboardUp(true);
    });

    afterEach(() => {
      setOsKeyboardUp(false);
      vi.useRealTimers();
    });

    it('holds the keypad, with its height reserved, until the keyboard has gone', () => {
      f.m0.focus();
      expect(numberPadShowing()).toBe(false);
      expect(getCustomKeyboardHeight()).toBe(300);
      setOsKeyboardUp(false);
      expect(numberPadShowing()).toBe(true);
      expect(getCustomKeyboardHeight()).toBe(300);
    });

    it('shows the keypad anyway if the hide is never reported', () => {
      f.m0.focus();
      vi.advanceTimersByTime(OS_KEYBOARD_TIMEOUT);
      expect(numberPadShowing()).toBe(true);
      type('next');
      expect(document.activeElement).toBe(f.m1);
      expect(numberPadShowing()).toBe(true);
    });

    it('gives the height back if focus leaves during the wait', () => {
      f.m0.focus();
      f.m0.blur();
      expect(numberPad.waitingForOsKeyboard).toBe(false);
      expect(getCustomKeyboardHeight()).toBe(0);
    });

    it('shows at once when the keyboard is already down', () => {
      setOsKeyboardUp(false);
      f.m0.focus();
      expect(numberPadShowing()).toBe(true);
    });

    it('gives the height back if the field is destroyed during the wait (Back sends no blur)', () => {
      f.m0.focus();
      expect(getCustomKeyboardHeight()).toBe(300);
      f.m0.remove();
      releaseOnDestroy(f.m0).destroy();
      expect(numberPad.waitingForOsKeyboard).toBe(false);
      expect(numberPad.target).toBeNull();
      expect(getCustomKeyboardHeight()).toBe(0);
    });
  });

  it('types digits at the caret and fires input events like typing', () => {
    f.m0.focus();
    type('1', '2');
    expect(f.m0.value).toBe('12');
    expect(inputs).toEqual(['1', '12']);
  });

  it('stops at maxlength', () => {
    f.s1.focus();
    type('5', '9', '3');
    expect(f.s1.value).toBe('59');
  });

  it('replaces a selection', () => {
    f.m0.value = '123';
    f.m0.focus();
    f.m0.setSelectionRange(1, 3);
    type('7');
    expect(f.m0.value).toBe('17');
  });

  it('toggles a leading minus where the field allows it', () => {
    f.m0.focus();
    type('1', '2', 'minus');
    expect(f.m0.value).toBe('-12');
    type('minus');
    expect(f.m0.value).toBe('12');
  });

  it('ignores minus where the field does not allow it, and says so', () => {
    f.s1.focus();
    expect(numberPad.allowMinus).toBe(false);
    type('3', 'minus');
    expect(f.s1.value).toBe('3');
  });

  it('reports allowMinus per field so the key is shown only on minutes', () => {
    f.m1.focus();
    expect(numberPad.allowMinus).toBe(true);
    f.s1.focus();
    expect(numberPad.allowMinus).toBe(false);
  });

  it('deletes the character before the caret, or the selection', () => {
    f.m0.value = '123';
    f.m0.focus();
    f.m0.setSelectionRange(3, 3);
    type('del');
    expect(f.m0.value).toBe('12');
    f.m0.setSelectionRange(0, 2);
    type('del');
    expect(f.m0.value).toBe('');
    type('del');
    expect(f.m0.value).toBe('');
  });

  it('moves through the row fields and selects all of the field it lands on', () => {
    f.m1.value = '14';
    f.s1.value = '30';
    f.m0.focus();
    type('next');
    expect(document.activeElement).toBe(f.m1);
    expect([f.m1.selectionStart, f.m1.selectionEnd]).toEqual([0, 2]);
    type('5'); // replaces the selected value
    expect(f.m1.value).toBe('5');
    type('next');
    expect(document.activeElement).toBe(f.s1);
    expect([f.s1.selectionStart, f.s1.selectionEnd]).toEqual([0, 2]);
    type('prev', 'prev');
    expect(document.activeElement).toBe(f.m0);
  });

  it('minus on a fully selected value starts a new negative value', () => {
    f.m1.value = '14';
    f.m0.focus();
    type('next', 'minus', '3');
    expect(f.m1.value).toBe('-3');
  });

  it('never leaves the score card rows for the race details', () => {
    f.m0.focus();
    expect(numberPad.canPrev).toBe(false);
    type('prev');
    expect(document.activeElement).toBe(f.m0);
  });

  it('disables Previous and Next outside the rows', () => {
    f.rider.focus();
    expect(numberPad.canPrev).toBe(false);
    expect(numberPad.canNext).toBe(false);
    type('next');
    expect(document.activeElement).toBe(f.rider);
  });

  it("stops Next at the last field, like Previous at the first (the bar's + adds rows)", () => {
    f.s1.focus();
    expect(numberPad.canNext).toBe(false);
    type('next');
    expect(document.activeElement).toBe(f.s1);
    expect(document.querySelectorAll('tbody tr')).toHaveLength(2);
  });

  it('Done blurs the field and hides the keypad', () => {
    f.m0.focus();
    expect(numberPad.target).toBe(f.m0);
    type('done');
    expect(document.activeElement).not.toBe(f.m0);
    expect(numberPad.target).toBeNull();
  });

  it('ticks a haptic on every press, disabled keys too', () => {
    f.m0.focus();
    type('1', 'prev', 'minus', 'del');
    expect(keyTap).toHaveBeenCalledTimes(4);
  });

  it('minus refused by maxlength leaves the caret where it was', () => {
    f.m0.maxLength = 2;
    f.m0.value = '12';
    f.m0.focus();
    f.m0.setSelectionRange(0, 0);
    type('minus');
    expect(f.m0.value).toBe('12');
    expect(f.m0.selectionStart).toBe(0);
  });

  it('turning the keypad off or on blurs a focused number field, so the right keyboard comes up on the next tap', () => {
    f.m0.focus();
    setNumberPadEnabled(false);
    expect(document.activeElement).not.toBe(f.m0);
    expect(numberPad.target).toBeNull();
    f.m0.focus();
    setNumberPadEnabled(true);
    expect(document.activeElement).not.toBe(f.m0);
  });

  it("focusRowField focuses and selects a row's first number field", () => {
    f.m1.value = '14';
    focusRowField(document.querySelector('tbody'), 1);
    expect(document.activeElement).toBe(f.m1);
    expect([f.m1.selectionStart, f.m1.selectionEnd]).toEqual([0, 2]);
    focusRowField(document.querySelector('tbody'), 9); // no such row: nothing happens
    expect(document.activeElement).toBe(f.m1);
  });

  it("focusedRowIndex is the row the keypad's field is in: what Delete acts on", () => {
    expect(focusedRowIndex()).toBeUndefined(); // no field
    f.m0.focus();
    expect(focusedRowIndex()).toBe(0);
    f.s1.focus(); // the second field of the second row
    expect(focusedRowIndex()).toBe(1);
    f.rider.focus(); // a number field outside the rows
    expect(focusedRowIndex()).toBeUndefined();
    f.m1.focus();
    f.m0.closest('tr')!.remove(); // a row above is deleted...
    f.m1.closest('tr')!.dataset.row = '0'; // ...and Svelte renumbers the rest
    expect(focusedRowIndex()).toBe(0);
  });

  it('a table row that is not a score card row does not shift the index', () => {
    const extra = document.createElement('tr');
    extra.innerHTML = '<td><input data-numpad id="note"></td>';
    f.m0.closest('tbody')!.prepend(extra);
    f.m1.focus();
    expect(focusedRowIndex()).toBe(1);
    focusRowField(document.querySelector('tbody'), 0);
    expect(document.activeElement).toBe(f.m0);
    expect(numberPad.canPrev).toBe(false); // Previous does not step out of the card's rows
    document.getElementById('note')!.focus();
    expect(focusedRowIndex()).toBeUndefined();
    expect([numberPad.canPrev, numberPad.canNext]).toEqual([false, false]);
  });

  it('an empty data-row is no row, not row 0', () => {
    f.m1.closest('tr')!.dataset.row = '';
    f.m1.focus();
    expect(focusedRowIndex()).toBeUndefined();
  });

  describe('keeping the keypad on a row after the bar changes the rows', () => {
    const rows = () => document.querySelector('tbody')!;
    const selection = (el: HTMLInputElement) => [el.selectionStart, el.selectionEnd];

    it('focusRowAfter: a row field has focus, so focus lands on the row act returns, selected, once drawn', async () => {
      f.m0.focus();
      const added = document.createElement('tr');
      added.dataset.row = '2';
      added.innerHTML = '<td><input data-numpad value="14"></td>';
      // Drawn a microtask later, as Svelte draws a new row after the state changes.
      await focusRowAfter(() => {
        queueMicrotask(() => rows().append(added));
        return 2;
      });
      const input = added.querySelector('input')!;
      expect(document.activeElement).toBe(input);
      expect(selection(input)).toEqual([0, 2]);
      expect(numberPad.target).toBe(input);
    });

    it('focusRowAfter: acts but moves no focus when focus is not in the rows (a menu action)', async () => {
      const act = vi.fn(() => 1);
      f.rider.focus(); // outside the score card rows
      await focusRowAfter(act);
      expect(act).toHaveBeenCalledOnce();
      expect(document.activeElement).toBe(f.rider);
    });

    it("confirmThenFocusRow: confirmed, it lands on the row act returns (the one that took a deleted row's place)", async () => {
      f.m0.value = '14';
      f.m1.focus();
      const ok = await confirmThenFocusRow(
        async () => {
          f.m1.blur(); // the dialog takes focus before it is answered
          return true;
        },
        () => {
          rows().querySelectorAll('tr')[1]!.remove(); // the focused row is deleted; no blur is sent
          return 0;
        },
      );
      expect(ok).toBe(true);
      expect(document.activeElement).toBe(f.m0);
      expect(selection(f.m0)).toEqual([0, 2]);
      expect(numberPad.target).toBe(f.m0);
    });

    it('confirmThenFocusRow: finds the row by its new number once Svelte has renumbered it', async () => {
      f.m0.focus();
      const second = f.m1.closest('tr')!;
      await confirmThenFocusRow(
        async () => true,
        () => {
          f.m0.closest('tr')!.remove(); // the first of two rows is deleted
          queueMicrotask(() => {
            second.dataset.row = '0';
          });
          return 0;
        },
      );
      expect(document.activeElement).toBe(f.m1);
    });

    it('confirmThenFocusRow: the dialog takes focus away and the answer is Cancel, so focus goes back and act never runs', async () => {
      const act = vi.fn(() => 0);
      f.m1.focus();
      const ok = await confirmThenFocusRow(async () => {
        f.m1.blur(); // a native dialog takes focus
        return false;
      }, act);
      expect(ok).toBe(false);
      expect(act).not.toHaveBeenCalled();
      expect(document.activeElement).toBe(f.m1);
    });

    it('confirmThenFocusRow: from a menu (no row field focused) it acts and leaves focus alone', async () => {
      const act = vi.fn(() => 0);
      const ok = await confirmThenFocusRow(async () => true, act);
      expect(ok).toBe(true);
      expect(act).toHaveBeenCalledOnce();
      expect(document.activeElement).toBe(document.body);
      const cancelled = await confirmThenFocusRow(async () => false, act);
      expect(cancelled).toBe(false);
      expect(act).toHaveBeenCalledOnce();
      expect(document.activeElement).toBe(document.body);
    });
  });

  it('is showing only while enabled with a field attached', () => {
    expect(numberPadShowing()).toBe(false);
    f.m0.focus();
    expect(numberPadShowing()).toBe(true);
    f.m0.blur();
    expect(numberPadShowing()).toBe(false);
  });

  it('releaseOnDestroy lets the keypad go for a field removed while focused (WebKit sends no blur)', () => {
    f.m0.focus();
    expect(numberPadShowing()).toBe(true);
    f.m0.remove(); // nothing is heard of it...
    expect(numberPad.target).toBe(f.m0);
    releaseOnDestroy(f.m0).destroy(); // ...until NumberInput is destroyed
    expect(numberPad.target).toBeNull();
    expect(numberPadShowing()).toBe(false);
  });

  it('releaseOnDestroy leaves the keypad alone when another field has taken over', () => {
    f.m0.focus();
    f.m1.focus();
    releaseOnDestroy(f.m0).destroy();
    expect(numberPad.target).toBe(f.m1);
    expect(numberPadShowing()).toBe(true);
  });

  it('follows only number fields: other inputs leave the keypad alone', () => {
    const name = document.createElement('input');
    document.body.append(name);
    f.m0.focus();
    name.focus();
    expect(numberPad.target).toBeNull();
    name.blur();
  });

  it('minus on a fully selected negative value replaces it with a new minus', () => {
    f.m1.value = '-3';
    f.m0.focus();
    type('next', 'minus');
    expect(f.m1.value).toBe('-');
    type('5');
    expect(f.m1.value).toBe('-5');
  });
});
