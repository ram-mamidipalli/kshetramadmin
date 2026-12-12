import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { AdminLanguage, ExclusiveItem } from '../types';
import {
  getLangField,
  LanguageTabs,
  listFilledLanguages,
  resolveBaseField,
  setLangField,
} from './LanguageTabs';
import { R2MediaUploader } from './R2MediaUploader';

const ROUTE_DESTINATIONS = [
  { label: 'Puja & Seva Tab', value: '/(tabs)/puja' },
  { label: 'Stories & Audio Tab', value: '/(tabs)/stories' },
  { label: 'Explore Communities & Events Tab', value: '/(tabs)/explore' },
  { label: 'Nearby Verified Pandits', value: '/pandits' },
  { label: 'Pooja Store Tab', value: '/(tabs)/store' },
  { label: 'Digital Japa Mala', value: '/japa' },
];

const EMPTY_EXCLUSIVE: ExclusiveItem = {
  tag: 'EXCLUSIVE',
  title: '',
  subtitle: '',
  bg_color: '#5A0808',
  image_url: '',
  target_route: '/(tabs)/puja',
  show_on_home: true,
  is_active: true,
  display_order: 1,
  translations: {},
};

export function ExclusivesPanel() {
  const [items, setItems] = useState<ExclusiveItem[]>([]);
  const [form, setForm] = useState<ExclusiveItem>(EMPTY_EXCLUSIVE);
  const [editLang, setEditLang] = useState<AdminLanguage>('en');
  const [customRoute, setCustomRoute] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  const loadItems = async () => {
    const { data, error } = await supabase
      .from('exclusives')
      .select('*')
      .order('display_order', { ascending: true })
      .order('id', { ascending: false });
    if (!error && data) {
      setItems(data as ExclusiveItem[]);
    }
  };

  useEffect(() => {
    loadItems();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedTitle = resolveBaseField(form.translations, 'title', form.title);
    const resolvedTag = resolveBaseField(form.translations, 'tag', form.tag) || 'EXCLUSIVE';
    const resolvedSubtitle = resolveBaseField(form.translations, 'subtitle', form.subtitle);

    if (!resolvedTitle) {
      setNotice({ type: 'error', text: 'Exclusive Title is required (in at least one language).' });
      return;
    }

    setSaving(true);
    setNotice(null);
    try {
      const payload = {
        tag: resolvedTag,
        title: resolvedTitle,
        subtitle: resolvedSubtitle,
        bg_color: form.bg_color || '#5A0808',
        image_url: form.image_url?.trim() || null,
        target_route: customRoute.trim() || form.target_route || '/(tabs)/puja',
        show_on_home: Boolean(form.show_on_home),
        is_active: Boolean(form.is_active),
        display_order: Number(form.display_order) || 0,
        translations: form.translations ?? {},
      };

      const { error } = form.id
        ? await supabase.from('exclusives').update(payload).eq('id', form.id)
        : await supabase.from('exclusives').insert(payload);

      if (error) {
        setNotice({ type: 'error', text: error.message });
      } else {
        setNotice({
          type: 'ok',
          text: form.id ? 'Exclusive updated!' : 'Exclusive published!',
        });
        setForm(EMPTY_EXCLUSIVE);
        setCustomRoute('');
        await loadItems();
      }
    } finally {
      setSaving(false);
    }
  };

  const toggleShowOnHome = async (item: ExclusiveItem) => {
    if (!item.id) return;
    await supabase
      .from('exclusives')
      .update({ show_on_home: !item.show_on_home })
      .eq('id', item.id);
    await loadItems();
  };

  const toggleActive = async (item: ExclusiveItem) => {
    if (!item.id) return;
    await supabase.from('exclusives').update({ is_active: !item.is_active }).eq('id', item.id);
    await loadItems();
  };

  const handleDelete = async (id?: number) => {
    if (!id || !confirm('Delete this Exclusive card?')) return;
    await supabase.from('exclusives').delete().eq('id', id);
    await loadItems();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Home Exclusives Manager</h1>
          <p className="page-sub">
            Choose exactly which Exclusive spotlight cards appear on the Home page, customize their redirect link, and upload localized content in English, తెలుగు, and हिन्दी.
          </p>
        </div>
      </div>

      {notice ? <div className={`notice ${notice.type}`}>{notice.text}</div> : null}

      <form className="card" onSubmit={handleSave}>
        <h3 style={{ marginTop: 0, marginBottom: 12 }}>
          {form.id ? `Edit Exclusive: ${form.title}` : 'Add / Configure Exclusive Card'}
        </h3>

        <LanguageTabs
          activeLang={editLang}
          onChange={setEditLang}
          translations={form.translations}
          primaryFields={['title', 'tag']}
        />

        <div className="grid-2">
          <div className="field">
            <label>Badge Tag ({editLang.toUpperCase()})</label>
            <input
              className="input"
              value={getLangField(form.translations, editLang, 'tag', form.tag)}
              onChange={(e) =>
                setForm({
                  ...form,
                  tag: editLang === 'en' ? e.target.value : form.tag,
                  translations: setLangField(form.translations, editLang, 'tag', e.target.value),
                })
              }
              placeholder="LIVE PUJA / AUDIO SERIES / SPECIAL"
            />
          </div>

          <div className="field">
            <label>Title ({editLang.toUpperCase()})</label>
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
              placeholder="e.g. Karthika Homam Sankalpam"
            />
          </div>

          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <label>Subtitle / Summary ({editLang.toUpperCase()})</label>
            <input
              className="input"
              value={getLangField(form.translations, editLang, 'subtitle', form.subtitle)}
              onChange={(e) =>
                setForm({
                  ...form,
                  subtitle: editLang === 'en' ? e.target.value : form.subtitle,
                  translations: setLangField(form.translations, editLang, 'subtitle', e.target.value),
                })
              }
              placeholder="Short enticing copy shown on the Exclusive card"
            />
          </div>

          <div className="field">
            <label>Redirect Screen Preset</label>
            <select
              className="select"
              value={form.target_route}
              onChange={(e) => {
                setForm({ ...form, target_route: e.target.value });
                setCustomRoute('');
              }}>
              {ROUTE_DESTINATIONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label} ({r.value})
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label>Custom Redirect Path / URL (Optional, e.g. /story/5 or /community/10)</label>
            <input
              className="input"
              value={customRoute}
              onChange={(e) => setCustomRoute(e.target.value)}
              placeholder="/story/5 or https://..."
            />
          </div>

          <div className="field">
            <label>Card Background Color</label>
            <input
              className="input"
              value={form.bg_color}
              onChange={(e) => setForm({ ...form, bg_color: e.target.value })}
              placeholder="#5A0808"
            />
          </div>

          <div className="field">
            <label>Display Order</label>
            <input
              type="number"
              className="input"
              value={form.display_order}
              onChange={(e) => setForm({ ...form, display_order: Number(e.target.value) })}
            />
          </div>

          <div style={{ gridColumn: '1 / -1' }}>
            <R2MediaUploader
              label="Optional Background Image"
              value={form.image_url ?? ''}
              onChange={(url) => setForm({ ...form, image_url: url })}
              accept="image/*"
              folder="images"
              previewKind="image"
            />
          </div>
        </div>

        <div style={{ display: 'flex', gap: 16, marginTop: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
            <input
              type="checkbox"
              checked={form.show_on_home}
              onChange={(e) => setForm({ ...form, show_on_home: e.target.checked })}
            />
            Show on Home Page
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
            />
            Active
          </label>
        </div>

        <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
          <button className="btn btn-primary" type="submit" disabled={saving}>
            {saving ? 'Saving...' : form.id ? 'Save Exclusive' : 'Publish Exclusive'}
          </button>
          {form.id ? (
            <button
              className="btn btn-secondary"
              type="button"
              onClick={() => {
                setForm(EMPTY_EXCLUSIVE);
                setCustomRoute('');
              }}>
              Cancel Edit
            </button>
          ) : null}
        </div>
      </form>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>All Exclusives ({items.length})</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Order</th>
                <th>Exclusive Card</th>
                <th>Redirects To</th>
                <th>Languages</th>
                <th>Home Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const langs = listFilledLanguages(item.translations);
                return (
                  <tr key={item.id}>
                    <td>#{item.display_order}</td>
                    <td>
                      <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--maroon)' }}>
                        {item.tag}
                      </div>
                      <strong>{item.title}</strong>
                      <div style={{ fontSize: 12, color: 'var(--muted)' }}>{item.subtitle}</div>
                    </td>
                    <td><code>{item.target_route}</code></td>
                    <td>
                      {langs.length > 0 ? langs.map((l) => l.toUpperCase()).join(', ') : 'EN'}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <span className={`badge ${item.show_on_home ? 'ok' : ''}`}>
                          {item.show_on_home ? 'Shown on Home' : 'Hidden on Home'}
                        </span>
                        <span className={`badge ${item.is_active ? 'ok' : ''}`}>
                          {item.is_active ? 'Active' : 'Paused'}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          className="btn btn-gold"
                          type="button"
                          onClick={() => toggleShowOnHome(item)}>
                          {item.show_on_home ? 'Hide from Home' : 'Show on Home'}
                        </button>
                        <button
                          className="btn btn-secondary"
                          type="button"
                          onClick={() => {
                            setForm({
                              ...EMPTY_EXCLUSIVE,
                              ...item,
                              translations: item.translations ?? {},
                            });
                            setCustomRoute(
                              ROUTE_DESTINATIONS.some((d) => d.value === item.target_route)
                                ? ''
                                : item.target_route
                            );
                          }}>
                          Edit
                        </button>
                        <button
                          className="btn btn-secondary"
                          type="button"
                          onClick={() => toggleActive(item)}>
                          {item.is_active ? 'Pause' : 'Activate'}
                        </button>
                        <button
                          className="btn btn-danger"
                          type="button"
                          onClick={() => handleDelete(item.id)}>
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
