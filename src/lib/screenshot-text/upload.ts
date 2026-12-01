// POST /api/v1/screenshots/uploads with XMLHttpRequest: fetch() cannot report upload progress.
// One file per request (plan decision 17); the API checks, cleans and stores it, then returns its uploadId.
import { ApiError, parseRetryAfter, type ApiErrorBody } from '@/lib/api';
import type { ScreenshotUploadResponse } from '@/types/screenshotText';

export const UPLOADS_PATH = '/api/v1/screenshots/uploads';
/** Multipart field the API reads the file from. */
export const UPLOAD_FIELD = 'file';

/** Thrown (rejected) when the caller aborted the upload; not an error to show. */
export class UploadAbortedError extends Error {
  constructor() {
    super('Upload cancelled');
    this.name = 'UploadAbortedError';
  }
}

export interface UploadHandle {
  promise: Promise<ScreenshotUploadResponse>;
  abort: () => void;
}

function parseBody(xhr: XMLHttpRequest): unknown {
  try {
    return JSON.parse(xhr.responseText) as unknown;
  } catch {
    return null;
  }
}

function errorFrom(xhr: XMLHttpRequest): ApiError {
  const error = (parseBody(xhr) as ApiErrorBody | null)?.error;
  const { code, message, ...details } = error ?? ({} as Partial<ApiErrorBody['error']>);
  return new ApiError(
    xhr.status,
    code ?? (xhr.status === 413 ? 'PAYLOAD_TOO_LARGE' : 'HTTP_ERROR'),
    message ?? `Upload failed (${xhr.status})`,
    details,
    parseRetryAfter(xhr.getResponseHeader('Retry-After')),
  );
}

/**
 * Uploads one screenshot. `onProgress` gets the sent fraction (0..1) of the request body. `abort()` cancels it;
 * the promise then rejects with UploadAbortedError. A network failure rejects with a plain Error, an HTTP error
 * with ApiError (same shape as lib/api.ts).
 */
export function uploadScreenshot(file: Blob, fileName: string, onProgress?: (fraction: number) => void): UploadHandle {
  const xhr = new XMLHttpRequest();
  const promise = new Promise<ScreenshotUploadResponse>((resolve, reject) => {
    xhr.open('POST', UPLOADS_PATH);
    xhr.setRequestHeader('Accept', 'application/json');
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && e.total > 0) onProgress?.(Math.min(1, e.loaded / e.total));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        const body = parseBody(xhr);
        if (body && typeof body === 'object' && 'uploadId' in body) {
          onProgress?.(1);
          resolve(body as ScreenshotUploadResponse);
        } else {
          reject(new ApiError(xhr.status, 'INVALID_RESPONSE', 'The server sent an unexpected answer.'));
        }
        return;
      }
      reject(errorFrom(xhr));
    };
    xhr.onerror = () => reject(new Error('Network error'));
    xhr.ontimeout = () => reject(new Error('Network timeout'));
    xhr.onabort = () => reject(new UploadAbortedError());
    const form = new FormData();
    form.append(UPLOAD_FIELD, file, fileName);
    xhr.send(form);
  });
  return { promise, abort: () => xhr.abort() };
}
