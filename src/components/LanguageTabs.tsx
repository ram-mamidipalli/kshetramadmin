import type { AdminLanguage, TranslationsMap } from '../types';

export const ADMIN_LANGUAGES: { code: AdminLanguage; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'te', label: 'తెలుగు (Telugu)' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
];

export function LanguageTabs({
  activeLang,
  onChange,
  translations,
  primaryFields = ['title', 'name', 'tithi'],
}: {
  activeLang: AdminLanguage;
  onChange: (lang: AdminLanguage) => void;
  translations?: TranslationsMap;
  primaryFields?: string[];
}) {
  const hasContent = (lang: AdminLanguage) => {
    const bucket = translations?.[lang];
    if (!bucket) return false;
    return primaryFields.some((f) => Boolean(bucket[f]?.trim())) || Object.values(bucket).some((v) => Boolean(v?.trim()));
  };

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
        padding: '10px 12px',
        borderRadius: 12,
        background: 'var(--parchment)',
        border: '1px solid var(--border)',
        marginBottom: 12,
      }}>
      <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--muted)' }}>
        Content Language Version (users see their selected language automatically):
      </span>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {ADMIN_LANGUAGES.map((lang) => {
          const active = activeLang === lang.code;
          const filled = hasContent(lang.code);
          return (
            <button
              key={lang.code}
              type="button"
              onClick={() => onChange(lang.code)}
              style={{
                padding: '6px 12px',
                borderRadius: 999,
                border: active ? '1px solid var(--maroon)' : '1px solid var(--border)',
                background: active ? 'var(--maroon)' : '#fff',
                color: active ? '#fff' : 'var(--text)',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}>
              <span>{lang.label}</span>
              {filled ? (
                <span
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: 99,
                    background: active ? '#ffe8c2' : '#16a34a',
                  }}
                />
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function getLangField(
  translations: TranslationsMap | undefined,
  lang: AdminLanguage,
  field: string,
  baseFallback = ''
): string {
  const val = translations?.[lang]?.[field];
  if (val !== undefined) return val;
  return lang === 'en' ? baseFallback : '';
}

export function setLangField(
  translations: TranslationsMap | undefined,
  lang: AdminLanguage,
  field: string,
  value: string
): TranslationsMap {
  return {
    ...(translations ?? {}),
    [lang]: {
      ...(translations?.[lang] ?? {}),
      [field]: value,
    },
  };
}

export function resolveBaseField(
  translations: TranslationsMap | undefined,
  field: string,
  currentBase = ''
): string {
  return (
    translations?.en?.[field]?.trim() ||
    translations?.te?.[field]?.trim() ||
    translations?.hi?.[field]?.trim() ||
    currentBase.trim()
  );
}

export function listFilledLanguages(translations?: TranslationsMap): AdminLanguage[] {
  const langs: AdminLanguage[] = [];
  (['en', 'te', 'hi'] as AdminLanguage[]).forEach((l) => {
    const bucket = translations?.[l];
    if (bucket && Object.values(bucket).some((v) => Boolean(v?.trim()))) {
      langs.push(l);
    }
  });
  return langs;
}
