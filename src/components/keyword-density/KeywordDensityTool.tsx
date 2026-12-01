'use client';

import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { BarChart3, LoaderCircle, RotateCcw, ScanSearch, Sparkles, TextSearch } from 'lucide-react';
import type { RewriteField } from '@/types/ai';
import type { AppAuditRequest, AppAuditResponse } from '@/types/appAudit';
import type { KeywordDensityAnalyzeRequest, KeywordDensityAnalyzeResponse } from '@/types/keywordDensity';
import type { ScreenshotReport } from '@/types/screenshotText';
import { screenshotCaptions } from '@/lib/keyword-density/coverage';
import { readAuditPrefill } from '@/lib/keyword-density/prefill';
import { analyzeErrorMessage, storeRequestErrorMessage, useAnalyzeKeywords, useAuditApp } from '@/lib/keyword-density/api';
import { APP_STORE_EXAMPLE, FIELD_HINTS, PASTE_EXAMPLE, PLAY_EXAMPLE, REPLACE_WITH_EXAMPLE_PROMPT } from '@/lib/keyword-density/content';
import {
  cleanKeyword,
  DEFAULT_FORM_VALUES,
  EMPTY_FIELDS,
  keywordDensityFormSchema,
  toAnalyzeRequest,
  VALIDATION_MESSAGES,
  type KeywordDensityFormValues,
} from '@/lib/keyword-density/schema';
import { LANGUAGES, LIMITS, STORE_FIELDS, STORE_LABELS } from '@/lib/keyword-density/stores';
import { useAppPicker } from '@/lib/keyword-density/useAppPicker';
import { Alert, Button, Panel } from '../ui';
import { AppAuditPanel } from './AppAuditPanel';
import { AuditedAppHeader } from './AuditedAppHeader';
import { FieldInput } from './FieldInput';
import { formatNumber } from './format';
import { KeywordDensityResults } from './KeywordDensityResults';
import { LanguageSelect } from './LanguageSelect';
import { ModeTabs, type InputTab } from './ModeTabs';
import { tabId, tabPanelId } from './SegmentedTabs';
import { StoreToggle } from './StoreToggle';
import { TargetKeywordsInput } from './TargetKeywordsInput';

const PASTE_ROWS = 12;
const FULL_DESCRIPTION_ROWS = 8;
const PROMO_ROWS = 3;
/** App Store name + subtitle sit side by side from `sm`; every other field is full width. */
const HALF_WIDTH_FIELDS = new Set(['title', 'subtitle']);
const KEYWORD_FIELD_LIMIT = STORE_FIELDS.appStore.find((f) => f.field === 'keywordField')?.limit ?? 100;
const PICK_APP_FIRST = 'Pick an app from the list, or paste its store link or app ID.';

interface AnalysisResult {
  id: number;
  data: KeywordDensityAnalyzeResponse;
  request: KeywordDensityAnalyzeRequest;
  /** Set when the result came from the app audit (App search tab). */
  audit?: AppAuditResponse;
}

interface Failure {
  error: unknown;
  kind: 'analyze' | 'audit';
}

const plural = (n: number, word: string) => `${formatNumber(n)} ${word}${n === 1 ? '' : 's'}`;

const announce = (data: KeywordDensityAnalyzeResponse) =>
  `Analysis complete: ${plural(data.stats.totalWords, 'word')}, ${plural(data.keywords['1'].length, 'keyword')}, ${plural(data.warnings.length, 'warning')}.`;

const prefersReducedMotion = () => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Anything the user typed that "Try an example" would overwrite. */
const hasUserInput = (values: KeywordDensityFormValues) =>
  Boolean(values.text.trim()) || values.targetKeywords.length > 0 || Object.values(values.fields).some((v) => v.trim());

