import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithQuery } from '@/test/render';
import { installFakeXhr, type FakeXhr } from '@/test/fakeXhr';
import {
  APP_DETAILS,
  APP_NOT_FOUND_BODY,
  JOB_CREATED,
  JOB_ID,
  NO_SCREENSHOTS_BODY,
  JOB_DONE,
  JOB_DONE_UPLOAD,
  JOB_FAILED,
  RATE_LIMITED_BODY,
  SEARCH_RESPONSE,
  STORE_UNAVAILABLE_BODY,
  UPLOAD_RESPONSE,
  PAYLOAD_TOO_LARGE_BODY,
} from '@/test/fixtures/screenshotText';
import { ToastProvider } from '../ToastProvider';
import { ScreenshotTextTool } from './ScreenshotTextTool';

type Answer = { status: number; body: unknown; headers?: Record<string, string> };
type Route = (url: string, init: RequestInit | undefined) => Answer | undefined;

/** Stubs fetch with a router: the first route that answers wins; unknown calls fail the test with a 599. */
function mockApi(...routes: Route[]) {
  const calls: { url: string; method: string; body: unknown }[] = [];
  const mock = vi.fn<typeof fetch>(async (input, init) => {
    const url = String(input);
    calls.push({ url, method: init?.method ?? 'GET', body: init?.body ? JSON.parse(String(init.body)) : null });
    for (const route of routes) {
      const answer = route(url, init);
      if (answer) return new Response(JSON.stringify(answer.body), { status: answer.status, headers: { 'Content-Type': 'application/json', ...answer.headers } });
    }
    return new Response(JSON.stringify({ error: { code: 'UNMOCKED', message: url } }), { status: 599 });
  });
  vi.stubGlobal('fetch', mock);
  return calls;
}

const on =
  (method: string, path: string, answer: Answer | (() => Answer)): Route =>
  (url, init) =>
    (init?.method ?? 'GET') === method && url.startsWith(path) ? (typeof answer === 'function' ? answer() : answer) : undefined;

const searchOk = on('GET', '/api/v1/apps/search', { status: 200, body: SEARCH_RESPONSE });
const resolveOk = on('POST', '/api/v1/apps/resolve', { status: 200, body: APP_DETAILS });
const jobCreated = on('POST', '/api/v1/screenshots/jobs', { status: 202, body: JOB_CREATED });

/** A minimal PNG header (1290 x 2796) that passes the client-side check. */
function pngFile(name: string) {
  const u32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
  const bytes = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...u32(13), 0x49, 0x48, 0x44, 0x52, ...u32(1290), ...u32(2796), 8, 2, 0, 0, 0];
  return new File([new Uint8Array(bytes)], name, { type: 'image/png' });
}

function renderTool() {
  return renderWithQuery(
    <ToastProvider>
      <ScreenshotTextTool />
    </ToastProvider>,
  );
}

const searchBox = () => screen.getByRole('combobox', { name: 'App name or store link' });
const extractButton = () => screen.getByRole('button', { name: 'Extract text' });

