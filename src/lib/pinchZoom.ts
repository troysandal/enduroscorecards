// Svelte action: pinch, pan and double-tap zoom for the photo viewer. Native builds lock the page
// zoom (see vite.config.js), so the browser can't zoom the image for us.
//
// Put it on a clipping wrapper whose first element child is the image. The image is scaled with a
// CSS transform about its centre; `View.x/y` is the translation in px, applied after the scale.

export const MIN_SCALE = 1; // the fitted size the viewer opens at: zoom in from there, never out
export const MAX_SCALE = 5;
export const DOUBLE_TAP_SCALE = 2.5;

const DOUBLE_TAP_MS = 300;
const TAP_SLOP_PX = 25;

export type View = { scale: number; x: number; y: number };
export type Size = { width: number; height: number };

export const IDENTITY: View = { scale: MIN_SCALE, x: 0, y: 0 };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Multiplies the scale by `factor`, keeping the point (cx, cy) under the fingers fixed. The point is
 * relative to the container's centre. The factor is limited so the scale stays in range.
 */
export function zoomAbout(view: View, factor: number, cx: number, cy: number): View {
  const scale = clamp(view.scale * factor, MIN_SCALE, MAX_SCALE);
  const f = scale / view.scale;
  return { scale, x: cx - (cx - view.x) * f, y: cy - (cy - view.y) * f };
}

/**
 * Limits the scale to its range and the pan so the image edges never move past the container edges.
 * `content` is the image's size at scale 1 (as displayed, after object-contain). An image smaller
 * than the container on an axis stays centred on that axis.
 */
export function clampView(view: View, container: Size, content: Size): View {
  const scale = clamp(view.scale, MIN_SCALE, MAX_SCALE);
  const maxX = Math.max(0, (content.width * scale - container.width) / 2);
  const maxY = Math.max(0, (content.height * scale - container.height) / 2);
  // `+ 0` turns a -0 into 0.
  return { scale, x: clamp(view.x, -maxX, maxX) + 0, y: clamp(view.y, -maxY, maxY) + 0 };
}

type Point = { x: number; y: number };

export function pinchZoom(node: HTMLElement) {
  let view: View = IDENTITY;
  const pointers = new Map<number, Point>();
  let lastTap: (Point & { time: number }) | undefined;
  let moved = false;

  const image = () => node.firstElementChild as HTMLElement | null;

  function sizes() {
    const rect = node.getBoundingClientRect();
    const container = { width: rect.width, height: rect.height };
    // Layout size: offsetWidth/Height ignore the transform, so this is the size at scale 1.
    const img = image();
    const content = img ? { width: img.offsetWidth, height: img.offsetHeight } : container;
    return { rect, container, content };
  }

  function apply(next: View, animate = false) {
    const { container, content } = sizes();
    view = clampView(next, container, content);
    const img = image();
    if (!img) {
      return;
    }
    img.style.transition = animate ? 'transform 150ms ease-out' : 'none';
    img.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.scale})`;
    node.dataset.scale = view.scale.toFixed(2);
  }

  /** Pointer position relative to the container's centre. */
  function local(p: Point): Point {
    const { rect } = sizes();
    return { x: p.x - rect.left - rect.width / 2, y: p.y - rect.top - rect.height / 2 };
  }

  const mid = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

  function onDown(event: PointerEvent) {
    if (event.pointerType === 'mouse' && event.button !== 0) {
      return;
    }
    if (pointers.size >= 2 && !pointers.has(event.pointerId)) {
      return; // a third finger is ignored
    }
    try {
      node.setPointerCapture(event.pointerId);
    } catch {
      // The pointer already ended; the gesture still works from the events we get.
    }
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 1) {
      moved = false;
    } else {
      moved = true; // a second finger is a pinch, never a tap
    }
  }

  function onMove(event: PointerEvent) {
    const prev = pointers.get(event.pointerId);
    if (!prev) {
      return;
    }
    const next = { x: event.clientX, y: event.clientY };

    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()] as [Point, Point];
      const before = { a, b };
      pointers.set(event.pointerId, next);
      const [a2, b2] = [...pointers.values()] as [Point, Point];
      const d0 = dist(before.a, before.b);
      const d1 = dist(a2, b2);
      if (d0 > 0 && d1 > 0) {
        const m0 = mid(before.a, before.b);
        const m1 = mid(a2, b2);
        // Zoom about the old midpoint, then follow the midpoint as it travels.
        const c = local(m0);
        const zoomed = zoomAbout(view, d1 / d0, c.x, c.y);
        apply({ ...zoomed, x: zoomed.x + (m1.x - m0.x), y: zoomed.y + (m1.y - m0.y) });
      }
      moved = true;
      return;
    }

    pointers.set(event.pointerId, next);
    if (dist(prev, next) > 1) {
      moved = true;
    }
    if (view.scale > MIN_SCALE) {
      apply({ ...view, x: view.x + next.x - prev.x, y: view.y + next.y - prev.y });
    }
  }

  function onUp(event: PointerEvent) {
    const p = pointers.get(event.pointerId);
    pointers.delete(event.pointerId);
    if (!p || event.type === 'pointercancel') {
      lastTap = undefined;
      return;
    }
    if (moved || pointers.size > 0) {
      lastTap = undefined;
      return;
    }
    const now = Date.now();
    if (
      lastTap &&
      now - lastTap.time < DOUBLE_TAP_MS &&
      Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < TAP_SLOP_PX
    ) {
      lastTap = undefined;
      if (view.scale > MIN_SCALE) {
        apply(IDENTITY, true);
      } else {
        const c = local(p);
        apply(zoomAbout(view, DOUBLE_TAP_SCALE, c.x, c.y), true);
      }
    } else {
      lastTap = { ...p, time: now };
    }
  }

  // A finger that lifts without reaching us (the OS took the gesture, capture failed) must not stay
  // tracked, or every later one-finger drag would look like a pinch.
  function forget(event: PointerEvent) {
    pointers.delete(event.pointerId);
  }

  // The container changed size (rotation, window resize): keep the zoom, but re-fit the pan to it.
  // Not a window `resize`, which also fires when the mobile toolbar collapses mid-gesture.
  const observer =
    typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(() => apply(view));
  observer?.observe(node);

  node.dataset.scale = MIN_SCALE.toFixed(2);
  node.addEventListener('pointerdown', onDown);
  node.addEventListener('pointermove', onMove);
  node.addEventListener('pointerup', onUp);
  node.addEventListener('pointercancel', onUp);
  window.addEventListener('pointerup', forget);
  window.addEventListener('pointercancel', forget);

  return {
    destroy() {
      node.removeEventListener('pointerdown', onDown);
      node.removeEventListener('pointermove', onMove);
      node.removeEventListener('pointerup', onUp);
      node.removeEventListener('pointercancel', onUp);
      window.removeEventListener('pointerup', forget);
      window.removeEventListener('pointercancel', forget);
      observer?.disconnect();
    },
  };
}
