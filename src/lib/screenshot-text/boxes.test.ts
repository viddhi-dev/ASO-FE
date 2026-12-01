import { describe, expect, it } from 'vitest';
import { boxToPercent, scaleBox } from './boxes';

describe('boxToPercent', () => {
  it('turns a pixel box into percent of the image', () => {
    expect(boxToPercent([129, 280, 645, 140], 1290, 2800)).toEqual({ left: 10, top: 10, width: 50, height: 5 });
  });

  it('cuts off the parts outside the image', () => {
    expect(boxToPercent([-100, -50, 300, 100], 1000, 1000)).toEqual({ left: 0, top: 0, width: 20, height: 5 });
    expect(boxToPercent([900, 950, 300, 100], 1000, 1000)).toEqual({ left: 90, top: 95, width: 10, height: 5 });
  });

  it('gives null for a box fully outside, an empty box or an image without a size', () => {
    expect(boxToPercent([1200, 10, 50, 50], 1000, 1000)).toBeNull();
    expect(boxToPercent([10, 10, 0, 50], 1000, 1000)).toBeNull();
    expect(boxToPercent([10, 10, 50, 50], 0, 0)).toBeNull();
  });
});

describe('scaleBox', () => {
  it('scales a box to the rendered size of the image', () => {
    const scaled = scaleBox([129, 280, 645, 140], { width: 1290, height: 2800 }, { width: 300, height: 651 });
    expect(scaled).not.toBeNull();
    [30, 65.1, 150, 32.55].forEach((expected, i) => expect(scaled?.[i]).toBeCloseTo(expected, 6));
  });

  it('keeps null for a box it cannot place', () => {
    expect(scaleBox([2000, 0, 10, 10], { width: 1290, height: 2800 }, { width: 300, height: 651 })).toBeNull();
  });
});
