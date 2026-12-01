// Upload queue for the Upload tab: client-side check, then at most 3 uploads at a time, each with progress,
// abort on remove, and a per-file error. Items keep the order the user added them in (the OCR order).
import { useEffect, useState, useSyncExternalStore } from 'react';
import type { ScreenshotUploadResponse } from '@/types/screenshotText';
import { screenshotErrorMessage } from './api';
import { MAX_PARALLEL_UPLOADS, SCREENSHOT_LIMITS } from './constants';
import { checkScreenshotFile, type FileCheck } from './files';
import { uploadScreenshot, UploadAbortedError, type UploadHandle } from './upload';

export type UploadStatus = 'checking' | 'queued' | 'uploading' | 'done' | 'error';

export interface UploadItem {
  /** Local id (not the server's uploadId). */
  id: string;
  file: File;
  name: string;
  size: number;
  /** Object URL for the thumbnail and the result card; null where object URLs do not exist. */
  previewUrl: string | null;
  status: UploadStatus;
  /** Sent fraction of the upload, 0..1. */
  progress: number;
  result?: ScreenshotUploadResponse;
  error?: string;
}

export interface AddResult {
  added: number;
  /** Files left out because the list was full. */
  overLimit: number;
}

export interface UploadQueueOptions {
  maxFiles?: number;
  concurrency?: number;
  upload?: typeof uploadScreenshot;
  check?: (file: File) => Promise<FileCheck>;
}

let nextId = 1;

const createPreview = (file: File) => (typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : null);
const revokePreview = (item: UploadItem) => {
  if (item.previewUrl && typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(item.previewUrl);
};

/**
 * Framework-free upload queue (a small external store). Every change replaces the item list, so React can read
 * it with useSyncExternalStore.
 */
export function createUploadQueue({
  maxFiles = SCREENSHOT_LIMITS.maxFiles,
  concurrency = MAX_PARALLEL_UPLOADS,
  upload = uploadScreenshot,
  check = checkScreenshotFile,
}: UploadQueueOptions = {}) {
  let items: readonly UploadItem[] = [];
  const handles = new Map<string, UploadHandle>();
  const listeners = new Set<() => void>();

  const commit = (next: readonly UploadItem[]) => {
    items = next;
    listeners.forEach((listener) => listener());
  };

  const patch = (id: string, change: Partial<UploadItem>) => {
    if (!items.some((item) => item.id === id)) return; // removed meanwhile
    commit(items.map((item) => (item.id === id ? { ...item, ...change } : item)));
  };

  function pump() {
    let running = items.filter((item) => item.status === 'uploading').length;
    for (const item of items) {
      if (running >= concurrency) break;
      if (item.status !== 'queued') continue;
      running += 1;
      patch(item.id, { status: 'uploading', progress: 0 });
      const handle = upload(item.file, item.name, (progress) => patch(item.id, { progress }));
      handles.set(item.id, handle);
      handle.promise.then(
        (result) => {
          handles.delete(item.id);
          patch(item.id, { status: 'done', progress: 1, result });
          pump();
        },
        (error: unknown) => {
          handles.delete(item.id);
          if (!(error instanceof UploadAbortedError)) patch(item.id, { status: 'error', error: screenshotErrorMessage(error) });
          pump();
        },
      );
    }
  }

  return {
    getItems: () => items,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    add(files: readonly File[]): AddResult {
      const room = Math.max(0, maxFiles - items.length);
      const accepted = files.slice(0, room);
      const fresh: UploadItem[] = accepted.map((file) => ({
        id: `upload-${nextId++}`,
        file,
        name: file.name || 'screenshot',
        size: file.size,
        previewUrl: createPreview(file),
        status: 'checking',
        progress: 0,
      }));
      commit([...items, ...fresh]);
      for (const item of fresh) {
        void check(item.file).then(
          (result) => {
            patch(item.id, result.ok ? { status: 'queued' } : { status: 'error', error: result.message });
            pump();
          },
          () => patch(item.id, { status: 'error', error: 'The file could not be read.' }),
        );
      }
      return { added: fresh.length, overLimit: files.length - accepted.length };
    },

    remove(id: string) {
      const item = items.find((i) => i.id === id);
      if (!item) return;
      handles.get(id)?.abort();
      handles.delete(id);
      revokePreview(item);
      commit(items.filter((i) => i.id !== id));
      pump();
    },

    /** Sends a failed file again (after a 429 or a network error). */
    retry(id: string) {
      patch(id, { status: 'queued', progress: 0, error: undefined });
      pump();
    },

    clear() {
      for (const handle of handles.values()) handle.abort();
      handles.clear();
      items.forEach(revokePreview);
      commit([]);
    },
  };
}

export type UploadQueue = ReturnType<typeof createUploadQueue>;

/**
 * One sentence about how the uploads ended, for screen readers (the per-row status text is not a live region):
 * "2 screenshots uploaded, 1 not uploaded. shot.pdf: Not a PNG, JPEG or WebP image."
 */
export function uploadSummary(items: readonly UploadItem[]): string {
  const done = items.filter((item) => item.status === 'done').length;
  const failed = items.filter((item) => item.status === 'error');
  const uploaded = `${done} ${done === 1 ? 'screenshot' : 'screenshots'} uploaded`;
  if (!failed.length) return `${uploaded}.`;
  const reasons = failed.map((item) => `${item.name}: ${item.error ?? 'Upload failed.'}`).join(' ');
  return `${uploaded}, ${failed.length} not uploaded. ${reasons}`;
}

/** State and actions of the upload list for one component; uploads stop and previews are freed on unmount. */
export function useScreenshotUploads(options: UploadQueueOptions = {}) {
  const [queue] = useState(() => createUploadQueue(options));
  const items = useSyncExternalStore(queue.subscribe, queue.getItems, queue.getItems);
  useEffect(() => () => queue.clear(), [queue]);

  return {
    items,
    add: queue.add,
    remove: queue.remove,
    retry: queue.retry,
    clear: queue.clear,
    /** Server upload IDs of the finished files, in list order. */
    uploadIds: items.flatMap((item) => (item.status === 'done' && item.result ? [item.result.uploadId] : [])),
    /** Files still being checked, waiting or sending. */
    pending: items.filter((item) => item.status === 'checking' || item.status === 'queued' || item.status === 'uploading').length,
    failed: items.filter((item) => item.status === 'error').length,
  };
}