describe('ScreenshotTextTool: Find app', () => {
  it('searches, picks an app, reads its iPhone screenshots and shows the report', async () => {
    const user = userEvent.setup();
    const calls = mockApi(searchOk, resolveOk, jobCreated, on('GET', '/api/v1/screenshots/jobs/', { status: 200, body: JOB_DONE }));
    renderTool();

    expect(screen.getByRole('tab', { name: /Find app/ })).toHaveAttribute('aria-selected', 'true');
    await user.type(searchBox(), 'habit');
    const option = await screen.findByRole('option', { name: /Habit Garden: Daily Tracker/ });
    expect(calls.filter((c) => c.url.startsWith('/api/v1/apps/search'))).toHaveLength(1);
    await user.click(option);

    const picked = await screen.findByTestId('picked-app');
    expect(within(picked).getByText('Habit Garden: Daily Tracker')).toBeVisible();
    expect(within(picked).getByRole('radio', { name: /iPhone/ })).toBeChecked();
    expect(within(picked).getAllByRole('img', { name: /^Screenshot \d$/ })).toHaveLength(3);
    expect(calls.find((c) => c.url === '/api/v1/apps/resolve')?.body).toEqual({ input: '1234567890', store: 'appStore', country: 'us', lang: 'en' });

    await user.click(extractButton());
    await screen.findByRole('heading', { name: 'Results' }, { timeout: 4000 });
    expect(calls.find((c) => c.url === '/api/v1/screenshots/jobs')?.body).toEqual({
      source: 'app',
      store: 'appStore',
      appId: '1234567890',
      country: 'us',
      device: 'iphone',
      language: 'en',
      targetKeywords: [],
    });
    expect(screen.getByTestId('headline-1')).toHaveTextContent('Build better habits');
    expect(screen.getByTestId('stat-withCaption')).toHaveTextContent('2');
  });

  it('resolves a pasted store link directly, without a search', async () => {
    const user = userEvent.setup();
    const calls = mockApi(searchOk, resolveOk);
    renderTool();
    const link = 'https://apps.apple.com/gb/app/habit-garden/id1234567890';
    await user.click(searchBox());
    await user.paste(link);

    await screen.findByTestId('picked-app');
    expect(calls.some((c) => c.url.startsWith('/api/v1/apps/search'))).toBe(false);
    expect(calls.find((c) => c.url === '/api/v1/apps/resolve')?.body).toEqual({ input: link, store: 'appStore', country: 'gb', lang: 'en' });
  });

  it('refuses a link from another site without calling the API', async () => {
    const user = userEvent.setup();
    const calls = mockApi(searchOk, resolveOk);
    renderTool();
    await user.click(searchBox());
    await user.paste('https://example.com/app/id1');
    expect(await screen.findByText(/Paste an App Store link \(apps\.apple\.com\)/)).toBeVisible();
    expect(searchBox()).toHaveAttribute('aria-invalid', 'true');
    expect(calls).toHaveLength(0);
  });

  it('offers the Upload tab when the store is unavailable', async () => {
    const user = userEvent.setup();
    mockApi(on('GET', '/api/v1/apps/search', { status: 502, body: STORE_UNAVAILABLE_BODY }));
    renderTool();
    await user.type(searchBox(), 'habit');
    const alert = await screen.findByTestId('search-error');
    expect(alert).toHaveTextContent('The store did not answer');
    await user.click(within(alert).getByRole('button', { name: 'Upload screenshots instead' }));
    expect(screen.getByRole('tab', { name: /Upload screenshots/ })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: /Upload screenshots/ })).toHaveFocus();
  });

  it('asks for an app before extracting', async () => {
    const user = userEvent.setup();
    mockApi();
    renderTool();
    await user.click(extractButton());
    expect(screen.getByRole('alert')).toHaveTextContent('Pick an app first');
    expect(searchBox()).toHaveFocus();
  });

  it('shows the Retry-After wait on a 429 when starting the job', async () => {
    const user = userEvent.setup();
    mockApi(searchOk, resolveOk, on('POST', '/api/v1/screenshots/jobs', { status: 429, body: RATE_LIMITED_BODY, headers: { 'Retry-After': '30' } }));
    renderTool();
    await user.type(searchBox(), 'habit');
    await user.click(await screen.findByRole('option', { name: /Habit Garden: Daily Tracker/ }));
    await screen.findByTestId('picked-app');
    await user.click(extractButton());
    expect(await screen.findByTestId('job-error')).toHaveTextContent('Too many requests. Try again in 30 seconds.');
  });

  it('says so when a pasted link names no app in that country', async () => {
    const user = userEvent.setup();
    mockApi(on('POST', '/api/v1/apps/resolve', { status: 404, body: APP_NOT_FOUND_BODY }));
    renderTool();
    await user.click(searchBox());
    await user.paste('https://apps.apple.com/us/app/gone/id1234567899');
    const alert = await screen.findByTestId('resolve-error');
    expect(alert).toHaveTextContent('No app found for this link or ID in the selected country.');
    expect(within(alert).queryByRole('button', { name: 'Upload screenshots instead' })).toBeNull();
  });

  it('offers the Upload tab when the store fails while the job starts, and explains NO_SCREENSHOTS', async () => {
    const user = userEvent.setup();
    let answer: Answer = { status: 502, body: STORE_UNAVAILABLE_BODY };
    mockApi(searchOk, resolveOk, on('POST', '/api/v1/screenshots/jobs', () => answer));
    renderTool();
    await user.type(searchBox(), 'habit');
    await user.click(await screen.findByRole('option', { name: /Habit Garden: Daily Tracker/ }));
    await screen.findByTestId('picked-app');

    await user.click(extractButton());
    expect(await screen.findByTestId('job-error')).toHaveTextContent('The store did not answer.');

    answer = { status: 422, body: NO_SCREENSHOTS_BODY };
    await user.click(within(screen.getByTestId('job-error')).getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.getByTestId('job-error')).toHaveTextContent('This app has no screenshots for the selected device.'));
    expect(within(screen.getByTestId('job-error')).queryByRole('button', { name: 'Upload screenshots instead' })).toBeNull();

    answer = { status: 502, body: STORE_UNAVAILABLE_BODY };
    await user.click(within(screen.getByTestId('job-error')).getByRole('button', { name: 'Try again' }));
    const upload = await within(await screen.findByTestId('job-error')).findByRole('button', { name: 'Upload screenshots instead' });
    await user.click(upload);
    expect(screen.getByRole('tab', { name: /Upload screenshots/ })).toHaveAttribute('aria-selected', 'true');
  });

  it('shows a failed job with a Try again button', async () => {
    const user = userEvent.setup();
    mockApi(searchOk, resolveOk, jobCreated, on('GET', '/api/v1/screenshots/jobs/', { status: 200, body: JOB_FAILED }));
    renderTool();
    await user.type(searchBox(), 'habit');
    await user.click(await screen.findByRole('option', { name: /Habit Garden: Daily Tracker/ }));
    await screen.findByTestId('picked-app');
    await user.click(extractButton());
    const alert = await screen.findByTestId('job-error', {}, { timeout: 4000 });
    expect(alert).toHaveTextContent('The OCR worker stopped unexpectedly.');
    expect(within(alert).getByRole('button', { name: 'Try again' })).toBeVisible();
  });

  it('sends focus back to the search box after "Choose another app"', async () => {
    const user = userEvent.setup();
    mockApi(searchOk, resolveOk);
    renderTool();
    await user.click(searchBox());
    await user.paste('https://apps.apple.com/gb/app/habit-garden/id1234567890');
    const picked = await screen.findByTestId('picked-app');

    within(picked).getByRole('button', { name: 'Choose another app' }).focus();
    await user.keyboard('{Enter}');

    expect(screen.queryByTestId('picked-app')).toBeNull();
    expect(searchBox()).toHaveFocus();
    expect(searchBox()).toHaveValue('');
  });

  it('asks to wait, without moving focus, while a pasted link is still loading', async () => {
    const user = userEvent.setup();
    // The resolve call never answers.
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(() => new Promise<Response>(() => {})));
    renderTool();
    await user.click(searchBox());
    await user.paste('https://apps.apple.com/gb/app/habit-garden/id1234567890');
    await screen.findByText('Loading the app listing…');

    await user.click(extractButton());

    expect(screen.getByRole('alert')).toHaveTextContent('Wait until the app listing has loaded.');
    expect(extractButton()).toHaveFocus();
  });

  it('resolves a Google Play listing in the screenshot language (Play localises screenshots by language)', async () => {
    const user = userEvent.setup();
    const calls = mockApi(resolveOk);
    renderTool();
    await user.click(screen.getByRole('combobox', { name: 'Screenshot language' }));
    await user.click(screen.getByRole('option', { name: 'Portuguese' }));
    const link = 'https://play.google.com/store/apps/details?id=com.habit.garden&gl=br';
    await user.click(searchBox());
    await user.paste(link);

    await screen.findByTestId('picked-app');
    expect(calls.find((c) => c.url === '/api/v1/apps/resolve')?.body).toEqual({ input: link, store: 'play', country: 'br', lang: 'pt' });

    await user.click(screen.getByRole('combobox', { name: 'Screenshot language' }));
    await user.click(screen.getByRole('option', { name: 'German' }));
    await waitFor(() =>
      expect(calls.filter((c) => c.url === '/api/v1/apps/resolve').map((c) => (c.body as { lang: string }).lang)).toEqual(['pt', 'de']),
    );
  });
});

