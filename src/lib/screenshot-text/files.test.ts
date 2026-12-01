import { describe, expect, it } from 'vitest';
import { checkImageHeader, checkScreenshotFile, FILE_CHECK_MESSAGES, readImageHeader } from './files';

const u32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));

/** PNG signature + IHDR (+ optional acTL chunk before IDAT). */
function png(width: number, height: number, animated = false): Uint8Array<ArrayBuffer> {
  const ihdr = [...u32(13), ...ascii('IHDR'), ...u32(width), ...u32(height), 8, 2, 0, 0, 0, ...u32(0)];
  const actl = animated ? [...u32(8), ...ascii('acTL'), ...u32(2), ...u32(0), ...u32(0)] : [];
  const idat = [...u32(0), ...ascii('IDAT'), ...u32(0)];
  return new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...ihdr, ...actl, ...idat]);
}

/** JPEG SOI, an APP0 segment, then SOF0 with the size. */
function jpeg(width: number, height: number): Uint8Array<ArrayBuffer> {
  const app0 = [0xff, 0xe0, 0, 16, ...ascii('JFIF'), 0, 1, 1, 0, 0, 1, 0, 1, 0, 0];
  const sof = [0xff, 0xc0, 0, 17, 8, height >> 8, height & 255, width >> 8, width & 255, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1];
  return new Uint8Array([0xff, 0xd8, ...app0, ...sof, 0xff, 0xd9]);
}

function webpVp8x(width: number, height: number, animated: boolean): Uint8Array<ArrayBuffer> {
  const le24 = (n: number) => [n & 255, (n >> 8) & 255, (n >> 16) & 255];
  return new Uint8Array([...ascii('RIFF'), 0, 0, 0, 0, ...ascii('WEBP'), ...ascii('VP8X'), 10, 0, 0, 0, animated ? 0x02 : 0, 0, 0, 0, ...le24(width - 1), ...le24(height - 1)]);
}

describe('readImageHeader', () => {
  it('reads PNG, JPEG and WebP sizes from the header', () => {
    expect(readImageHeader(png(1290, 2796))).toEqual({ kind: 'png', width: 1290, height: 2796, animated: false });
    expect(readImageHeader(jpeg(1242, 2688))).toEqual({ kind: 'jpeg', width: 1242, height: 2688, animated: false });
    expect(readImageHeader(webpVp8x(1080, 1920, false))).toEqual({ kind: 'webp', width: 1080, height: 1920, animated: false });
  });

  it('detects animated PNG and WebP', () => {
    expect(readImageHeader(png(1290, 2796, true))?.animated).toBe(true);
    expect(readImageHeader(webpVp8x(1080, 1920, true))?.animated).toBe(true);
  });

  it('returns null for other files, whatever their name says', () => {
    expect(readImageHeader(new Uint8Array(ascii('GIF89a......')))).toBeNull();
    expect(readImageHeader(new Uint8Array(ascii('%PDF-1.7')))).toBeNull();
    expect(readImageHeader(new Uint8Array([]))).toBeNull();
  });
});

describe('checkImageHeader', () => {
  it('enforces 200..8000 px per side and the 40 MP guard', () => {
    expect(checkImageHeader(readImageHeader(png(199, 2796)))).toMatchObject({ ok: false, error: 'tooSmall' });
    expect(checkImageHeader(readImageHeader(png(8001, 1000)))).toMatchObject({ ok: false, error: 'tooLarge' });
    expect(checkImageHeader(readImageHeader(png(8000, 6000)))).toMatchObject({ ok: false, error: 'tooLarge' });
    expect(checkImageHeader(readImageHeader(png(200, 8000)))).toMatchObject({ ok: true });
  });

  it('lets the server decide when the header has no size', () => {
    expect(checkImageHeader({ kind: 'jpeg', width: null, height: null, animated: false })).toMatchObject({ ok: true });
  });
});

describe('checkScreenshotFile', () => {
  it('accepts a real-looking screenshot', async () => {
    await expect(checkScreenshotFile(new File([png(1290, 2796)], 'a.png', { type: 'image/png' }))).resolves.toMatchObject({ ok: true });
  });

  it('checks the size before reading the file', async () => {
    const big = new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'big.png', { type: 'image/png' });
    await expect(checkScreenshotFile(big)).resolves.toEqual({ ok: false, error: 'tooBig', message: FILE_CHECK_MESSAGES.tooBig });
    await expect(checkScreenshotFile(new File([], 'empty.png'))).resolves.toMatchObject({ ok: false, error: 'empty' });
  });

  it('checks the type by magic bytes, not by name or MIME type', async () => {
    const fake = new File([new Uint8Array(ascii('GIF89a1234567890'))], 'shot.png', { type: 'image/png' });
    await expect(checkScreenshotFile(fake)).resolves.toMatchObject({ ok: false, error: 'type', message: 'Not a PNG, JPEG or WebP image.' });
  });
});
