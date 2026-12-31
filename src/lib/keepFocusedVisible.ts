// Keeps the focused input visible inside its scrolling list after the layout changes.
//
// The browser scrolls a focused input into view at the moment of focus. With the
// on-screen keyboard the layout then changes (the keyboard shrinks the viewport, the score
// and details collapse), so the list's size and position change and the input the person
// tapped can end up half hidden or off screen. Call this after such a change.
//
// Every vertically scrolling ancestor is adjusted, innermost first (never scrollIntoView, which
// also scrolls overflow-hidden ancestors and pushes the header away). A box only moves when the
// input is not already fully in view inside it. Usually that is the list alone; on a short
// screen (a phone held sideways on the web) the page scrolls too, and the list can sit partly
// below the fold, so the page has to move as well.

function scrollParents(el: HTMLElement): HTMLElement[] {
  const boxes: HTMLElement[] = [];
  for (let node = el.parentElement; node; node = node.parentElement) {
    const overflowY = getComputedStyle(node).overflowY;
    if ((overflowY === 'auto' || overflowY === 'scroll') && node.scrollHeight > node.clientHeight) {
      boxes.push(node);
    }
  }
  return boxes;
}

export function keepFocusedVisible(margin = 8): void {
  const el = document.activeElement;
  if (!(el instanceof HTMLElement) || el === document.body) {
    return;
  }
  keepVisible(el, margin);
}

/**
 * Bring `el` fully into view in each scrolling ancestor (the number keypad passes a field's row, so
 * both lines of a sprint test show). Where `el` is taller than the visible part of a box, `fallback`
 * (the field itself) is kept visible instead, so the field never ends up off screen.
 */
export function keepVisible(el: HTMLElement, margin = 8, fallback?: HTMLElement): void {
  for (const box of scrollParents(fallback ?? el)) {
    const outer = box.getBoundingClientRect();
    // A sticky header covers the top of the box; its height is declared as scroll-padding-top.
    const top = outer.top + (parseFloat(getComputedStyle(box).scrollPaddingTop) || 0);
    const room = outer.bottom - top - 2 * margin;
    const target = fallback && el.getBoundingClientRect().height > room ? fallback : el;
    // Measured fresh each time: scrolling an inner box moves the element.
    const inner = target.getBoundingClientRect();
    if (inner.top >= top + margin && inner.bottom <= outer.bottom - margin) {
      continue;
    }

    // Center it in the part below the header, so rows above and below stay visible for context.
    const shift = inner.top + inner.height / 2 - (top + (outer.bottom - top) / 2);
    box.scrollTop += shift;
  }
}
