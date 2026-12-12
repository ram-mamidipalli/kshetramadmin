import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { AdminLanguage, DailyBanner, TranslationsMap } from '../types';
import {
  getLangField,
  LanguageTabs,
  listFilledLanguages,
  resolveBaseField,
  setLangField,
} from './LanguageTabs';
import { R2MediaUploader } from './R2MediaUploader';

const ROUTE_OPTIONS = [
  { label: 'No Tap Navigation (Info Only)', value: '' },
  { label: 'Puja & Seva Tab', value: '/(tabs)/puja' },
  { label: 'Stories & Audio Tab', value: '/(tabs)/stories' },
  { label: 'Explore Communities & Events Tab', value: '/(tabs)/explore' },
  { label: 'Pooja Store Tab', value: '/(tabs)/store' },
  { label: 'Digital Japa Mala', value: '/japa' },
];

type BannerForm = {
  id?: number;
  title: string;
  subtitle: string;
  badge_label: string;
  image_url: string;
  action_route: string;
  display_order: number;
  is_active: boolean;
  translations?: TranslationsMap;
};

const EMPTY_FORM: BannerForm = {
  title: '',
  subtitle: '',
  badge_label: '24H UPDATE',
  image_url: '',
  action_route: '',
  display_order: 1,
  is_active: true,
  translations: {},
};

function formatRemaining(expiresAt: string, isActive: boolean): { live: boolean; label: string } {
  if (!isActive) return { live: false, label: 'Paused' };
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  if (diffMs <= 0) return { live: false, label: 'Expired (24h ended)' };
  const totalMins = Math.floor(diffMs / 60000);
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return { live: true, label: `Live · ${hours}h ${mins}m left` };
}

