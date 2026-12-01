import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockFetch, renderWithQuery } from '@/test/render';
import * as csv from '@/lib/csv';
import * as pdf from '@/lib/export/pdf';
import { ExportBar } from './ExportBar';

const props = {
  tool: 'keyword-density' as const,
  language: 'en',
  filenameBase: 'aso-keyword-density',
  name: 'Calm: Sleep',
  csv: () => 'a,b',
  pdf: () => ({ content: [] }),
  share: { tool: 'screenshot-text' as const, jobId: 'job-1' },
};
const bodyOf = (fetchMock: ReturnType<typeof mockFetch>, call = 0) => JSON.parse(String(fetchMock.mock.calls[call][1]?.body)) as Record<string, unknown>;

describe('ExportBar', () => {
  beforeEach(() => window.sessionStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('asks for an email once, saves the lead, then downloads the CSV', async () => {
    const fetchMock = mockFetch(201, { leadId: 'l1' });
    const download = vi.spyOn(csv, 'downloadCsv').mockImplementation(() => undefined);
    const user = userEvent.setup();
    renderWithQuery(<ExportBar {...props} />);

    await user.click(screen.getByRole('button', { name: 'Export CSV' }));
    const dialog = screen.getByRole('dialog', { name: 'Get your CSV report' });
    await user.click(within(dialog).getByRole('button', { name: 'Download' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Enter a valid email address.');
    expect(fetchMock).not.toHaveBeenCalled();

    await user.type(within(dialog).getByLabelText('Email'), ' Dev@Example.com ');
    await user.click(within(dialog).getByRole('button', { name: 'Download' }));

    await vi.waitFor(() => expect(download).toHaveBeenCalledTimes(1));
    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/leads');
    expect(bodyOf(fetchMock)).toEqual({ email: 'dev@example.com', consentMarketing: false, purpose: 'export_csv', tool: 'keyword-density' });
    expect(download.mock.calls[0][0]).toMatch(/^aso-keyword-density-calm-sleep-\d{4}-\d{2}-\d{2}\.csv$/);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Remembered for the session: no second ask, no second lead.
    await user.click(screen.getByRole('button', { name: 'Export CSV' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(download).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('builds the PDF in the browser, and uses the print view for Arabic', async () => {
    window.sessionStorage.setItem('aso-toolkit:export-email', 'dev@example.com');
    const downloadPdf = vi.spyOn(pdf, 'downloadPdf').mockResolvedValue();
    const print = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    const user = userEvent.setup();
    const { unmount } = renderWithQuery(<ExportBar {...props} />);

    await user.click(screen.getByRole('button', { name: 'Export PDF' }));
    await vi.waitFor(() => expect(downloadPdf).toHaveBeenCalledWith({ content: [] }, expect.stringMatching(/\.pdf$/)));
    unmount();

    renderWithQuery(<ExportBar {...props} language="ar" />);
    await user.click(screen.getByRole('button', { name: 'Export PDF' }));
    expect(print).toHaveBeenCalledTimes(1);
    expect(downloadPdf).toHaveBeenCalledTimes(1);
  });

  it('creates a share link and shows it with Copy', async () => {
    const fetchMock = mockFetch(201, { shareId: 'abcdefghijkl', url: '/tools/r/abcdefghijkl', expiresAt: '2026-12-31T00:00:00Z' });
    const user = userEvent.setup();
    renderWithQuery(<ExportBar {...props} />);

    await user.click(screen.getByRole('button', { name: 'Share link' }));

    const box = await screen.findByTestId('share-url');
    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/reports');
    expect(bodyOf(fetchMock)).toEqual({ tool: 'screenshot-text', jobId: 'job-1' });
    expect(within(box).getByRole('textbox', { name: 'Share link' })).toHaveValue(`${window.location.origin}/tools/r/abcdefghijkl`);
    expect(within(box).getByRole('button', { name: 'Copy' })).toBeInTheDocument();
  });

  it('has no Share button without something to share', () => {
    renderWithQuery(<ExportBar {...props} share={null} />);
    expect(screen.queryByRole('button', { name: 'Share link' })).not.toBeInTheDocument();
  });
});
