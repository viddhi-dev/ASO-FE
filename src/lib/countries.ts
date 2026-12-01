// Country names come from Intl (browser or Node); the list of supported storefronts
// will come from the API once store fetchers exist.
const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });

export function countryName(code: string): string {
  try {
    return regionNames.of(code.toUpperCase()) ?? code.toUpperCase();
  } catch {
    return code.toUpperCase();
  }
}

export function countryLabel(code: string): string {
  return `${countryName(code)} (${code.toUpperCase()})`;
}

/**
 * App Store storefronts (Google Play is available in nearly all of them), lower-case ISO 3166-1 alpha-2. The API
 * accepts any ISO code; a store without that storefront answers APP_NOT_FOUND.
 */
export const STORE_COUNTRY_CODES: readonly string[] = (
  'ae ag ai al am ao ar at au az ba bb bd be bf bg bh bj bm bn bo br bs bt bw by bz ca cd cg ch ci cl cm cn co cr cv cy cz ' +
  'de dk dm do dz ec ee eg es fi fj fm fr ga gb gd ge gh gm gr gt gw gy hk hn hr hu id ie il in iq is it jm jo jp ke kg kh ' +
  'kn kr kw ky kz la lb lc lk lr lt lu lv ly ma md me mg mk ml mm mn mo mr ms mt mu mv mw mx my mz na ne ng ni nl no np nr ' +
  'nz om pa pe pg ph pk pl pt pw py qa ro rs ru rw sa sb sc se sg si sk sl sn sr st sv sz tc td th tj tm tn to tr tt tw tz ' +
  'ua ug us uy uz vc ve vg vn vu ye za zm zw'
).split(' ');

/** Store countries as Select options, sorted by English name. */
export const storeCountryOptions = () =>
  STORE_COUNTRY_CODES.map((code) => ({ value: code, label: countryLabel(code) })).sort((a, b) => a.label.localeCompare(b.label, 'en'));
