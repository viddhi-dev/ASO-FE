// Client-side checks of a picked screenshot before it is uploaded: the type by magic bytes, the file size, and
// the pixel size read from the image header (no decoding). Only for fast feedback; the API checks everything again.
import { MAX_IMAGE_PIXELS, SCREENSHOT_LIMITS } from './constants';

export type ImageKind = 'png' | 'jpeg' | 'webp';

export interface ImageHeader {
  kind: ImageKind;
  /** Null when the header does not say (a truncated or unusual file); the API then decides. */
  width: number | null;
  height: number | null;
  animated: boolean;
}

export type FileCheckError = 'type' | 'tooBig' | 'empty' | 'tooSmall' | 'tooLarge' | 'animated';

export type FileCheck = { ok: true; header: ImageHeader } | { ok: false; error: FileCheckError; message: string };

/** Bytes read from the start of a file: enough for PNG and WebP headers and most JPEG SOF markers. */
export const HEADER_BYTES = 256 * 1024;

const MIB = 1024 * 1024;
const formatMib = (bytes: number) => `${Math.round((bytes / MIB) * 10) / 10} MB`;

export const FILE_CHECK_MESSAGES = {
  type: 'Not a PNG, JPEG or WebP image.',
  tooBig: `Larger than ${formatMib(SCREENSHOT_LIMITS.maxFileBytes)}.`,
  empty: 'The file is empty.',
  tooSmall: `Too small: each side needs at least ${SCREENSHOT_LIMITS.minSidePx} px.`,
  tooLarge: `Too large: each side can be at most ${SCREENSHOT_LIMITS.maxSidePx.toLocaleString('en-US')} px.`,
  animated: 'Animated images are not supported. Upload a still screenshot.',
} as const satisfies Record<FileCheckError, string>;

const startsWith = (bytes: Uint8Array, signature: readonly number[], offset = 0) => signature.every((b, i) => bytes[offset + i] === b);
const ascii = (bytes: Uint8Array, offset: number, length: number) => String.fromCharCode(...bytes.subarray(offset, offset + length));
const u16be = (b: Uint8Array, o: number) => (b[o] << 8) | b[o + 1];
const u32be = (b: Uint8Array, o: number) => ((b[o] << 24) >>> 0) + ((b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]);
const u24le = (b: Uint8Array, o: number) => b[o] | (b[o + 1] << 8) | (b[o + 2] << 16);
const u14le = (b: Uint8Array, o: number) => (b[o] | (b[o + 1] << 8)) & 0x3fff;

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;
const JPEG_SIGNATURE = [0xff, 0xd8, 0xff] as const;

function readPng(b: Uint8Array): ImageHeader {
  const hasIhdr = b.length >= 24 && ascii(b, 12, 4) === 'IHDR';
  // An APNG has an acTL chunk before its first IDAT.
  let animated = false;
  for (let o = 8; o + 8 <= b.length; ) {
    const length = u32be(b, o);
    const type = ascii(b, o + 4, 4);
    if (type === 'acTL') animated = true;
    if (type === 'IDAT' || type === 'IEND') break;
    o += 12 + length;
  }
  return { kind: 'png', width: hasIhdr ? u32be(b, 16) : null, height: hasIhdr ? u32be(b, 20) : null, animated };
}

function readWebp(b: Uint8Array): ImageHeader {
  const chunk = b.length >= 16 ? ascii(b, 12, 4) : '';
  if (chunk === 'VP8X' && b.length >= 30) {
    const animated = (b[20] & 0x02) !== 0;
    return { kind: 'webp', width: u24le(b, 24) + 1, height: u24le(b, 27) + 1, animated };
  }
  if (chunk === 'VP8 ' && b.length >= 30) return { kind: 'webp', width: u14le(b, 26), height: u14le(b, 28), animated: false };
  if (chunk === 'VP8L' && b.length >= 25) {
    const bits = b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24);
    return { kind: 'webp', width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1, animated: false };
  }
  return { kind: 'webp', width: null, height: null, animated: false };
}

// Start-of-frame markers that carry the frame size (SOF0..SOF15 without DHT, JPG and DAC).
const SOF_MARKERS = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);

function readJpeg(b: Uint8Array): ImageHeader {
  for (let o = 2; o + 9 < b.length; ) {
    if (b[o] !== 0xff) return { kind: 'jpeg', width: null, height: null, animated: false };
    const marker = b[o + 1];
    if (marker === 0xff) {
      o += 1; // fill byte
      continue;
    }
    if (SOF_MARKERS.has(marker)) return { kind: 'jpeg', width: u16be(b, o + 7), height: u16be(b, o + 5), animated: false };
    o += 2 + u16be(b, o + 2);
  }
  return { kind: 'jpeg', width: null, height: null, animated: false };
}

/** Image type and size from the first bytes of a file, or null when it is not PNG, JPEG or WebP. */
export function readImageHeader(bytes: Uint8Array): ImageHeader | null {
  if (startsWith(bytes, PNG_SIGNATURE)) return readPng(bytes);
  if (startsWith(bytes, JPEG_SIGNATURE)) return readJpeg(bytes);
  if (bytes.length >= 12 && ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') return readWebp(bytes);
  return null;
}

const fail = (error: FileCheckError): FileCheck => ({ ok: false, error, message: FILE_CHECK_MESSAGES[error] });

/** Checks a header against the API's limits (size checks only when the header gave a size). */
export function checkImageHeader(header: ImageHeader | null): FileCheck {
  if (!header) return fail('type');
  if (header.animated) return fail('animated');
  const { width, height } = header;
  if (width !== null && height !== null) {
    if (Math.min(width, height) < SCREENSHOT_LIMITS.minSidePx) return fail('tooSmall');
    if (Math.max(width, height) > SCREENSHOT_LIMITS.maxSidePx || width * height > MAX_IMAGE_PIXELS) return fail('tooLarge');
  }
  return { ok: true, header };
}

async function readHead(file: Blob): Promise<Uint8Array> {
  const head = file.slice(0, HEADER_BYTES);
  // jsdom and older browsers lack Blob.arrayBuffer(); FileReader works everywhere.
  if (typeof head.arrayBuffer === 'function') return new Uint8Array(await head.arrayBuffer());
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.onerror = () => reject(reader.error ?? new Error('Could not read the file'));
    reader.readAsArrayBuffer(head);
  });
}

/** Full client-side check of one picked file: size first (no read needed), then the header. */
export async function checkScreenshotFile(file: Blob): Promise<FileCheck> {
  if (file.size === 0) return fail('empty');
  if (file.size > SCREENSHOT_LIMITS.maxFileBytes) return fail('tooBig');
  try {
    return checkImageHeader(readImageHeader(await readHead(file)));
  } catch {
    return fail('type');
  }
}