export function DailyBannersPanel() {
  const [rows, setRows] = useState<DailyBanner[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editLang, setEditLang] = useState<AdminLanguage>('en');
  const [form, setForm] = useState<BannerForm>(EMPTY_FORM);
  const [notice, setNotice] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  const loadBanners = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('daily_banners')
      .select('*')
      .order('is_active', { ascending: false })
      .order('expires_at', { ascending: false })
      .order('display_order', { ascending: true });
    if (!error && data) {
      setRows(data as DailyBanner[]);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadBanners();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedTitle = resolveBaseField(form.translations, 'title', form.title);
    if (!resolvedTitle) {
      setNotice({ type: 'error', text: 'Banner headline/title is required (in at least one language).' });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const now = new Date();
      const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000);
      const payload: Record<string, unknown> = {
        title: resolvedTitle,
        subtitle: resolveBaseField(form.translations, 'subtitle', form.subtitle),
        badge_label: resolveBaseField(form.translations, 'badge_label', form.badge_label) || '24H UPDATE',
        image_url: form.image_url.trim() || null,
        action_route: form.action_route.trim(),
        display_order: Number(form.display_order) || 0,
        is_active: form.is_active,
        translations: form.translations ?? {},
      };
      if (!form.id) {
        payload.published_at = now.toISOString();
        payload.expires_at = expiresAt.toISOString();
      }

      const { error } = form.id
        ? await supabase.from('daily_banners').update(payload).eq('id', form.id)
        : await supabase.from('daily_banners').insert(payload);

      if (error) {
        setNotice({ type: 'error', text: error.message });
      } else {
        setNotice({
          type: 'ok',
          text: form.id
            ? 'Daily banner updated!'
            : 'Daily banner published! It will stay live on Home for the next 24 hours.',
        });
        setForm(EMPTY_FORM);
        await loadBanners();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleRepublish24h = async (row: DailyBanner) => {
    if (!row.id) return;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const { error } = await supabase
      .from('daily_banners')
      .update({
        is_active: true,
        published_at: now.toISOString(),
        expires_at: expiresAt.toISOString(),
      })
      .eq('id', row.id);
    if (error) {
      setNotice({ type: 'error', text: error.message });
    } else {
      setNotice({ type: 'ok', text: `"${row.title}" republished live for another 24 hours.` });
      await loadBanners();
    }
  };

  const handleToggleActive = async (row: DailyBanner) => {
    if (!row.id) return;
    const { error } = await supabase
      .from('daily_banners')
      .update({ is_active: !row.is_active })
      .eq('id', row.id);
    if (!error) await loadBanners();
  };

  const handleDelete = async (id?: number) => {
    if (!id) return;
    const { error } = await supabase.from('daily_banners').delete().eq('id', id);
    if (error) setNotice({ type: 'error', text: error.message });
    else await loadBanners();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Daily 24-Hour News & Banner Updates</h1>
          <p className="page-sub">
            Publish temple news, festival alerts, and daily visual banners shown at the top of the Home screen. Every banner automatically expires 24 hours after publishing.
          </p>
        </div>
      </div>

      {notice ? <div className={`notice ${notice.type}`}>{notice.text}</div> : null}

      <form className="card" onSubmit={handleSave}>
        <h3 style={{ marginTop: 0, marginBottom: 12 }}>
          {form.id ? `Edit Banner #${form.id}` : 'Publish New 24-Hour Daily Banner'}
        </h3>
        <LanguageTabs
          activeLang={editLang}
          onChange={setEditLang}
          translations={form.translations}
          primaryFields={['title', 'subtitle']}
        />
        <div className="grid-2">
          <div className="field">
            <label>Headline / Title ({editLang.toUpperCase()})</label>
            <input
              className="input"
              value={getLangField(form.translations, editLang, 'title', form.title)}
              onChange={(e) =>
                setForm({
                  ...form,
                  title: editLang === 'en' ? e.target.value : form.title,
                  translations: setLangField(form.translations, editLang, 'title', e.target.value),
                })
              }
              placeholder="e.g. Vaikunta Ekadashi Special Darshan Opens"
            />
          </div>
          <div className="field">
            <label>Badge Tag ({editLang.toUpperCase()})</label>
            <input
              className="input"
              value={getLangField(form.translations, editLang, 'badge_label', form.badge_label)}
              onChange={(e) =>
                setForm({
                  ...form,
                  badge_label: editLang === 'en' ? e.target.value : form.badge_label,
                  translations: setLangField(form.translations, editLang, 'badge_label', e.target.value),
                })
              }
              placeholder="24H UPDATE / TEMPLE NEWS / FESTIVAL"
            />
          </div>
          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <label>Short Update Details ({editLang.toUpperCase()})</label>
            <textarea
              className="textarea"
              rows={2}
              value={getLangField(form.translations, editLang, 'subtitle', form.subtitle)}
              onChange={(e) =>
                setForm({
                  ...form,
                  subtitle: editLang === 'en' ? e.target.value : form.subtitle,
                  translations: setLangField(form.translations, editLang, 'subtitle', e.target.value),
                })
              }
              placeholder="Keep it concise (1-2 lines) so it looks crisp inside the Home banner card."
            />
          </div>

          <div className="field">
            <label>Tap Destination (When user taps banner)</label>
            <select
              className="select"
              value={form.action_route}
              onChange={(e) => setForm({ ...form, action_route: e.target.value })}>
              {ROUTE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label>Slide Order (Lower shows first)</label>
            <input
              type="number"
              className="input"
              value={form.display_order}
              onChange={(e) => setForm({ ...form, display_order: Number(e.target.value) })}
            />
          </div>

          <div style={{ gridColumn: '1 / -1' }}>
            <R2MediaUploader
              label="Banner Picture (Recommended wide 16:9 or 2:1 image)"
              value={form.image_url}
              onChange={(url) => setForm({ ...form, image_url: url })}
              accept="image/*"
              folder="banners"
              previewKind="image"
            />
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, marginTop: 14, alignItems: 'center', flexWrap: 'wrap' }}>
          <button className="btn btn-primary" type="submit" disabled={saving}>
            {saving ? 'Saving...' : form.id ? 'Save Banner Changes' : 'Publish Live for 24 Hours'}
          </button>
          {form.id ? (
            <button
              className="btn btn-secondary"
              type="button"
              onClick={() => setForm(EMPTY_FORM)}>
              Cancel Edit
            </button>
          ) : null}
        </div>
      </form>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Published Banners ({rows.length})</h3>
        {loading ? (
          <p>Loading banners...</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Preview</th>
                  <th>Headline & Update</th>
                  <th>24h Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const status = formatRemaining(r.expires_at, r.is_active);
                  return (
                    <tr key={r.id}>
                      <td style={{ width: 120 }}>
                        {r.image_url ? (
                          <img
                            src={r.image_url}
                            alt={r.title}
                            style={{
                              width: 112,
                              height: 62,
                              objectFit: 'cover',
                              borderRadius: 8,
                              border: '1px solid var(--border)',
                            }}
                          />
                        ) : (
                          <div
                            style={{
                              width: 112,
                              height: 62,
                              borderRadius: 8,
                              background: 'var(--maroon)',
                              color: '#ffe8c2',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: 11,
                              fontWeight: 700,
                            }}>
                            Text Banner
                          </div>
                        )}
                      </td>
                      <td>
                        <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--maroon)' }}>
                          {r.badge_label} · Order #{r.display_order} ·{' '}
                          {listFilledLanguages(r.translations).map((l) => l.toUpperCase()).join(', ') || 'EN'}
                        </div>
                        <div style={{ fontWeight: 700 }}>{r.title}</div>
                        <div style={{ fontSize: 12, color: 'var(--muted)' }}>{r.subtitle}</div>
                      </td>
                      <td>
                        <span className={`badge ${status.live ? 'ok' : ''}`}>{status.label}</span>
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            className="btn btn-gold"
                            type="button"
                            onClick={() => handleRepublish24h(r)}>
                            Republish 24h
                          </button>
                          <button
                            className="btn btn-secondary"
                            type="button"
                            onClick={() =>
                              setForm({
                                id: r.id,
                                title: r.title,
                                subtitle: r.subtitle,
                                badge_label: r.badge_label,
                                image_url: r.image_url ?? '',
                                action_route: r.action_route ?? '',
                                display_order: r.display_order,
                                is_active: r.is_active,
                                translations: r.translations ?? {},
                              })
                            }>
                            Edit
                          </button>
                          <button
                            className="btn btn-secondary"
                            type="button"
                            onClick={() => handleToggleActive(r)}>
                            {r.is_active ? 'Pause' : 'Resume'}
                          </button>
                          <button
                            className="btn btn-danger"
                            type="button"
                            onClick={() => handleDelete(r.id)}>
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={4} style={{ color: 'var(--muted)' }}>
                      No daily banners created yet.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
