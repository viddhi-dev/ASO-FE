'use client';

import { useMemo, useState } from 'react';
import { Check, ExternalLink, Minus, RotateCcw, Users } from 'lucide-react';
import type { StoreName } from '@/types/apps';
import type { CompareRequest, CompareResponse } from '@/types/appAudit';
import type { FieldKey, LanguageCode } from '@/types/keywordDensity';
import { storeRequestErrorMessage, useCompareCompetitors } from '@/lib/keyword-density/api';
import { countryLabel, storeCountryOptions } from '@/lib/countries';
import { STORE_LABELS } from '@/lib/keyword-density/stores';
import { Select } from '../Select';
import { Alert, AppAvatar, Button } from '../ui';
import { ScoreGauge } from './ScoreCard';

function Placement({ found, label }: { found: boolean; label: string }) {
  return found ? (
    <span className="inline-flex text-emerald-700">
      <Check className="size-4" aria-hidden />
      <span className="sr-only">In the {label.toLowerCase()}</span>
    </span>
  ) : (
    <span className="inline-flex text-caption">
      <Minus className="size-4" aria-hidden />
      <span className="sr-only">Not in the {label.toLowerCase()}</span>
    </span>
  );
}

function CompareResults({ data }: { data: CompareResponse }) {
  const columns = data.competitors[0]?.placement ?? [];
  const titles = Object.fromEntries(data.competitors.map((c) => [c.app.appId, c.app.title]));
  return (
    <div className="space-y-5" data-testid="compare-results">
      {data.competitors.length === 0 ? (
        <p className="text-sm text-fg-3">No apps found for “{data.keyword}” in this country.</p>
      ) : (
        // Focusable region, so keyboard users can scroll the table sideways on small screens.
        <div
          role="region"
          aria-label={`Top apps for “${data.keyword}”`}
          tabIndex={0}
          className="overflow-x-auto rounded-xl border border-stroke-subtle focus-visible:outline-2 focus-visible:outline-accent"
        >
          <table className="w-full text-sm">
            <caption className="sr-only">Top apps for “{data.keyword}”</caption>
            <thead className="bg-page-alt text-xs">
              <tr>
                <th scope="col" className="px-3 py-2.5 text-left font-medium text-fg-2">
                  #
                </th>
                <th scope="col" className="px-3 py-2.5 text-left font-medium text-fg-2">
                  App
                </th>
                {columns.map((c) => (
                  <th key={c.field} scope="col" className="px-3 py-2.5 text-center font-medium whitespace-nowrap text-fg-2">
                    {c.label}
                  </th>
                ))}
                <th scope="col" className="hidden px-3 py-2.5 text-right font-medium whitespace-nowrap text-fg-2 sm:table-cell">
                  In description
                </th>
                <th scope="col" className="px-3 py-2.5 text-center font-medium text-fg-2">
                  Score
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stroke-subtle">
              {data.competitors.map((c) => (
                <tr key={c.app.appId} data-testid="competitor-row">
                  <td className="px-3 py-2 tabular-nums text-fg-3">{c.rank}</td>
                  <td className="px-3 py-2">
                    <div className="flex min-w-48 items-center gap-2">
                      <AppAvatar name={c.app.title} iconUrl={c.app.iconUrl || undefined} size={32} />
                      <div className="min-w-0">
                        <a href={c.app.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium break-words text-fg hover:underline">
                          {c.app.title}
                          <ExternalLink className="size-3 shrink-0 text-caption" aria-label="(opens in a new tab)" role="img" />
                        </a>
                        {(c.fields.subtitle ?? c.fields.shortDescription) && (
                          <p className="line-clamp-2 text-xs break-words text-fg-3">{c.fields.subtitle ?? c.fields.shortDescription}</p>
                        )}
                        {c.subtitleFound === false && <p className="text-xs text-caption">Subtitle could not be read.</p>}
                      </div>
                    </div>
                  </td>
                  {c.placement.map((p) => (
                    <td key={p.field} className="px-3 py-2 text-center">
                      <Placement found={p.found} label={p.label} />
                    </td>
                  ))}
                  <td className="hidden px-3 py-2 text-right tabular-nums sm:table-cell">{c.descriptionCount}</td>
                  <td className="px-3 py-2">
                    <div className="flex justify-center">
                      <ScoreGauge total={c.score} size="sm" />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data.skipped > 0 && (
        <p className="text-xs text-caption">
          {data.skipped} top {data.skipped === 1 ? 'app was' : 'apps were'} left out because the store did not return {data.skipped === 1 ? 'its' : 'their'} listing.
        </p>
      )}

      <section aria-labelledby="gaps-heading">
        <h4 id="gaps-heading" className="text-sm font-medium text-fg">
          Keywords they use, you don’t
        </h4>
        {data.gaps.length ? (
          <ul className="mt-2 flex flex-wrap gap-2" data-testid="keyword-gaps">
            {data.gaps.map((gap) => (
              <li key={gap.phrase} className="rounded-lg border border-stroke-subtle bg-white px-2.5 py-1.5 text-sm" title={gap.appIds.map((id) => titles[id] ?? id).join(', ')}>
                <span className="font-medium text-fg">{gap.phrase}</span> <span className="text-xs text-fg-3">· {gap.usedBy} apps</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-sm text-fg-3">No gaps: you already use every keyword two or more of these apps share.</p>
        )}
      </section>
    </div>
  );
}

/**
 * Competitor compare: the top 5 apps in store search for one target keyword, how they place it, their score,
 * and the keywords two or more of them use that this listing does not.
 */
export function CompetitorCompare({
  store,
  language,
  targets,
  yourFields,
  initialCountry = 'us',
  excludeAppId,
}: {
  store: StoreName;
  language: LanguageCode;
  targets: readonly string[];
  yourFields: Partial<Record<FieldKey, string>>;
  initialCountry?: string;
  excludeAppId?: string;
}) {
  const [keyword, setKeyword] = useState(targets[0] ?? '');
  const [country, setCountry] = useState(initialCountry);
  const countries = useMemo(() => storeCountryOptions(), []);
  const compare = useCompareCompetitors();

  if (!targets.length) {
    return <p className="text-sm text-fg-3">Add a target keyword, then compare your listing with the top 5 apps for it.</p>;
  }
  const request: CompareRequest = { store, country, language, keyword, fields: yourFields, ...(excludeAppId ? { excludeAppId } : {}) };
  const run = () => compare.mutate(request);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        {targets.length > 1 && (
          <Select
            label="Keyword"
            labelClassName="text-sm font-medium text-fg"
            className="w-full sm:w-56"
            value={keyword}
            options={targets.map((t) => ({ value: t, label: t }))}
            onChange={setKeyword}
          />
        )}
        <Select label="Country" labelClassName="text-sm font-medium text-fg" className="w-full sm:w-56" value={country} options={countries} onChange={setCountry} />
        <Button variant="secondary" loading={compare.isPending} icon={<Users className="size-4" aria-hidden />} onClick={run}>
          Compare with top 5
        </Button>
      </div>
      <p className="text-xs text-caption">
        {STORE_LABELS[store]} search for <span className="font-medium text-fg-2">“{keyword}”</span> in {countryLabel(country)}. Each compare reads up to 5 store
        listings, so it is limited per hour.
      </p>
      {compare.isError && (
        <Alert tone="error" testId="compare-error">
          <p className="text-sm">{storeRequestErrorMessage(compare.error)}</p>
          <Button variant="ghost" size="sm" className="mt-1" icon={<RotateCcw className="size-4" aria-hidden />} onClick={run}>
            Try again
          </Button>
        </Alert>
      )}
      {compare.data && <CompareResults data={compare.data} />}
    </div>
  );
}
