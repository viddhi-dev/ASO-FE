'use client';

import { useState } from 'react';
import { Check, RotateCcw, Sparkles } from 'lucide-react';
import type { StoreName } from '@/types/apps';
import type { RewriteField, RewriteRequest } from '@/types/ai';
import type { FieldKey, LanguageCode } from '@/types/keywordDensity';
import { aiErrorMessage, REWRITE_FIELDS, useRewriteField } from '@/lib/ai/api';
import { STORE_FIELDS } from '@/lib/keyword-density/stores';
import { CopyButton } from '../screenshot-text/CopyButton';
import { Select } from '../Select';
import { Alert, Badge, Button } from '../ui';
import { formatNumber } from './format';

const fieldSpec = (store: StoreName, field: RewriteField) => STORE_FIELDS[store].find((f) => f.field === field);

function TextBox({ title, text, limit, testId }: { title: string; text: string; limit: number; testId: string }) {
  const over = text.length > limit;
  return (
    <div className="min-w-0 rounded-xl border border-stroke-subtle bg-white p-3" data-testid={testId}>
      <div className="mb-2 flex items-center justify-between gap-2 text-xs">
        <span className="font-medium text-fg-2">{title}</span>
        <span className={`tabular-nums ${over ? 'text-red-700' : 'text-caption'}`}>
          {formatNumber(text.length)} / {formatNumber(limit)}
        </span>
      </div>
      <p className="text-sm break-words whitespace-pre-wrap text-fg">{text || <span className="text-caption">(empty)</span>}</p>
    </div>
  );
}

/**
 * AI rewrite of one listing field with the target keywords (plan section 22.2). Shown only while AI is on.
 * "Use this text" hands the new text back, and the tool re-analyzes the listing with it in Fields mode.
 */
export function AiRewrite({
  store,
  language,
  targets,
  fields,
  onUse,
}: {
  store: StoreName;
  language: LanguageCode;
  targets: readonly string[];
  fields: Partial<Record<FieldKey, string>>;
  onUse: (field: RewriteField, text: string) => void;
}) {
  const options = REWRITE_FIELDS[store];
  const [field, setField] = useState<RewriteField>(options[0]);
  const rewrite = useRewriteField();

  if (!targets.length) {
    return <p className="text-sm text-fg-3">Add a target keyword, then let the AI rewrite a field around it.</p>;
  }
  const spec = fieldSpec(store, field);
  const current = fields[field] ?? '';
  const request: RewriteRequest = {
    store,
    language,
    field,
    text: current,
    targetKeywords: [...targets],
    context: Object.fromEntries(Object.entries(fields).filter(([key, value]) => key !== field && value?.trim())),
  };
  const run = () => rewrite.mutate(request);
  const result = rewrite.data && rewrite.variables?.field === field ? rewrite.data : null;
  const main = result?.targets.find((t) => t.keyword === targets[0]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <Select
          label="Field"
          labelClassName="text-sm font-medium text-fg"
          className="w-full sm:w-56"
          value={field}
          options={options.map((f) => ({ value: f, label: fieldSpec(store, f)?.label ?? f }))}
          onChange={(next) => setField(next as RewriteField)}
        />
        <Button loading={rewrite.isPending} icon={<Sparkles className="size-4" aria-hidden />} onClick={run}>
          Rewrite with AI
        </Button>
      </div>
      <p className="text-xs text-caption">
        The AI writes a draft around <span className="font-medium text-fg-2">“{targets[0]}”</span> within the {formatNumber(spec?.limit ?? 0)}-character
        limit, using only facts from your listing. Check it before you publish.
      </p>

      {rewrite.isError && (
        <Alert tone="error" testId="rewrite-error">
          <p className="text-sm">{aiErrorMessage(rewrite.error)}</p>
          <Button variant="ghost" size="sm" className="mt-1" icon={<RotateCcw className="size-4" aria-hidden />} onClick={run}>
            Try again
          </Button>
        </Alert>
      )}

      {result && (
        <div className="space-y-3" data-testid="rewrite-result">
          <div className="grid gap-3 md:grid-cols-2">
            <TextBox title="Current" text={current} limit={result.limit} testId="rewrite-current" />
            <TextBox title="AI version" text={result.text} limit={result.limit} testId="rewrite-new" />
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            {main && (
              <Badge tone={main.status === 'ok' ? 'green' : main.status === 'missing' || main.status === 'stuffing' ? 'red' : 'amber'}>
                “{main.keyword}” {main.count}× in the listing
              </Badge>
            )}
            {result.warnings.map((w) => (
              <Badge key={`${w.code}-${w.keyword ?? ''}`} tone={w.severity === 'high' ? 'red' : 'amber'} title={w.message}>
                {w.keyword ? `“${w.keyword}” ` : ''}
                {w.code === 'KEYWORD_STUFFING' ? 'stuffing' : 'high density'}
              </Badge>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button icon={<Check className="size-4" aria-hidden />} onClick={() => onUse(result.field, result.text)}>
              Use this text
            </Button>
            <CopyButton text={result.text} label="Copy AI version" what="AI version" variant="secondary" size="md">
              Copy
            </CopyButton>
          </div>
        </div>
      )}
    </div>
  );
}