/** The /analyze request an app audit stands for: highlights and the competitor compare read the listing from it. */
const auditedRequest = (response: AppAuditResponse): KeywordDensityAnalyzeRequest =>
  ({
    mode: 'fields',
    store: response.app.store,
    fields: response.fields,
    language: response.analysis.language,
    targetKeywords: response.analysis.targets.map((t) => t.keyword),
  }) as KeywordDensityAnalyzeRequest;

/**
 * Keyword density checker: an app audit (App search tab, POST /api/v1/keyword-density/app) or fields / paste input
 * (POST /api/v1/keyword-density/analyze).
 */
export function KeywordDensityTool() {
  const id = useId();
  const { control, register, handleSubmit, setValue, getValues, clearErrors, trigger, formState } = useForm<KeywordDensityFormValues>({
    resolver: zodResolver(keywordDensityFormSchema),
    defaultValues: DEFAULT_FORM_VALUES,
  });
  const { errors } = formState;
  const mode = useWatch({ control, name: 'mode' });
  const store = useWatch({ control, name: 'store' });
  const fields = useWatch({ control, name: 'fields' });
  const text = useWatch({ control, name: 'text' });

  const [tab, setTab] = useState<InputTab>('app');
  const picker = useAppPicker();
  const [pickError, setPickError] = useState(false);

  // A prefilled link (from Tool 2 or a shared input): fill App search once on load. Never audits by itself.
  const { setQuery: prefillQuery, setCountry: prefillCountry } = picker;
  useEffect(() => {
    const prefill = readAuditPrefill(window.location.search);
    if (!prefill) return;
    prefillQuery(prefill.app);
    if (prefill.country) prefillCountry(prefill.country);
    if (prefill.language) setValue('language', prefill.language);
    if (prefill.targetKeywords.length) setValue('targetKeywords', prefill.targetKeywords);
    // Run once on mount only: later edits are the user's.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const analysis = useAnalyzeKeywords();
  const audit = useAuditApp();
  const pending = analysis.isPending || audit.isPending;
  const [result, setResult] = useState<AnalysisResult | null>(null);
  // The last failure stays on screen (above any earlier results) until a run succeeds, so a Retry that is in
  // flight keeps its button, and its keyboard focus, in place.
  const [failure, setFailure] = useState<Failure | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const resultsRef = useRef<HTMLDivElement>(null);
  const resultsHeadingRef = useRef<HTMLHeadingElement>(null);
  const focusResultsNext = useRef(false);
  const keepScrollNext = useRef(false);
  // The audited app's screenshot report (coverage map). Kept across the re-score it causes; cleared by a new run.
  const [shots, setShots] = useState<ScreenshotReport | null>(null);

  // Bring a new result into view (on phones it starts below the form). After a successful Retry, the Retry
  // button is gone, so focus moves to the results heading instead of dropping to <body>.
  useEffect(() => {
    if (!result) return;
    if (keepScrollNext.current) {
      keepScrollNext.current = false; // a re-score in place (screenshot text added): the reader stays where they are
      return;
    }
    resultsRef.current?.scrollIntoView?.({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    if (focusResultsNext.current) {
      focusResultsNext.current = false;
      resultsHeadingRef.current?.focus({ preventScroll: true });
    }
  }, [result]);

  const run = (request: KeywordDensityAnalyzeRequest, onSuccess?: () => void) => {
    setAnnouncement('');
    analysis.mutate(request, {
      onSuccess: (data) => {
        setFailure(null);
        setResult((previous) => ({ id: (previous?.id ?? 0) + 1, data, request }));
        setAnnouncement(announce(data));
        onSuccess?.();
      },
      onError: (error) => setFailure({ error, kind: 'analyze' }),
    });
  };

  const runAudit = (request: AppAuditRequest, onSuccess?: () => void) => {
    setAnnouncement('');
    audit.mutate(request, {
      onSuccess: (response) => {
        const data = response.analysis;
        setFailure(null);
        setShots(null);
        setResult((previous) => ({ id: (previous?.id ?? 0) + 1, data, request: auditedRequest(response), audit: response }));
        setAnnouncement(`App audit of ${response.app.title} complete: ASO Text Score ${data.score?.total ?? 0}. ${announce(data)}`);
        onSuccess?.();
      },
      onError: (error) => setFailure({ error, kind: 'audit' }),
    });
  };

  const submitAudit = async () => {
    if (!(await trigger('targetKeywords'))) return;
    const target = picker.target;
    if (!target) {
      setPickError(true);
      return;
    }
    setPickError(false);
    const values = getValues();
    const targets = values.targetKeywords.map(cleanKeyword).filter(Boolean);
    const keywordField = values.fields.keywordField;
    runAudit({
      input: target.input,
      store: target.store,
      country: picker.country,
      language: values.language,
      ...(targets.length ? { targetKeywords: targets } : {}),
      ...(target.store === 'appStore' && keywordField.trim() ? { keywordField } : {}),
    });
  };

  const submitAnalysis = handleSubmit((values) => {
    setShots(null);
    run(toAnalyzeRequest(values));
  });

  /** Screenshot text read for the audited app: re-score the same listing with its captions (score version 2). */
  const addScreenshots = (report: ScreenshotReport) => {
    setShots(report);
    if (!result || result.request.mode !== 'fields') return;
    const request = { ...result.request, screenshotCaptions: screenshotCaptions(report) };
    const keptAudit = result.audit;
    analysis.mutate(request, {
      onSuccess: (data) => {
        setFailure(null);
        keepScrollNext.current = true;
        setResult((previous) => ({ id: (previous?.id ?? 0) + 1, data, request, audit: keptAudit ? { ...keptAudit, analysis: data } : undefined }));
        setAnnouncement(`Screenshot text added: ASO Text Score ${data.score?.total ?? 0}.`);
      },
      onError: (error) => setFailure({ error, kind: 'analyze' }),
    });
  };
  const submit = () => (tab === 'app' ? submitAudit() : submitAnalysis());

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    // The submit button stays focusable while a request runs (aria-disabled), so Enter in a field could still submit.
    if (pending) return;
    void submit();
  };

  const onFormKeyDown = (e: KeyboardEvent<HTMLFormElement>) => {
    if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    if (!pending) void submit();
  };

  const changeTab = (next: InputTab) => {
    setTab(next);
    if (next !== 'app') setValue('mode', next);
    setPickError(false);
    clearErrors();
  };

  /** "Edit in Fields mode": the audited listing text goes into the Fields form, ready to change and re-analyze. */
  const editAuditedListing = (response: AppAuditResponse) => {
    const keywordField = response.app.store === 'appStore' ? getValues('fields.keywordField') : '';
    setValue('store', response.app.store);
    setValue('fields', { ...EMPTY_FIELDS, keywordField, ...response.fields });
    changeTab('fields');
    document.getElementById(tabId(id, 'fields'))?.focus();
  };

  /** "Use this text" in the AI rewrite: the listing with the new text goes into Fields mode and is analyzed again. */
  const applyRewrite = (field: RewriteField, newText: string) => {
    if (!result || result.request.mode !== 'fields') return;
    const previous = result.request;
    const nextFields = { ...previous.fields, [field]: newText };
    setValue('store', previous.store);
    setValue('language', previous.language ?? DEFAULT_FORM_VALUES.language);
    setValue('fields', { ...EMPTY_FIELDS, ...nextFields });
    setValue('targetKeywords', previous.targetKeywords ?? []);
    changeTab('fields');
    run({ ...previous, fields: nextFields });
  };

  const fillExample = () => {
    if (hasUserInput(getValues()) && !window.confirm(REPLACE_WITH_EXAMPLE_PROMPT)) return;
    clearErrors();
    if (mode === 'paste') {
      setValue('text', PASTE_EXAMPLE.text);
      setValue('targetKeywords', PASTE_EXAMPLE.targetKeywords);
      return;
    }
    const example = store === 'play' ? PLAY_EXAMPLE : APP_STORE_EXAMPLE;
    setValue('fields', { ...getValues('fields'), ...example.fields });
    setValue('targetKeywords', example.targetKeywords);
  };

  const retry = () => {
    // The alert, and the focused Retry button in it, unmount on success: send focus to the results heading.
    const focusResults = () => {
      focusResultsNext.current = true;
    };
    if (failure?.kind === 'audit') {
      if (audit.variables) runAudit(audit.variables, focusResults);
    } else if (analysis.variables) {
      run(analysis.variables, focusResults);
    }
  };

  const fieldsId = `${id}-field`;
  const resultContext = result
    ? [result.data.store ? STORE_LABELS[result.data.store] : 'Pasted text', LANGUAGES.find((l) => l.code === result.data.language)?.name].filter(Boolean).join(' · ')
    : '';
  const resultAudit = result?.audit;

  return (
    <div className="relative mx-auto mt-12 max-w-6xl space-y-6 text-left">
      <Panel
        label={
          <>
            <TextSearch className="size-3.5" aria-hidden /> Keyword density checker
          </>
        }
      >
        <form noValidate onSubmit={onSubmit} onKeyDown={onFormKeyDown} aria-label="Keyword density checker" className="p-4 sm:p-6">
          <ModeTabs idPrefix={id} value={tab} onChange={changeTab} />

          <div role="tabpanel" id={tabPanelId(id, tab)} aria-labelledby={tabId(id, tab)} className="mt-5 space-y-5">
            {tab === 'app' && (
              <div className="space-y-2">
                <AppAuditPanel state={picker} idPrefix={id} />
                {pickError && !picker.target && (
                  <p className="text-xs font-medium text-red-700" role="alert" data-testid="pick-app-error">
                    {PICK_APP_FIRST}
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-end gap-4">
              {tab === 'fields' && (
                <StoreToggle
                  value={store}
                  onChange={(next) => {
                    setValue('store', next);
                    clearErrors('fields');
                  }}
                />
              )}
              <Controller control={control} name="language" render={({ field }) => <LanguageSelect value={field.value} onChange={field.onChange} />} />
            </div>

            {tab === 'app' ? (
              picker.store === 'appStore' && (
                <FieldInput
                  id={`${id}-audit-keywordField`}
                  label="Keyword field (optional)"
                  limit={KEYWORD_FIELD_LIMIT}
                  hint="Apple keeps it private: type yours from App Store Connect to check its use and wasted characters."
                  value={fields.keywordField}
                  registration={register('fields.keywordField')}
                />
              )
            ) : tab === 'fields' ? (
              <div className="grid gap-5 sm:grid-cols-2">
                {STORE_FIELDS[store].map((f) => (
                  <FieldInput
                    key={`${store}-${f.field}`}
                    id={`${fieldsId}-${f.field}`}
                    label={f.label}
                    limit={f.limit}
                    indexed={f.indexed}
                    hint={FIELD_HINTS[store][f.field]}
                    value={fields[f.field]}
                    // "Enter text in at least one field" sits on the first field: typing in any field re-checks all.
                    registration={register(`fields.${f.field}`, {
                      deps: STORE_FIELDS[store].filter((other) => other.field !== f.field).map((other) => `fields.${other.field}` as const),
                    })}
                    error={errors.fields?.[f.field]?.message}
                    rows={f.field === 'fullDescription' ? FULL_DESCRIPTION_ROWS : f.field === 'promotionalText' ? PROMO_ROWS : undefined}
                    className={store === 'appStore' && HALF_WIDTH_FIELDS.has(f.field) ? '' : 'sm:col-span-2'}
                  />
                ))}
              </div>
            ) : (
              <FieldInput
                id={`${id}-text`}
                label="Text to analyze"
                limit={LIMITS.maxPasteChars}
                hint="Paste a description, a draft or a blog post."
                placeholder="Paste your text here…"
                value={text}
                registration={register('text')}
                error={errors.text?.message}
                rows={PASTE_ROWS}
              />
            )}

            <Controller
              control={control}
              name="targetKeywords"
              render={({ field, fieldState }) => (
                <TargetKeywordsInput
                  id={`${id}-targets`}
                  value={field.value}
                  onChange={field.onChange}
                  // An error without its own message sits on an item: a keyword over the length limit.
                  error={fieldState.error ? (fieldState.error.message ?? VALIDATION_MESSAGES.targetTooLong) : undefined}
                />
              )}
            />

            {tab !== 'app' && (
              <label className="flex w-fit items-center gap-2 text-sm text-fg-2">
                <input type="checkbox" {...register('removeStopWords')} className="size-4 accent-accent" />
                Remove stop words (the, and, for, …)
              </label>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stroke-subtle pt-5">
              {tab === 'app' ? (
                <p className="text-xs text-caption">The first target keyword is scored as your main keyword.</p>
              ) : (
                <Button variant="secondary" icon={<Sparkles className="size-4" aria-hidden />} onClick={fillExample}>
                  Try an example
                </Button>
              )}
              <div className="flex items-center gap-3">
                <span className="hidden text-xs text-caption sm:inline" aria-hidden>
                  Ctrl / ⌘ + Enter
                </span>
                <Button type="submit" loading={pending} icon={<ScanSearch className="size-4" aria-hidden />} aria-keyshortcuts="Control+Enter Meta+Enter">
                  {tab === 'app' ? 'Audit app' : 'Analyze'}
                </Button>
              </div>
            </div>
          </div>
        </form>
      </Panel>

      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>

      <div ref={resultsRef} className="scroll-mt-20 space-y-4" aria-busy={pending || undefined}>
        {failure !== null && (
          <Alert tone="error" testId="analyze-error">
            <p className="text-sm font-medium">{failure.kind === 'audit' ? 'App audit failed' : 'Analysis failed'}</p>
            <p className="mt-0.5 text-sm">{failure.kind === 'audit' ? storeRequestErrorMessage(failure.error) : analyzeErrorMessage(failure.error)}</p>
            {result && <p className="mt-0.5 text-sm">The results below are from your previous analysis.</p>}
            <Button variant="secondary" size="sm" className="mt-2" loading={pending} icon={<RotateCcw className="size-4" aria-hidden />} onClick={retry}>
              Retry
            </Button>
          </Alert>
        )}
        {result ? (
          <Panel
            label={
              <>
                <BarChart3 className="size-3.5" aria-hidden />
                <h2 ref={resultsHeadingRef} tabIndex={-1} className="text-xs font-medium text-fg-3">
                  Results
                </h2>
                {resultContext && <span className="text-caption">· {resultContext}</span>}
                {pending && <LoaderCircle className="ml-auto size-3.5 animate-spin" aria-label="Analyzing" />}
              </>
            }
          >
            <div className={pending ? 'opacity-60 transition-opacity' : ''}>
              {resultAudit && <AuditedAppHeader key={`app-${result.id}`} audit={resultAudit} onEdit={() => editAuditedListing(resultAudit)} />}
              <KeywordDensityResults
                key={result.id}
                data={result.data}
                request={result.request}
                audit={resultAudit ? { country: resultAudit.app.country, appId: resultAudit.app.appId, app: resultAudit.app } : undefined}
                onUseRewrite={applyRewrite}
                screenshots={resultAudit ? { report: shots, onReport: addScreenshots } : undefined}
              />
            </div>
          </Panel>
        ) : pending && failure === null ? (
          <Panel>
            <p className="flex items-center justify-center gap-2 py-12 text-sm text-fg-3">
              <LoaderCircle className="size-4 animate-spin" aria-label="Analyzing" />
              {audit.isPending ? 'Fetching the store listing and scoring it…' : 'Analyzing your text…'}
            </p>
          </Panel>
        ) : null}
      </div>
    </div>
  );
}
