import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CompetitorScreenshotReport } from '@/types/screenshotText';
import { mockFetch, renderWithQuery } from '@/test/render';
import { APP_STORE_APP, JOB_CREATED, JOB_ID, REPORT, UPLOAD_REPORT, jobStatus } from '@/test/fixtures/screenshotText';
import { CompetitorScreenshots, sharedCaptionPhrases } from './CompetitorScreenshots';

const COMPETITORS: CompetitorScreenshotReport = {
  source: 'competitors',
  keyword: 'daily routine',
  store: 'appStore',
  device: 'iphone',
  country: 'us',
  language: 'en',
  competitors: [
    { rank: 1, app: { ...APP_STORE_APP, appId: '111', title: 'Streaks' }, screenshots: [{ ...REPORT.screenshots[0], captionScore: { total: 90, earned: 90, checkedMax: 100, items: [] } }] },
    { rank: 3, app: { ...APP_STORE_APP, appId: '333', title: 'Habitica' }, screenshots: [REPORT.screenshots[1], REPORT.screenshots[2]] },
  ],
  skipped: 1,
  keywords: {
    '1': [
      { phrase: 'habit', count: 3, density: 5, fields: { app1: 2, app2: 1 } },
      { phrase: 'charts', count: 1, density: 2, fields: { app2: 1 } },
    ],
    '2': [{ phrase: 'daily routine', count: 2, density: 4, fields: { app1: 1, app2: 1 } }],
    '3': [],
  },
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('CompetitorScreenshots', { timeout: 15_000 }, () => {
  afterEach(() => vi.restoreAllMocks());

  it('reads the top apps’ first screenshots for the keyword and lists shared caption words', async () => {
    const fetchMock = mockFetch(202, JOB_CREATED);
    fetchMock.mockResolvedValueOnce(json(JOB_CREATED, 202)).mockResolvedValueOnce(json(jobStatus('done', 3, { result: COMPETITORS as never })));
    const user = userEvent.setup();
    renderWithQuery(<CompetitorScreenshots report={REPORT} />);

    expect(screen.getByRole('textbox', { name: 'Keyword' })).toHaveValue('daily routine'); // the first target
    await user.click(screen.getByRole('button', { name: 'See top 5 apps’ screenshots' }));

    const results = await screen.findByTestId('competitor-screenshots', {}, { timeout: 5000 });
    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/screenshots/competitor-jobs');
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({
      store: 'appStore',
      country: 'us',
      language: 'en',
      keyword: 'daily routine',
      device: 'iphone',
      excludeAppId: APP_STORE_APP.appId,
    });
    expect(fetchMock.mock.calls[1][0]).toBe(`/api/v1/screenshots/jobs/${JOB_ID}`);
    const rows = within(results).getAllByTestId('competitor-screenshots-row');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('#1');
    expect(rows[0]).toHaveTextContent('Build better habits');
    expect(rows[0]).toHaveTextContent('90/100');
    expect(rows[1]).toHaveTextContent('Could not be read.');
    expect(within(results).getByText(/1 top app was left out/)).toBeInTheDocument();
    expect(within(screen.getByTestId('shared-caption-words')).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'daily routine · 2 apps',
      'habit · 2 apps',
    ]);
  });

  it('is not offered for uploads (no store to search)', () => {
    renderWithQuery(<CompetitorScreenshots report={UPLOAD_REPORT} />);
    expect(screen.queryByRole('button', { name: 'See top 5 apps’ screenshots' })).not.toBeInTheDocument();
  });

  it('shows store errors with Try again', async () => {
    mockFetch(422, { error: { code: 'NO_COMPETITORS', message: 'No top App Store app for "x" has iphone screenshots.' } });
    const user = userEvent.setup();
    renderWithQuery(<CompetitorScreenshots report={REPORT} />);
    await user.click(screen.getByRole('button', { name: 'See top 5 apps’ screenshots' }));
    const alert = await screen.findByTestId('competitor-screenshots-error');
    expect(alert).toHaveTextContent('No top App Store app');
  });

  it('keeps shared phrases used by two or more apps only', () => {
    expect(sharedCaptionPhrases(COMPETITORS).map((p) => p.phrase)).toEqual(['daily routine', 'habit']);
  });
});
