'use client';

import { useRef } from 'react';
import { useDropzone } from 'react-dropzone';
import { CircleCheck, ImageUp, LoaderCircle, RotateCcw, Trash2, TriangleAlert } from 'lucide-react';
import { ACCEPTED_IMAGE_TYPES, SCREENSHOT_LIMITS } from '@/lib/screenshot-text/constants';
import { COPY } from '@/lib/screenshot-text/content';
import type { UploadItem } from '@/lib/screenshot-text/uploads';
import { Button } from '../ui';

// Only filters the file picker. Dropped files are not filtered here: each one is listed, and a wrong type gets
// its own error from the client check, in the order the user dropped them.
const ACCEPT_ATTR = Object.entries(ACCEPTED_IMAGE_TYPES).flatMap(([type, extensions]) => [type, ...extensions]).join(',');
const MIB = 1024 * 1024;
const formatSize = (bytes: number) => (bytes >= MIB ? `${(bytes / MIB).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

const STATUS_TEXT: Readonly<Record<UploadItem['status'], string>> = {
  checking: 'Checking…',
  queued: 'Waiting…',
  uploading: 'Uploading',
  done: 'Uploaded',
  error: 'Not uploaded',
};

function UploadRow({
  item,
  position,
  onRemove,
  onRetry,
  removeRef,
}: {
  item: UploadItem;
  position: number;
  onRemove: () => void;
  onRetry: () => void;
  removeRef: (button: HTMLButtonElement | null) => void;
}) {
  const percent = Math.round(item.progress * 100);
  const statusId = `${item.id}-status`;
  return (
    <li className="flex items-center gap-3 rounded-lg border border-stroke-subtle bg-white p-2" data-testid="upload-item" data-status={item.status}>
      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-surface-subtle text-xs font-medium text-fg-3 tabular-nums" aria-hidden>
        {position}
      </span>
      {item.previewUrl ? (
        // A local blob: preview of the picked file.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.previewUrl} alt="" className="h-14 w-8 shrink-0 rounded border border-stroke-subtle object-cover" />
      ) : (
        <span className="grid h-14 w-8 shrink-0 place-items-center rounded border border-stroke-subtle bg-surface-subtle" aria-hidden>
          <ImageUp className="size-4 text-fg-3" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-fg" title={item.name}>
          {item.name}
        </p>
        <p id={statusId} className={`flex items-center gap-1.5 text-xs ${item.status === 'error' ? 'text-red-700' : 'text-fg-3'}`}>
          {item.status === 'done' && <CircleCheck className="size-3.5 text-emerald-600" aria-hidden />}
          {item.status === 'error' && <TriangleAlert className="size-3.5" aria-hidden />}
          {(item.status === 'checking' || item.status === 'queued') && <LoaderCircle className="size-3.5 animate-spin" aria-hidden />}
          <span className="min-w-0 break-words">
            {item.status === 'error' ? item.error : item.status === 'uploading' ? `${STATUS_TEXT.uploading} ${percent}%` : STATUS_TEXT[item.status]}
            {item.status !== 'error' && ` · ${formatSize(item.size)}`}
          </span>
        </p>
        {item.status === 'uploading' && (
          <div
            role="progressbar"
            aria-label={`Uploading ${item.name}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className="mt-1 h-1 overflow-hidden rounded-full bg-surface-subtle"
          >
            <div className="h-full bg-accent transition-[width]" style={{ width: `${percent}%` }} />
          </div>
        )}
      </div>
      {item.status === 'error' && (
        <Button variant="ghost" size="sm" className="w-8 px-0!" aria-label={`Retry ${item.name}`} title="Retry" icon={<RotateCcw className="size-4" aria-hidden />} onClick={onRetry} />
      )}
      <Button
        ref={removeRef}
        variant="ghost"
        size="sm"
        className="w-8 px-0!"
        aria-label={`Remove ${item.name}`}
        title="Remove"
        icon={<Trash2 className="size-4" aria-hidden />}
        onClick={onRemove}
      />
    </li>
  );
}

/**
 * Upload tab: a drop zone (drag and drop, click or keyboard opens the file picker) and the list of files with
 * thumbnails, per-file progress, errors, retry and remove. Uploading starts as soon as a file is added.
 */
export function UploadPanel({
  items,
  onAdd,
  onRemove,
  onRetry,
  notice,
  announcement,
}: {
  items: readonly UploadItem[];
  onAdd: (files: File[]) => void;
  onRemove: (id: string) => void;
  onRetry: (id: string) => void;
  /** A message about the last add (for example files over the limit), shown under the drop zone. */
  notice: string | null;
  /** What screen readers hear about the list (adds, then each batch's upload results); see useAnnouncer. */
  announcement: string;
}) {
  const full = items.length >= SCREENSHOT_LIMITS.maxFiles;
  const removeButtons = useRef(new Map<string, HTMLButtonElement>());
  const chooseButton = useRef<HTMLButtonElement>(null);

  // Removing a row unmounts its focused button: move focus to the next row's Remove button (or the previous
  // row's, or "Choose files" when the list is empty) first, so keyboard users stay in the list.
  const remove = (id: string) => {
    const index = items.findIndex((item) => item.id === id);
    const neighbour = items[index + 1] ?? items[index - 1];
    const target = neighbour ? removeButtons.current.get(neighbour.id) : chooseButton.current;
    target?.focus();
    onRemove(id);
  };
  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    multiple: true,
    noClick: true,
    noKeyboard: true,
    disabled: full,
    onDrop: (accepted, rejected) => onAdd([...accepted, ...rejected.map((r) => r.file)]),
  });

  return (
    <div className="space-y-4">
      <div
        {...getRootProps({
          className: `flex flex-col items-center gap-3 rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors ${
            isDragActive ? 'border-accent bg-accent-soft' : 'border-stroke bg-page-alt'
          }`,
        })}
        data-testid="dropzone"
      >
        <input {...getInputProps({ accept: ACCEPT_ATTR, 'aria-label': 'Screenshot files' })} data-testid="file-input" />
        <ImageUp className="size-8 text-fg-3" aria-hidden />
        <div>
          <p className="text-sm font-medium text-fg">{isDragActive ? 'Drop the screenshots here' : COPY.dropzoneTitle}</p>
          <p className="mt-1 text-xs text-fg-3">{COPY.dropzoneHint}</p>
        </div>
        <Button ref={chooseButton} variant="secondary" size="sm" onClick={open} disabled={full}>
          {COPY.chooseFiles}
        </Button>
        <p className="text-xs text-caption tabular-nums">
          {items.length} / {SCREENSHOT_LIMITS.maxFiles} screenshots
        </p>
      </div>
      {notice && (
        <p className="text-xs text-fg-3" data-testid="upload-notice">
          {notice}
        </p>
      )}
      {/* Always mounted (an element added together with its text is often not announced). */}
      <p role="status" aria-live="polite" className="sr-only" data-testid="upload-announcement">
        {announcement}
      </p>
      {items.length > 0 && (
        <ol className="grid gap-2 sm:grid-cols-2" aria-label="Screenshots to read">
          {items.map((item, i) => (
            <UploadRow
              key={item.id}
              item={item}
              position={i + 1}
              onRemove={() => remove(item.id)}
              onRetry={() => onRetry(item.id)}
              removeRef={(button) => {
                if (button) removeButtons.current.set(item.id, button);
                else removeButtons.current.delete(item.id);
              }}
            />
          ))}
        </ol>
      )}
    </div>
  );
}
