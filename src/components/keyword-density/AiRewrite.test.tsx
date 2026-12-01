import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RewriteResponse } from '@/types/ai';
import { AI_ON, mockFetch, renderWithQuery } from '@/test/render';
import { PLAY_RESPONSE } from '@/test/fixtures/keywordDensity';
import { KeywordDensityTool } from './KeywordDensityTool';

const REWRITTEN = 'Habit tracker for busy people: build a routine in minutes.';
const REWRITE_RESPONSE: RewriteResponse = {
  field: 'shortDescription',
  text: REWRITTEN,
  length: REWRITTEN.length,
  limit: 80,
  targets: [{ keyword: 'habit tracker', count: 3, density: 2.1, fields: { title: 1, shortDescription: 1, fullDescription: 1 }, status: 'ok' }],
  warnings: [],
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const bodyOf = (fetchMock: ReturnType<typeof mockFetch>, call: number) => JSON.parse(String(fetchMock.mock.calls[call][1]?.body)) as Record<string, unknown>;

async function analyzeFields(ai = AI_ON) {
  const fetchMock = mockFetch(200, PLAY_RESPONSE);
  const user = userEvent.setup();
  renderWithQuery(<KeywordDensityTool />, { ai });
  await user.click(screen.getByRole('tab', { name: /Fields/ }));
  await user.type(screen.getByLabelText('Title'), 'Habitly');
  await user.type(screen.getByLabelText('Short description'), 'Track your daily goals.');
  await user.type(screen.getByRole('textbox', { name: /Target keywords/ }), 'habit tracker{Enter}');
  await user.click(screen.getByRole('button', { name: 'Analyze' }));
  await screen.findByRole('heading', { name: 'Results' });
  return { fetchMock, user };
}

describe('AI rewrite', { timeout: 15_000 }, () => {
  afterEach(() => vi.restoreAllMocks());

  it('is hidden while AI is off', async () => {
    await analyzeFields({ rewrite: false, visionFallback: false });
    expect(screen.queryByRole('button', { name: 'Rewrite with AI' })).not.toBeInTheDocument();
  });

  it('rewrites the chosen field and "Use this text" re-analyzes the listing in Fields mode', async () => {
    const { fetchMock, user } = await analyzeFields();
    fetchMock.mockResolvedValueOnce(json(REWRITE_RESPONSE));

    await user.click(screen.getByRole('button', { name: 'Rewrite with AI' }));

    const result = await screen.findByTestId('rewrite-result');
    expect(fetchMock.mock.calls[1][0]).toBe('/api/v1/ai/rewrite');
    expect(bodyOf(fetchMock, 1)).toEqual({
      store: 'play',
      language: 'en',
      field: 'shortDescription',
      text: 'Track your daily goals.',
      targetKeywords: ['habit tracker'],
      context: { title: 'Habitly' },
    });
    expect(within(result).getByTestId('rewrite-current')).toHaveTextContent('Track your daily goals.');
    expect(within(result).getByTestId('rewrite-new')).toHaveTextContent(REWRITTEN);
    expect(within(result).getByTestId('rewrite-new')).toHaveTextContent(`${REWRITTEN.length} / 80`);
    expect(within(result).getByText('“habit tracker” 3× in the listing')).toBeInTheDocument();

    fetchMock.mockResolvedValueOnce(json(PLAY_RESPONSE));
    await user.click(within(result).getByRole('button', { name: 'Use this text' }));

    expect(screen.getByRole('tab', { name: /Fields/ })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByLabelText('Short description')).toHaveValue(REWRITTEN);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
    expect(fetchMock.mock.calls[2][0]).toBe('/api/v1/keyword-density/analyze');
    expect(bodyOf(fetchMock, 2)).toMatchObject({ mode: 'fields', fields: { title: 'Habitly', shortDescription: REWRITTEN } });
  });

  it('explains AI errors and offers Try again', async () => {
    const { fetchMock, user } = await analyzeFields();
    fetchMock.mockResolvedValueOnce(json({ error: { code: 'AI_QUOTA_REACHED', message: 'used up' } }, 503));

    await user.click(screen.getByRole('button', { name: 'Rewrite with AI' }));

    const alert = await screen.findByTestId('rewrite-error');
    expect(alert).toHaveTextContent('The free AI budget for today is used up.');
    expect(within(alert).getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});