describe('ScreenshotTextTool: Upload', () => {
  let Xhr: typeof FakeXhr;
  beforeEach(() => {
    Xhr = installFakeXhr();
  });

  const fileInput = () => screen.getByTestId('file-input');
  const items = () => screen.getAllByTestId('upload-item');

  it('uploads files with progress, then extracts their text', async () => {
    const user = userEvent.setup();
    const calls = mockApi(jobCreated, on('GET', '/api/v1/screenshots/jobs/', { status: 200, body: JOB_DONE_UPLOAD }));
    renderTool();
    await user.click(screen.getByRole('tab', { name: /Upload screenshots/ }));
    await user.upload(fileInput(), [pngFile('a.png'), pngFile('b.png')]);

    await waitFor(() => expect(Xhr.instances).toHaveLength(2));
    Xhr.instances[0].progress(40, 100);
    expect(await screen.findByRole('progressbar', { name: 'Uploading a.png' })).toHaveAttribute('aria-valuenow', '40');

    await user.click(extractButton());
    expect(screen.getByRole('alert')).toHaveTextContent('Wait until every screenshot is uploaded.');

    Xhr.instances[0].respond(201, UPLOAD_RESPONSE(1));
    Xhr.instances[1].respond(201, UPLOAD_RESPONSE(2));
    await waitFor(() => expect(items().map((i) => i.dataset.status)).toEqual(['done', 'done']));

    await user.click(extractButton());
    await screen.findByRole('heading', { name: 'Results' }, { timeout: 4000 });
    expect(calls.find((c) => c.url === '/api/v1/screenshots/jobs')?.body).toEqual({
      source: 'upload',
      uploadIds: [UPLOAD_RESPONSE(1).uploadId, UPLOAD_RESPONSE(2).uploadId],
      language: 'en',
      targetKeywords: [],
    });
  });

  it('shows per-file errors: wrong type before upload, too big from the API', async () => {
    const user = userEvent.setup({ applyAccept: false });
    mockApi();
    renderTool();
    await user.click(screen.getByRole('tab', { name: /Upload screenshots/ }));
    await user.upload(fileInput(), [new File(['hello'], 'notes.txt', { type: 'text/plain' }), pngFile('big.png')]);

    await waitFor(() => expect(Xhr.instances).toHaveLength(1));
    Xhr.instances[0].respond(413, PAYLOAD_TOO_LARGE_BODY);
    await waitFor(() => expect(items().map((i) => i.dataset.status)).toEqual(['error', 'error']));
    expect(items()[0]).toHaveTextContent('Not a PNG, JPEG or WebP image.');
    expect(items()[1]).toHaveTextContent('The image is larger than 10 MB.');

    await user.click(within(items()[0]).getByRole('button', { name: 'Remove notes.txt' }));
    expect(items()).toHaveLength(1);
  });

  it('keeps keyboard focus in the list when a file is removed', async () => {
    const user = userEvent.setup();
    mockApi();
    renderTool();
    await user.click(screen.getByRole('tab', { name: /Upload screenshots/ }));
    await user.upload(fileInput(), [pngFile('a.png'), pngFile('b.png')]);
    await waitFor(() => expect(items()).toHaveLength(2));

    screen.getByRole('button', { name: 'Remove a.png' }).focus();
    await user.keyboard('{Enter}');
    expect(items()).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Remove b.png' })).toHaveFocus();

    await user.keyboard('{Enter}');
    expect(screen.queryAllByTestId('upload-item')).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Choose files' })).toHaveFocus();
    expect(document.activeElement).not.toBe(document.body);
  });

  it('announces adds and then how the uploads ended, from a region mounted before the first message', async () => {
    const user = userEvent.setup({ applyAccept: false });
    mockApi();
    renderTool();
    await user.click(screen.getByRole('tab', { name: /Upload screenshots/ }));
    const region = screen.getByTestId('upload-announcement');
    expect(region).toHaveAttribute('role', 'status');
    expect(region).toHaveTextContent('');

    await user.upload(fileInput(), [new File(['hello'], 'notes.txt', { type: 'text/plain' }), pngFile('big.png')]);
    await waitFor(() => expect(Xhr.instances).toHaveLength(1));
    Xhr.instances[0].respond(413, PAYLOAD_TOO_LARGE_BODY);

    await waitFor(() =>
      expect(region).toHaveTextContent(
        '0 screenshots uploaded, 2 not uploaded. notes.txt: Not a PNG, JPEG or WebP image. big.png: The image is larger than 10 MB.',
      ),
    );
  });
});

