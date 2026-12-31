import { describe, expect, it } from 'vitest';
import { clampView, MAX_SCALE, MIN_SCALE, zoomAbout, type View } from '../../src/lib/pinchZoom';

const container = { width: 400, height: 600 };
// A landscape photo fitted into a portrait container: full width, letterboxed top and bottom.
const content = { width: 400, height: 300 };

/** Where a point of the image (relative to its centre, at scale 1) ends up on screen. */
const project = (v: View, px: number, py: number) => ({
  x: v.scale * px + v.x,
  y: v.scale * py + v.y,
});

describe('zoomAbout', () => {
  it('keeps the focal point fixed', () => {
    const start: View = { scale: 2, x: 30, y: -20 };
    const focal = { x: 80, y: 50 };
    // The image point that sits under the focal point before zooming.
    const p = { x: (focal.x - start.x) / start.scale, y: (focal.y - start.y) / start.scale };
    const next = zoomAbout(start, 1.5, focal.x, focal.y);
    expect(next.scale).toBeCloseTo(3);
    const after = project(next, p.x, p.y);
    expect(after.x).toBeCloseTo(focal.x);
    expect(after.y).toBeCloseTo(focal.y);
  });

  it('never zooms out past the fitted size', () => {
    const next = zoomAbout({ scale: MIN_SCALE, x: 0, y: 0 }, 0.5, 40, 40);
    expect(next).toEqual({ scale: MIN_SCALE, x: 0, y: 0 });
  });

  it('stops at the maximum and keeps the focal point fixed there', () => {
    const next = zoomAbout({ scale: 4, x: 0, y: 0 }, 10, 100, 0);
    expect(next.scale).toBe(MAX_SCALE);
    expect(project(next, 100 / 4, 0).x).toBeCloseTo(100);
  });
});

describe('clampView', () => {
  it('pins the image to the centre at the fitted size', () => {
    expect(clampView({ scale: 1, x: 50, y: -50 }, container, content)).toEqual({
      scale: 1,
      x: 0,
      y: 0,
    });
  });

  it('limits the scale to its range', () => {
    expect(clampView({ scale: 0, x: 0, y: 0 }, container, content).scale).toBe(MIN_SCALE);
    expect(clampView({ scale: 99, x: 0, y: 0 }, container, content).scale).toBe(MAX_SCALE);
  });

  it('keeps the image edges outside the container edges when zoomed', () => {
    // At 2x the image is 800 wide in a 400 container: 200px of pan each way. It is 600 tall in a
    // 600 container, so no vertical pan.
    const v = clampView({ scale: 2, x: 999, y: 999 }, container, content);
    expect(v).toEqual({ scale: 2, x: 200, y: 0 });
    expect(clampView({ scale: 2, x: -999, y: -999 }, container, content)).toEqual({
      scale: 2,
      x: -200,
      y: 0,
    });
  });

  it('leaves a pan inside the limits alone', () => {
    expect(clampView({ scale: 3, x: 100, y: 40 }, container, content)).toEqual({
      scale: 3,
      x: 100,
      y: 40,
    });
  });
});
