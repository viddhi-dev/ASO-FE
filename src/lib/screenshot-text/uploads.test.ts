import { describe, expect, it, vi } from 'vitest';
import { UPLOAD_RESPONSE } from '@/test/fixtures/screenshotText';
import type { FileCheck } from './files';
import type { UploadHandle } from './upload';
import { UploadAbortedError } from './upload';
import { createUploadQueue, uploadSummary, type UploadItem } from './uploads';

const OK: FileCheck = { ok: true, header: { kind: 'png', width: 1290, height: 2796, animated: false } };
const file = (name: string) => new File([new Uint8Array([1])], name, { type: 'image/png' });
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

/** An upload double the test resolves, rejects or aborts by hand. */
function controlledUpload() {
  const calls: { name: string; resolve: (n: number) => void; reject: (e: unknown) => void; progress: (f: number) => void; aborted: boolean }[] = [];
  const upload = vi.fn((_file: Blob, name: string, onProgress?: (fraction: number) => void): UploadHandle => {
    let resolveFn: (n: number) => void = () => undefined;
    let rejectFn: (e: unknown) => void = () => undefined;
    const promise = new Promise<ReturnType<typeof UPLOAD_RESPONSE>>((resolve, reject) => {
      resolveFn = (n) => resolve(UPLOAD_RESPONSE(n));
      rejectFn = reject;
    });
    const call = { name, resolve: resolveFn, reject: rejectFn, progress: (f: number) => onProgress?.(f), aborted: false };
    calls.push(call);
    return {
      promise,
      abort: () => {
        call.aborted = true;
        rejectFn(new UploadAbortedError());
      },
    };
  });
  return { upload, calls };
}

describe('createUploadQueue', () => {
  it('checks each file, then runs at most 3 uploads at a time, in order', async () => {
    const { upload, calls } = controlledUpload();
    const queue = createUploadQueue({ upload, check: async () => OK });
    const result = queue.add(['1.png', '2.png', '3.png', '4.png', '5.png'].map(file));
    expect(result).toEqual({ added: 5, overLimit: 0 });
    expect(queue.getItems().every((i) => i.status === 'checking')).toBe(true);

    await flush();
    expect(calls.map((c) => c.name)).toEqual(['1.png', '2.png', '3.png']);
    expect(queue.getItems().map((i) => i.status)).toEqual(['uploading', 'uploading', 'uploading', 'queued', 'queued']);

    calls[0].progress(0.5);
    expect(queue.getItems()[0].progress).toBe(0.5);
    calls[0].resolve(1);
    await flush();
    expect(queue.getItems()[0]).toMatchObject({ status: 'done', progress: 1, result: UPLOAD_RESPONSE(1) });
    expect(calls.map((c) => c.name)).toEqual(['1.png', '2.png', '3.png', '4.png']);
  });

  it('refuses files over the 10-file limit', () => {
    const { upload } = controlledUpload();
    const queue = createUploadQueue({ upload, check: async () => OK, maxFiles: 2 });
    expect(queue.add(['1.png', '2.png', '3.png'].map(file))).toEqual({ added: 2, overLimit: 1 });
    expect(queue.add([file('4.png')])).toEqual({ added: 0, overLimit: 1 });
  });

  it('marks a file that fails the client check with its message and never uploads it', async () => {
    const { upload } = controlledUpload();
    const queue = createUploadQueue({ upload, check: async () => ({ ok: false, error: 'type', message: 'Not a PNG, JPEG or WebP image.' }) });
    queue.add([file('notes.txt')]);
    await flush();
    expect(queue.getItems()[0]).toMatchObject({ status: 'error', error: 'Not a PNG, JPEG or WebP image.' });
    expect(upload).not.toHaveBeenCalled();
  });

  it('shows the API error per file, and retry sends it again', async () => {
    const { upload, calls } = controlledUpload();
    const queue = createUploadQueue({ upload, check: async () => OK });
    queue.add([file('big.png')]);
    await flush();
    const { ApiError } = await import('@/lib/api');
    calls[0].reject(new ApiError(413, 'PAYLOAD_TOO_LARGE', 'too big'));
    await flush();
    expect(queue.getItems()[0]).toMatchObject({ status: 'error', error: 'The image is larger than 10 MB.' });

    queue.retry(queue.getItems()[0].id);
    expect(calls).toHaveLength(2);
    expect(queue.getItems()[0].status).toBe('uploading');
  });

  it('remove() aborts a running upload and starts the next one', async () => {
    const { upload, calls } = controlledUpload();
    const queue = createUploadQueue({ upload, check: async () => OK, concurrency: 1 });
    queue.add([file('1.png'), file('2.png')]);
    await flush();
    expect(calls).toHaveLength(1);

    queue.remove(queue.getItems()[0].id);
    await flush();
    expect(calls[0].aborted).toBe(true);
    expect(queue.getItems().map((i) => i.name)).toEqual(['2.png']);
    expect(queue.getItems()[0].status).toBe('uploading');
    expect(calls[1].name).toBe('2.png');
  });

  it('notifies subscribers on every change and clear() empties the list', async () => {
    const { upload } = controlledUpload();
    const queue = createUploadQueue({ upload, check: async () => OK });
    const listener = vi.fn();
    queue.subscribe(listener);
    queue.add([file('1.png')]);
    await flush();
    expect(listener).toHaveBeenCalled();
    queue.clear();
    expect(queue.getItems()).toEqual([]);
  });
});

describe('uploadSummary', () => {
  const item = (name: string, status: UploadItem['status'], error?: string): UploadItem => ({
    id: name,
    file: new File(['x'], name),
    name,
    size: 1,
    previewUrl: null,
    status,
    progress: status === 'done' ? 1 : 0,
    error,
  });

  it('says how many were uploaded', () => {
    expect(uploadSummary([item('a.png', 'done'), item('b.png', 'done')])).toBe('2 screenshots uploaded.');
    expect(uploadSummary([item('a.png', 'done')])).toBe('1 screenshot uploaded.');
  });

  it('names each file that was not uploaded, with its reason', () => {
    expect(
      uploadSummary([item('a.png', 'done'), item('shot.pdf', 'error', 'Not a PNG, JPEG or WebP image.'), item('big.png', 'error', 'The image is larger than 10 MB.')]),
    ).toBe('1 screenshot uploaded, 2 not uploaded. shot.pdf: Not a PNG, JPEG or WebP image. big.png: The image is larger than 10 MB.');
  });
});
