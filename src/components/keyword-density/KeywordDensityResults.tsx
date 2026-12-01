'use client';

import { memo, useMemo, useState, type ReactNode } from 'react';
import type { RewriteField } from '@/types/ai';
import type { FieldKey, KeywordDensityAnalyzeRequest, KeywordDensityAnalyzeResponse, NgramSize } from '@/types/keywordDensity';
import type { ScreenshotReport } from '@/types/screenshotText';
import type { AppSummary } from '@/types/apps';
import { useAiStatus } from '@/lib/ai/api';
import { keywordDensityCsv } from '@/lib/export/csv';
import { keywordDensityPdf } from '@/lib/export/pdf';
import { ExportBar } from '../export/ExportBar';
import { textSegments } from '@/lib/keyword-density/segments';
import { LIMITS } from '@/lib/keyword-density/stores';
import { Card } from '../ui';
import { AiRewrite } from './AiRewrite';
import { CompetitorCompare } from './CompetitorCompare';
import type { FieldColumn, SelectedPhrase } from './DensityTable';
import { HighlightedText } from './HighlightedText';
import { NgramTabs } from './NgramTabs';
import { PlacementMatrix } from './PlacementMatrix';
import { FieldUsage, ResultsSummary } from './ResultsSummary';
import { ScoreCard } from './ScoreCard';
import { ScreenshotCoverage } from './ScreenshotCoverage';
import { TargetsTable } from './TargetsTable';
import { WasteCheckList } from './WasteCheckList';
import { WarningsList } from './WarningsList';

function Block({ title, children, className = '' }: { title: string; children: ReactNode; className?: string }) {
  return (
    <Card className={`min-w-0 p-3 sm:p-5 ${className}`}>
      <h3 className="mb-4 text-base font-medium text-fg">{title}</h3>
      {children}
    </Card>
  );
}

/** The audited app, for the competitor compare (its country, and its ID to leave it out of the top 5). */
export interface AuditContext {
  country: string;
  appId: string;
  /** For exports and share links. */
  app?: AppSummary;
}

/**
 * One analysis result: in fields mode the ASO Text Score, placement matrix, App Store waste check and competitor
 * compare first; then stats, character use, warnings, target keywords, the n-gram tables and the highlighted
 * text. `request` is the body that produced `data`, so highlights show the text that was analyzed.
 * Remount (key) per analysis to reset the selection.
 */
export const KeywordDensityResults = memo(function KeywordDensityResults({
  data,
  request,
  audit,
  onUseRewrite,
  screenshots,
  readOnly = false,
}: {
  data: KeywordDensityAnalyzeResponse;
  request: KeywordDensityAnalyzeRequest;
  audit?: AuditContext;
  /** "Use this text" in the AI rewrite: the tool re-analyzes the listing with the new field text. */
  onUseRewrite?: (field: RewriteField, text: string) => void;
  /** App audits only: the screenshot report for the coverage map, kept by the tool across re-scores. */
  screenshots?: { report: ScreenshotReport | null; onReport: (report: ScreenshotReport) => void };
  /** A shared report page: no export, share or store calls. */
  readOnly?: boolean;
}) {
  const ai = useAiStatus();
  const [selected, setSelected] = useState<SelectedPhrase | null>(null);
  const [ngram, setNgram] = useState<NgramSize>('1');

  const segments = useMemo(() => textSegments(request), [request]);
  // Per-field columns only for fields that had text; an empty field's column would be all zeros.
  const fieldColumns = useMemo<FieldColumn[]>(() => data.fields.filter((f) => f.length > 0).map(({ field, label }) => ({ field, label })), [data.fields]);
  const fieldLabels = useMemo(() => Object.fromEntries(data.fields.map((f) => [f.field, f.label])) as Partial<Record<FieldKey, string>>, [data.fields]);
  // The engine does not judge density below this many words, so "no warnings" would not mean "no stuffing".
  const densityChecked = data.stats.totalWords >= LIMITS.minWordsForDensityCheck;
  const selection = { selected: selected?.phrase ?? null, language: data.language, onSelect: setSelected };

  const listing = request.mode === 'fields' ? request : null;

  return (
    <div className="space-y-5 p-3 sm:p-6">
      {!readOnly && (
        <ExportBar
          tool="keyword-density"
          language={data.language}
          filenameBase="aso-keyword-density"
          name={audit?.app?.title}
          appUrl={audit?.app?.url}
          csv={() => keywordDensityCsv(data, audit?.app)}
          pdf={() => keywordDensityPdf(data, audit?.app)}
          share={{
            tool: 'keyword-density',
            analyze: request,
            ...(audit && data.store ? { audit: { store: data.store, appId: audit.appId, country: audit.country } } : {}),
          }}
        />
      )}
      {data.score && (
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <Block title="ASO Text Score">
            <ScoreCard score={data.score} />
          </Block>
          <div className="min-w-0 space-y-5">
            <Block title="Keyword placement">
              <PlacementMatrix data={data} />
            </Block>
            {data.wasteCheck && (
              <Block title="Waste check">
                <WasteCheckList waste={data.wasteCheck} />
              </Block>
            )}
          </div>
        </div>
      )}
      {listing && data.store && audit && screenshots && (
        <Block title="Keyword coverage map">
          <ScreenshotCoverage
            data={data}
            store={data.store}
            appId={audit.appId}
            country={audit.country}
            targets={listing.targetKeywords ?? []}
            report={screenshots.report}
            onReport={screenshots.onReport}
          />
        </Block>
      )}
      {listing && data.store && ai.rewrite && onUseRewrite && (
        <Block title="AI rewrite">
          <AiRewrite store={data.store} language={data.language} targets={listing.targetKeywords ?? []} fields={listing.fields} onUse={onUseRewrite} />
        </Block>
      )}
      {listing && data.store && !readOnly && (
        <Block title="Competitors">
          <CompetitorCompare
            store={data.store}
            language={data.language}
            targets={data.targets.map((t) => t.keyword)}
            yourFields={listing.fields}
            initialCountry={audit?.country}
            excludeAppId={audit?.appId}
          />
        </Block>
      )}

      <ResultsSummary stats={data.stats} />

      <div className={`grid items-start gap-5 ${data.fields.length ? 'lg:grid-cols-2' : ''}`}>
        {data.fields.length > 0 && (
          <Block title="Character use">
            <FieldUsage fields={data.fields} />
          </Block>
        )}
        <Block title="Warnings">
          <WarningsList warnings={data.warnings} fieldLabels={fieldLabels} totalWords={data.stats.totalWords} densityChecked={densityChecked} />
        </Block>
      </div>

      {data.targets.length > 0 && (
        <Block title="Target keywords">
          <TargetsTable targets={data.targets} fieldColumns={fieldColumns} densityChecked={densityChecked} {...selection} />
        </Block>
      )}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Block title="Keyword density">
          <NgramTabs keywords={data.keywords} value={ngram} onChange={setNgram} fieldColumns={fieldColumns} {...selection} />
        </Block>
        <Block title="Highlighted text">
          <HighlightedText segments={segments} language={data.language} selected={selected} onClear={() => setSelected(null)} />
        </Block>
      </div>
    </div>
  );
});
