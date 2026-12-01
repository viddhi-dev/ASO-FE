import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { CaptionScore, ScreenshotResult } from '@/types/screenshotText';
import { renderWithQuery } from '@/test/render';
import { REPORT } from '@/test/fixtures/screenshotText';
import { ScreenshotCard } from './ScreenshotCard';

const SCORE: CaptionScore = {
  total: 67,
  earned: 50,
  checkedMax: 75,
  items: [
    { id: 'hasCaption', label: 'Has a caption', points: 25, max: 25, status: 'pass', message: 'The screenshot has a caption headline.' },
    { id: 'shortHeadline', label: 'Short headline', points: 15, max: 25, status: 'partial', message: '7 words. Aim for 6 or fewer.' },
    { id: 'readableSize', label: 'Readable size', points: 10, max: 25, status: 'partial', message: 'Readable, but larger text reads better in search.' },
    { id: 'keyword', label: 'Keyword in caption', points: 0, max: 25, status: 'notChecked', message: 'Add target keywords to check this.' },
  ],
};
const base: ScreenshotResult = REPORT.screenshots[0];

describe('ScreenshotCard caption score and AI badge', () => {
  it('shows the caption score with its items', async () => {
    const user = userEvent.setup();
    renderWithQuery(<ScreenshotCard result={{ ...base, captionScore: SCORE }} imageUrl={null} />);

    const card = screen.getByTestId(`screenshot-card-${base.index}`);
    expect(within(card).getByText('Caption 67/100')).toBeInTheDocument();
    await user.click(within(card).getByText('Caption score 67/100'));
    const items = within(screen.getByRole('list', { name: `Caption score of screenshot ${base.index}` })).getAllByRole('listitem');
    expect(items.map((li) => li.textContent)).toEqual([
      'Has a caption' + 'The screenshot has a caption headline.' + '25 / 25 Passed',
      'Short headline' + '7 words. Aim for 6 or fewer.' + '15 / 25 Partly passed',
      'Readable size' + 'Readable, but larger text reads better in search.' + '10 / 25 Partly passed',
      'Keyword in caption' + 'Add target keywords to check this.' + '– Not checked',
    ]);
  });

  it('marks a caption read by the AI instead of showing an OCR confidence', () => {
    renderWithQuery(<ScreenshotCard result={{ ...base, textSource: 'ai', confidence: null }} imageUrl={null} />);
    expect(screen.getByText('Read by AI')).toBeInTheDocument();
    expect(screen.queryByText(/confidence$/)).not.toBeInTheDocument();
  });

  it('shows no score on reports saved before Phase 4', () => {
    renderWithQuery(<ScreenshotCard result={base} imageUrl={null} />);
    expect(screen.queryByText(/^Caption \d+\/100$/)).not.toBeInTheDocument();
  });
});
