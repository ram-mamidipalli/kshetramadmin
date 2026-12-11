import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { StoryItem } from '../types';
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
  is_published: true,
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
    if (!form.title?.trim() || !form.summary?.trim() || !form.body_text?.trim()) {
      setNotice({ type: 'error', text: 'Title, Summary, and Body Text are required.' });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const generatedSlug =
        form.slug?.trim() || `${slugify(form.title)}-${Date.now().toString().slice(-4)}`;
      const payload = {
        slug: generatedSlug,
        title: form.title.trim(),
        telugu_subtitle: form.telugu_subtitle?.trim() ?? '',
        category: form.category ?? 'music',
        media_type: form.media_type ?? 'audio',
        duration_label: form.duration_label?.trim() || '5 min',
        artist_or_author: form.artist_or_author?.trim() ?? '',
        summary: form.summary.trim(),
        sanskrit_sloka: form.sanskrit_sloka?.trim() ?? '',
        body_text: form.body_text.trim(),
        cover_image_url: form.cover_image_url?.trim() || null,
        media_url: form.media_url?.trim() || null,
        is_featured: Boolean(form.is_featured),
        is_published: form.is_published !== false,
      };

      const { error } = form.id
        ? await supabase.from('stories').update(payload).eq('id', form.id)
        : await supabase.from('stories').insert(payload);

      if (error) {
        setNotice({ type: 'error', text: error.message });
      } else {
        setNotice({
          type: 'ok',
          text: form.id ? 'Updated story/music item!' : 'Published new story/music item!',
        });
        setForm(EMPTY_FORM);
        await loadItems();
      }
    } finally {
      setSaving(false);
    }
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
          <h1 className="page-title">Stories, Slokas & Devotional Music</h1>
          <p className="page-sub">
            Manage audio bhajans, devotional music, stories, videos, slokas, and sacred books with Cloudflare R2 media uploads.
          </p>
        </div>
      </div>

      {notice ? <div className={`notice ${notice.type}`}>{notice.text}</div> : null}

      <form className="card" onSubmit={handleSave}>
        <h3 style={{ marginTop: 0, marginBottom: 12 }}>
          {form.id ? `Edit Item: ${form.title}` : 'Create Story / Music Track'}
        </h3>
        <div className="grid-2">
          <div className="field">
            <label>Title</label>
            <input
              className="input"
              value={form.title ?? ''}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Sri Venkatesa Suprabhatam"
            />
          </div>
          <div className="field">
            <label>Telugu / Regional Subtitle</label>
            <input
              className="input"
              value={form.telugu_subtitle ?? ''}
              onChange={(e) => setForm({ ...form, telugu_subtitle: e.target.value })}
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
            <label>Duration Label</label>
            <input
              className="input"
              value={form.duration_label ?? ''}
              onChange={(e) => setForm({ ...form, duration_label: e.target.value })}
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
              label="Cover Image URL (Upload to R2 or paste URL)"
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
            <label>Short Summary</label>
            <input
              className="input"
              value={form.summary ?? ''}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
            />
          </div>
          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <label>Sanskrit / Telugu Sloka (Optional)</label>
            <input
              className="input"
              value={form.sanskrit_sloka ?? ''}
              onChange={(e) => setForm({ ...form, sanskrit_sloka: e.target.value })}
            />
          </div>
          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <label>Full Body Text / Lyrics / Commentary</label>
            <textarea
              className="textarea"
              value={form.body_text ?? ''}
              onChange={(e) => setForm({ ...form, body_text: e.target.value })}
            />
          </div>
        </div>
        <div style={{ display: 'flex', gap: 16, marginTop: 12, flexWrap: 'wrap' }}>
          <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13 }}>
            <input
              type="checkbox"
              checked={Boolean(form.is_featured)}
              onChange={(e) => setForm({ ...form, is_featured: e.target.checked })}
            />
            Featured on Home & Stories Top Carousel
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
                <th>Category</th>
                <th>Media</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {visibleItems.map((s) => (
                <tr key={s.id}>
                  <td>
                    <strong>{s.title}</strong>
                    <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                      {s.telugu_subtitle} · {s.duration_label}
                    </div>
                  </td>
                  <td>
                    <span className="badge">{s.category}</span>
                  </td>
                  <td>
                    {s.media_url ? (
                      <span className="badge ok">R2 / URL Attached</span>
                    ) : (
                      <span style={{ color: 'var(--muted)', fontSize: 12 }}>Text only</span>
                    )}
                  </td>
                  <td>
                    <span className={`badge ${s.is_published ? 'ok' : 'danger'}`}>
                      {s.is_published ? 'Published' : 'Draft'}
                    </span>
                  </td>
                  <td>
                    <div className="row-actions">
                      <button className="btn btn-secondary" onClick={() => setForm(s)}>
                        Edit
                      </button>
                      <button className="btn btn-danger" onClick={() => handleDelete(s.id)}>
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

