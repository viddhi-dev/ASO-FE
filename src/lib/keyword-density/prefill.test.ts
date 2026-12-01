import { describe, expect, it } from 'vitest';
import { auditPrefillHref, readAuditPrefill } from './prefill';

const LINK = 'https://apps.apple.com/us/app/calm/id571800810';

describe('audit prefill links', () => {
  it('round-trips app, country, language and keywords', () => {
    const href = auditPrefillHref({ app: LINK, country: 'gb', language: 'en', targetKeywords: ['sleep', 'meditation app'] });
    expect(href.startsWith('/tools/aso-keyword-density-checker?')).toBe(true);
    expect(readAuditPrefill(href.split('?')[1])).toEqual({ app: LINK, country: 'gb', language: 'en', targetKeywords: ['sleep', 'meditation app'] });
  });

  it('drops bad values and needs an app', () => {
    expect(readAuditPrefill('?country=gb')).toBeNull();
    expect(readAuditPrefill(`?app=${encodeURIComponent(LINK)}&country=usa&lang=xx&kw=${encodeURIComponent(` a ,,${'x'.repeat(51)},a`)}`)).toEqual({
      app: LINK,
      country: undefined,
      language: undefined,
      targetKeywords: ['a'],
    });
  });

  it('keeps at most 10 keywords', () => {
    const kw = Array.from({ length: 12 }, (_, i) => `k${i}`).join(',');
    expect(readAuditPrefill(`?app=x&kw=${kw}`)?.targetKeywords).toHaveLength(10);
  });
});