describe('ScreenshotTextTool: Try again', () => {
  let Xhr: typeof FakeXhr;
  beforeEach(() => {
    Xhr = installFakeXhr();
    vi.spyOn(URL, 'createObjectURL').mockImplementation((file) => `blob:${(file as File).name}`);
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('starts the failed request again with its own previews, not those of the previous run', async () => {
    const user = userEvent.setup();
    const second = '22222222-2222-4222-8222-222222222222';
    let createAnswers: Answer[] = [{ status: 202, body: JOB_CREATED }];
    mockApi(
      on('POST', '/api/v1/screenshots/jobs', () => createAnswers.shift() ?? { status: 500, body: {} }),
      on('GET', `/api/v1/screenshots/jobs/${JOB_ID}`, { status: 200, body: JOB_DONE_UPLOAD }),
      on('GET', `/api/v1/screenshots/jobs/${second}`, { status: 200, body: { ...JOB_DONE_UPLOAD, jobId: second } }),
    );
    renderTool();
    await user.click(screen.getByRole('tab', { name: /Upload screenshots/ }));

    // Run A: a.png.
    await user.upload(screen.getByTestId('file-input'), [pngFile('a.png')]);
    await waitFor(() => expect(Xhr.instances).toHaveLength(1));
    Xhr.instances[0].respond(201, UPLOAD_RESPONSE(1));
    await waitFor(() => expect(screen.getAllByTestId('upload-item')[0].dataset.status).toBe('done'));
    await user.click(extractButton());
    const firstCard = await screen.findByTestId('screenshot-card-1', {}, { timeout: 4000 });
    expect(within(firstCard).getByRole('img', { name: 'Screenshot 1' })).toHaveAttribute('src', 'blob:a.png');

    // Run B: b.png in its place; starting it fails once, then "Try again" starts it.
    await user.click(screen.getByRole('button', { name: 'Remove a.png' }));
    await user.upload(screen.getByTestId('file-input'), [pngFile('b.png')]);
    await waitFor(() => expect(Xhr.instances).toHaveLength(2));
    Xhr.instances[1].respond(201, UPLOAD_RESPONSE(1));
    await waitFor(() => expect(screen.getAllByTestId('upload-item')[0].dataset.status).toBe('done'));
    createAnswers = [
      { status: 503, body: { error: { code: 'QUEUE_BUSY', message: 'busy' } }, headers: { 'Retry-After': '30' } },
      { status: 202, body: { ...JOB_CREATED, jobId: second } },
    ];
    await user.click(extractButton());
    const alert = await screen.findByTestId('job-error');
    expect(alert).toHaveTextContent('Many screenshots are being read right now. Try again in 30 seconds.');

    await user.click(within(alert).getByRole('button', { name: 'Try again' }));

    await waitFor(
      () => expect(within(screen.getByTestId('screenshot-card-1')).getByRole('img', { name: 'Screenshot 1' })).toHaveAttribute('src', 'blob:b.png'),
      { timeout: 4000 },
    );
  });
});
