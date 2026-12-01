import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockFetch, renderWithQuery } from '@/test/render';
import { APP_STORE_RESPONSE } from '@/test/fixtures/keywordDensity';
import { REPORT } from '@/test/fixtures/screenshotText';
import { SharedReportView } from './SharedReportView';

const SHARED = {
  shareId: 'abcdefghijkl',
  createdAt: '2026-12-01T10:00:00Z',
  expiresAt: '2026-12-31T10:00:00Z',
};

describe('SharedReportView', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows a shared keyword density report read-only', async () => {
    const fetchMock = mockFetch(200, {
      ...SHARED,
      tool: 'keyword-density',
      app: null,
      input: { analyze: { mode: 'fields', store: 'appStore', fields: { title: 'Habit Tracker' }, targetKeywords: ['habit tracker'] } },
      result: APP_STORE_RESPONSE,
    });
    renderWithQuery(<SharedReportView shareId="abcdefghijkl" />);

    expect(await screen.findByTestId('shared-report-title')).toHaveTextContent('ASO Keyword Density Checker');
    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/reports/abcdefghijkl');
    expect(screen.getByText(/link works until Dec 31, 2026/)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /^ASO Text Score/ })).toBeInTheDocument();
    expect(screen.queryByTestId('export-bar')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Compare with top 5' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Check your own app' })).toHaveAttribute('href', '/tools/aso-keyword-density-checker');
  });

  it('shows a shared screenshot report with the app', async () => {
    mockFetch(200, { ...SHARED, tool: 'screenshot-text', app: REPORT.app, input: { jobId: 'j' }, result: REPORT });
    renderWithQuery(<SharedReportView shareId="abcdefghijkl" />);

    expect(await screen.findByTestId('shared-report-title')).toHaveTextContent(REPORT.app?.title ?? '');
    expect(screen.getByTestId('screenshot-card-1')).toHaveTextContent('Build better habits');
    expect(screen.queryByTestId('coverage-link')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'See top 5 apps’ screenshots' })).not.toBeInTheDocument();
  });

  it('explains an expired link', async () => {
    mockFetch(404, { error: { code: 'REPORT_NOT_FOUND', message: 'gone' } });
    renderWithQuery(<SharedReportView shareId="abcdefghijkl" />);
    expect(await screen.findByTestId('shared-report-error')).toHaveTextContent('does not exist or has expired');
  });
});
