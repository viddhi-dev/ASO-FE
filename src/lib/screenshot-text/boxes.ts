// OCR boxes come in pixels of the stored image; the card shows the image at any size. Boxes are drawn in percent
// of the image, so the overlay follows the rendered size without measuring it.
import type { ScreenshotLine } from '@/types/screenshotText';

export interface PercentBox {
  /** Percent of the image width / height, clamped to the image. */
  left: number;
  top: number;
  width: number;
  height: number;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const round = (value: number) => Math.round(value * 1000) / 1000;

/**
 * A box `[x, y, w, h]` in image pixels as percent of an image of `imageWidth` x `imageHeight`. Parts outside the
 * image are cut off; a box fully outside, or an image without a size, gives null.
 */
export function boxToPercent(box: ScreenshotLine['box'], imageWidth: number, imageHeight: number): PercentBox | null {
  if (!(imageWidth > 0 && imageHeight > 0)) return null;
  const [x, y, w, h] = box;
  const x1 = clamp(x, 0, imageWidth);
  const y1 = clamp(y, 0, imageHeight);
  const x2 = clamp(x + Math.max(0, w), 0, imageWidth);
  const y2 = clamp(y + Math.max(0, h), 0, imageHeight);
  if (x2 <= x1 || y2 <= y1) return null;
  return {
    left: round((x1 / imageWidth) * 100),
    top: round((y1 / imageHeight) * 100),
    width: round(((x2 - x1) / imageWidth) * 100),
    height: round(((y2 - y1) / imageHeight) * 100),
  };
}

/** Scales a pixel box from one image size to another (for example to a rendered size in CSS pixels). */
export function scaleBox(
  box: ScreenshotLine['box'],
  from: { width: number; height: number },
  to: { width: number; height: number },
): [number, number, number, number] | null {
  const percent = boxToPercent(box, from.width, from.height);
  if (!percent) return null;
  return [(percent.left / 100) * to.width, (percent.top / 100) * to.height, (percent.width / 100) * to.width, (percent.height / 100) * to.height];
}
