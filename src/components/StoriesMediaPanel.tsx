import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { AdminLanguage, StoryItem } from '../types';
import {
  getLangField,
  LanguageTabs,
  listFilledLanguages,
  resolveBaseField,
  setLangField,
} from './LanguageTabs';
import { R2MediaUploader } from './R2MediaUploader';

const EMPTY_FORM: Partial<StoryItem> = {
  slug: '',
  title: '',
  telugu_subtitle: '',
  category: 'music',
  media_type: 'audio',
  duration_label: '6 min chant',
  artist_or_author: '',
  summary: '',
  sanskrit_sloka: '',
  body_text: '',
  cover_image_url: '',
  media_url: '',
  is_featured: false,
  show_on_home: true,
  is_published: true,
  translations: {},
};

function slugify(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function StoriesMediaPanel() {
  const [items, setItems] = useState<StoryItem[]>([]);
  const [filterCat, setFilterCat] = useState<string>('all');
  const [editLang, setEditLang] = useState<AdminLanguage>('en');
  const [form, setForm] = useState<Partial<StoryItem>>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  const loadItems = async () => {
    const { data, error } = await supabase
      .from('stories')
      .select('*')
      .order('id', { ascending: false });
    if (!error && data) {
      setItems(data as StoryItem[]);
    }
  };

  useEffect(() => {
    loadItems();
  }, []);

  const visibleItems =
    filterCat === 'all' ? items : items.filter((i) => i.category === filterCat);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedTitle = resolveBaseField(form.translations, 'title', form.title ?? '');
    const resolvedSummary = resolveBaseField(form.translations, 'summary', form.summary ?? '');
    const resolvedBody = resolveBaseField(form.translations, 'body_text', form.body_text ?? '');

    if (!resolvedTitle || !resolvedSummary || !resolvedBody) {
      setNotice({
        type: 'error',
        text: 'Title, Summary, and Body Text are required (in at least one language).',
      });
      return;
    }

    setSaving(true);
    setNotice(null);
    try {
      const generatedSlug =
        form.slug?.trim() || `${slugify(resolvedTitle) || 'story'}-${Date.now().toString().slice(-4)}`;
      const payload = {
        slug: generatedSlug,
        title: resolvedTitle,
        telugu_subtitle: resolveBaseField(form.translations, 'subtitle', form.telugu_subtitle ?? ''),
        category: form.category ?? 'music',
        media_type: form.media_type ?? 'audio',
        duration_label:
          resolveBaseField(form.translations, 'duration_label', form.duration_label ?? '') || '5 min',
        artist_or_author: form.artist_or_author?.trim() ?? '',
        summary: resolvedSummary,
        sanskrit_sloka: resolveBaseField(form.translations, 'sanskrit_sloka', form.sanskrit_sloka ?? ''),
        body_text: resolvedBody,
        cover_image_url: form.cover_image_url?.trim() || null,
        media_url: form.media_url?.trim() || null,
        is_featured: Boolean(form.is_featured),
        show_on_home: form.show_on_home !== false,
        is_published: form.is_published !== false,
        translations: form.translations ?? {},
      };

      const { error } = form.id
        ? await supabase.from('stories').update(payload).eq('id', form.id)
        : await supabase.from('stories').insert(payload);

      if (error) {
        setNotice({ type: 'error', text: error.message });
      } else {
        setNotice({
          type: 'ok',
          text: form.id ? 'Updated multi-language story/music item!' : 'Published new story/music item!',
        });
        setForm(EMPTY_FORM);
        await loadItems();
      }
    } finally {
      setSaving(false);
    }
  };

  const toggleShowOnHome = async (s: StoryItem) => {
    await supabase
      .from('stories')
      .update({ show_on_home: !(s.show_on_home !== false) })
      .eq('id', s.id);
    await loadItems();
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Delete this story / music track?')) return;
    const { error } = await supabase.from('stories').delete().eq('id', id);
    if (error) {
      setNotice({ type: 'error', text: error.message });
    } else {
      await loadItems();
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Spiritual Stories, Slokas & Music</h1>
          <p className="page-sub">
            Upload stories & audio in English, తెలుగు, and हिन्दी, and select which ones appear on the Home page.
          </p>
        </div>
      </div>

      {notice ? <div className={`notice ${notice.type}`}>{notice.text}</div> : null}

      <form className="card" onSubmit={handleSave}>
        <h3 style={{ marginTop: 0, marginBottom: 12 }}>
          {form.id ? `Edit Item: ${form.title}` : 'Create Story / Music Track'}
        </h3>

        <LanguageTabs
          activeLang={editLang}
          onChange={setEditLang}
          translations={form.translations}
          primaryFields={['title', 'summary', 'body_text']}
        />

        <div className="grid-2">
          <div className="field">
            <label>Title ({editLang.toUpperCase()})</label>
            <input
              className="input"
              value={getLangField(form.translations, editLang, 'title', form.title ?? '')}
              onChange={(e) =>
                setForm({
                  ...form,
                  title: editLang === 'en' ? e.target.value : form.title,
                  translations: setLangField(form.translations, editLang, 'title', e.target.value),
                })
              }
              placeholder="e.g. Sri Venkatesa Suprabhatam"
            />
          </div>
          <div className="field">
            <label>Subtitle ({editLang.toUpperCase()})</label>
            <input
              className="input"
              value={getLangField(form.translations, editLang, 'subtitle', form.telugu_subtitle ?? '')}
              onChange={(e) =>
                setForm({
                  ...form,
                  telugu_subtitle: editLang === 'en' ? e.target.value : form.telugu_subtitle,
                  translations: setLangField(form.translations, editLang, 'subtitle', e.target.value),
                })
              }
              placeholder="e.g. శ్రీ వేంకటేశ్వర సుప్రభాతం"
            />
          </div>
          <div className="field">
            <label>Category</label>
            <select
              className="select"
              value={form.category ?? 'music'}
              onChange={(e) =>
                setForm({ ...form, category: e.target.value as StoryItem['category'] })
              }>
              <option value="music">Devotional Music & Bhajans</option>
              <option value="audio">Audio Story</option>
              <option value="video">Video Story</option>
              <option value="sloka">Sloka & Mantra</option>
              <option value="book">Sacred Book</option>
              <option value="yoga">Meditation & Yoga</option>
              <option value="featured">Featured Spotlight</option>
            </select>
          </div>
          <div className="field">
            <label>Media Player Type</label>
            <select
              className="select"
              value={form.media_type ?? 'audio'}
              onChange={(e) =>
                setForm({ ...form, media_type: e.target.value as StoryItem['media_type'] })
              }>
              <option value="audio">Audio Player (MP3/M4A)</option>
              <option value="video">Video Player (MP4/WebM)</option>
              <option value="read">Text / Sloka Read</option>
              <option value="practice">Guided Practice</option>
            </select>
          </div>
          <div className="field">
            <label>Duration Label ({editLang.toUpperCase()})</label>
            <input
              className="input"
              value={getLangField(form.translations, editLang, 'duration_label', form.duration_label ?? '')}
              onChange={(e) =>
                setForm({
                  ...form,
                  duration_label: editLang === 'en' ? e.target.value : form.duration_label,
                  translations: setLangField(form.translations, editLang, 'duration_label', e.target.value),
                })
              }
              placeholder="e.g. 12 min chant"
            />
          </div>
          <div className="field">
            <label>Artist / Author / Tradition</label>
            <input
              className="input"
              value={form.artist_or_author ?? ''}
              onChange={(e) => setForm({ ...form, artist_or_author: e.target.value })}
              placeholder="e.g. Kshetram Nada Sangha"
            />
          </div>
          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <R2MediaUploader
              label="Cover Image URL (Upload to R2 or Supabase Storage)"
              value={form.cover_image_url ?? ''}
              onChange={(url) => setForm({ ...form, cover_image_url: url })}
              accept="image/*"
              folder="images"
              previewKind="image"
            />
          </div>
          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <R2MediaUploader
              label="Audio / Music / Video File URL (Upload MP3/MP4 to R2 or paste URL)"
              value={form.media_url ?? ''}
              onChange={(url) => setForm({ ...form, media_url: url })}
              accept="audio/*,video/*"
              folder={form.media_type === 'video' ? 'videos' : 'music'}
              previewKind={form.media_type === 'video' ? 'video' : 'audio'}
            />
          </div>
          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <label>Short Summary ({editLang.toUpperCase()})</label>
            <input
              className="input"
              value={getLangField(form.translations, editLang, 'summary', form.summary ?? '')}
              onChange={(e) =>
                setForm({
                  ...form,
                  summary: editLang === 'en' ? e.target.value : form.summary,
                  translations: setLangField(form.translations, editLang, 'summary', e.target.value),
                })
              }
            />
          </div>
          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <label>Sloka / Mantra Verse ({editLang.toUpperCase()} · Optional)</label>
            <input
              className="input"
              value={getLangField(form.translations, editLang, 'sanskrit_sloka', form.sanskrit_sloka ?? '')}
              onChange={(e) =>
                setForm({
                  ...form,
                  sanskrit_sloka: editLang === 'en' ? e.target.value : form.sanskrit_sloka,
                  translations: setLangField(form.translations, editLang, 'sanskrit_sloka', e.target.value),
                })
              }
            />
          </div>
          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <label>Full Body Text / Lyrics / Story ({editLang.toUpperCase()})</label>
            <textarea
              className="textarea"
              value={getLangField(form.translations, editLang, 'body_text', form.body_text ?? '')}
              onChange={(e) =>
                setForm({
                  ...form,
                  body_text: editLang === 'en' ? e.target.value : form.body_text,
                  translations: setLangField(form.translations, editLang, 'body_text', e.target.value),
                })
              }
            />
          </div>
        </div>

        <div style={{ display: 'flex', gap: 16, marginTop: 12, flexWrap: 'wrap' }}>
          <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13 }}>
            <input
              type="checkbox"
              checked={form.show_on_home !== false}
              onChange={(e) => setForm({ ...form, show_on_home: e.target.checked })}
            />
            Show in Home Spiritual Stories Carousel
          </label>
          <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13 }}>
            <input
              type="checkbox"
              checked={Boolean(form.is_featured)}
              onChange={(e) => setForm({ ...form, is_featured: e.target.checked })}
            />
            Featured Spotlight (Stories Top Carousel)
          </label>
          <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13 }}>
            <input
              type="checkbox"
              checked={form.is_published !== false}
              onChange={(e) => setForm({ ...form, is_published: e.target.checked })}
            />
            Published (Visible to users)
          </label>
        </div>

        <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
          <button className="btn btn-primary" type="submit" disabled={saving}>
            {saving ? 'Saving...' : form.id ? 'Update Item' : 'Publish Item'}
          </button>
          {form.id ? (
            <button className="btn btn-secondary" type="button" onClick={() => setForm(EMPTY_FORM)}>
              Cancel Edit
            </button>
          ) : null}
        </div>
      </form>

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <h3 style={{ margin: 0 }}>Library ({visibleItems.length})</h3>
          <div className="pill-tabs" style={{ marginBottom: 0 }}>
            {[
              ['all', 'All'],
              ['music', 'Music'],
              ['audio', 'Audio'],
              ['video', 'Video'],
              ['sloka', 'Slokas'],
              ['book', 'Books'],
              ['yoga', 'Yoga'],
            ].map(([val, lbl]) => (
              <button
                key={val}
                className={`pill-tab ${filterCat === val ? 'active' : ''}`}
                onClick={() => setFilterCat(val)}>
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="table-wrap" style={{ marginTop: 14 }}>
          <table>
            <thead>
              <tr>
                <th>Title</th>
                <th>Category & Languages</th>
                <th>Media</th>
                <th>Home & Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {visibleItems.map((s) => {
                const langs = listFilledLanguages(s.translations);
                return (
                  <tr key={s.id}>
                    <td>
                      <strong>{s.title}</strong>
                      <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                        {s.telugu_subtitle} · {s.duration_label}
                      </div>
                    </td>
                    <td>
                      <span className="badge">{s.category}</span>
                      <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 4 }}>
                        {langs.length > 0 ? langs.map((l) => l.toUpperCase()).join(', ') : 'EN'}
                      </div>
                    </td>
                    <td>
                      {s.media_url ? (
                        <span className="badge ok">Media URL</span>
                      ) : (
                        <span style={{ color: 'var(--muted)', fontSize: 12 }}>Text only</span>
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <span className={`badge ${s.show_on_home !== false ? 'ok' : ''}`}>
                          {s.show_on_home !== false ? 'On Home' : 'Stories Tab Only'}
                        </span>
                        <span className={`badge ${s.is_published ? 'ok' : 'danger'}`}>
                          {s.is_published ? 'Published' : 'Draft'}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button className="btn btn-gold" onClick={() => toggleShowOnHome(s)}>
                          {s.show_on_home !== false ? 'Hide Home' : 'Show Home'}
                        </button>
                        <button
                          className="btn btn-secondary"
                          onClick={() =>
                            setForm({
                              ...EMPTY_FORM,
                              ...s,
                              translations: s.translations ?? {},
                            })
                          }>
                          Edit
                        </button>
                        <button className="btn btn-danger" onClick={() => handleDelete(s.id)}>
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
