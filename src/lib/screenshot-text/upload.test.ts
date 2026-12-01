import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api';
import { installFakeXhr, type FakeXhr } from '@/test/fakeXhr';
import { UPLOAD_RESPONSE } from '@/test/fixtures/screenshotText';
import { UPLOAD_FIELD, UPLOADS_PATH, uploadScreenshot, UploadAbortedError } from './upload';

let Xhr: typeof FakeXhr;
const file = () => new File([new Uint8Array([1, 2, 3])], 'shot.png', { type: 'image/png' });

beforeEach(() => {
  Xhr = installFakeXhr();
});

describe('uploadScreenshot', () => {
  it('posts one file as multipart field "file" and reports progress', async () => {
    const onProgress = vi.fn();
    const { promise } = uploadScreenshot(file(), 'shot.png', onProgress);
    const xhr = Xhr.instances[0];
    expect(xhr.method).toBe('POST');
    expect(xhr.url).toBe(UPLOADS_PATH);
    expect((xhr.body as FormData).get(UPLOAD_FIELD)).toBeInstanceOf(File);

    xhr.progress(50, 200);
    xhr.progress(200, 200);
    xhr.respond(201, UPLOAD_RESPONSE(1));

    await expect(promise).resolves.toEqual(UPLOAD_RESPONSE(1));
    expect(onProgress.mock.calls.map(([fraction]) => fraction)).toEqual([0.25, 1, 1]);
  });

  it('rejects with ApiError from the error envelope, with Retry-After on a 429', async () => {
    const { promise } = uploadScreenshot(file(), 'shot.png');
    Xhr.instances[0].respond(429, { error: { code: 'RATE_LIMITED', message: 'Too many requests' } }, { 'Retry-After': '42' });
    const error = await promise.catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 429, code: 'RATE_LIMITED', retryAfterSeconds: 42 });
  });

  it('names a bare 413 from a proxy PAYLOAD_TOO_LARGE', async () => {
    const { promise } = uploadScreenshot(file(), 'shot.png');
    Xhr.instances[0].respond(413, '<html>Request Entity Too Large</html>');
    await expect(promise).rejects.toMatchObject({ status: 413, code: 'PAYLOAD_TOO_LARGE' });
  });

  it('keeps 422 details for the caller', async () => {
    const { promise } = uploadScreenshot(file(), 'shot.png');
    const body = { error: { code: 'VALIDATION_ERROR', message: 'Invalid', details: [{ loc: ['body', 'file'], msg: 'Too small', type: 'image_too_small' }] } };
    Xhr.instances[0].respond(422, body);
    await expect(promise).rejects.toMatchObject({ code: 'VALIDATION_ERROR', details: { details: body.error.details } });
  });

  it('abort() cancels the request and rejects with UploadAbortedError', async () => {
    const { promise, abort } = uploadScreenshot(file(), 'shot.png');
    abort();
    expect(Xhr.instances[0].aborted).toBe(true);
    await expect(promise).rejects.toBeInstanceOf(UploadAbortedError);
  });

  it('rejects with a plain Error on a network failure', async () => {
    const { promise } = uploadScreenshot(file(), 'shot.png');
    Xhr.instances[0].fail();
    const error = await promise.catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(ApiError);
  });
});
