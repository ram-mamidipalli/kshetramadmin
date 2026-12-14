import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { AdminLanguage, TourPackage, TourRequest } from '../types';
import {
  getLangField,
  LanguageTabs,
  resolveBaseField,
  setLangField,
} from './LanguageTabs';
import { R2MediaUploader } from './R2MediaUploader';

const FALLBACK_TOUR_PHOTO =
  'https://images.unsplash.com/photo-1582510003544-4d00b7f74220?auto=format&fit=crop&w=800&q=80';

export function ToursPanel() {
  const [subTab, setSubTab] = useState<'packages' | 'requests'>('packages');
  const [editLang, setEditLang] = useState<AdminLanguage>('en');
  const [tours, setTours] = useState<TourPackage[]>([]);
  const [tourRequests, setTourRequests] = useState<TourRequest[]>([]);
  const [notice, setNotice] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  const [tourForm, setTourForm] = useState<Partial<TourPackage>>({
    title: '',
    subtitle: '',
    duration_label: '3 Days · 2 Nights',
    price_inr: 4999,
    city: 'Tirupati',
    image_url: '',
  });

  const loadData = async () => {
    const [tRes, reqRes] = await Promise.all([
      supabase.from('tour_packages').select('*').order('id', { ascending: false }),
      supabase.from('tour_requests').select('*').order('created_at', { ascending: false }).limit(100),
    ]);
    if (tRes.data) setTours(tRes.data as TourPackage[]);
    if (reqRes.data) setTourRequests(reqRes.data as TourRequest[]);
  };

  useEffect(() => {
    loadData();
  }, []);

  const saveTour = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setNotice(null);
    const resolvedTitle = resolveBaseField(tourForm.translations, 'title', tourForm.title ?? '');
    const resolvedSubtitle = resolveBaseField(
      tourForm.translations,
      'subtitle',
      tourForm.subtitle ?? ''
    );
    if (!resolvedTitle || !resolvedSubtitle) {
      setNotice({ type: 'error', text: 'Please fill in both Title and Highlights/Subtitle.' });
      return;
    }

    const payload = {
      title: resolvedTitle,
      subtitle: resolvedSubtitle,
      duration_label:
        resolveBaseField(
          tourForm.translations,
          'duration_label',
          tourForm.duration_label ?? ''
        ) || '3 Days',
      price_inr: Number(tourForm.price_inr ?? 4999),
      city: tourForm.city?.trim() || 'Tirupati',
      image_url: tourForm.image_url?.trim() || null,
      translations: tourForm.translations ?? {},
    };

    const { error } = tourForm.id
      ? await supabase.from('tour_packages').update(payload).eq('id', tourForm.id)
      : await supabase.from('tour_packages').insert(payload);

    if (error) {
      setNotice({ type: 'error', text: error.message });
    } else {
      setNotice({
        type: 'ok',
        text: tourForm.id ? 'Tour package updated!' : 'New tour package published!',
      });
      setTourForm({
        title: '',
        subtitle: '',
        duration_label: '3 Days · 2 Nights',
        price_inr: 4999,
        city: 'Tirupati',
        image_url: '',
        translations: {},
      });
      await loadData();
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Spiritual Tours &amp; Custom Yatra Requests</h1>
          <p className="page-sub">
            Create curated pilgrimage packages (shown as visual cards in the app) and quote user-requested custom yatras.
          </p>
        </div>
      </div>

      {notice ? <div className={`notice ${notice.type}`}>{notice.text}</div> : null}

      <div className="pill-tabs">
        <button
          className={`pill-tab ${subTab === 'packages' ? 'active' : ''}`}
          onClick={() => setSubTab('packages')}>
          Tour Packages ({tours.length})
        </button>
        <button
          className={`pill-tab ${subTab === 'requests' ? 'active' : ''}`}
          onClick={() => setSubTab('requests')}>
          Custom Tour Requests ({tourRequests.length})
        </button>
      </div>

      {subTab === 'packages' ? (
        <>
          <form className="card" onSubmit={saveTour}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <h3 style={{ margin: 0 }}>{tourForm.id ? 'Edit Tour Package' : 'Add Spiritual Tour Package'}</h3>
              {tourForm.id ? (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() =>
                    setTourForm({
                      title: '',
                      subtitle: '',
                      duration_label: '3 Days · 2 Nights',
                      price_inr: 4999,
                      city: 'Tirupati',
                      image_url: '',
                      translations: {},
                    })
                  }>
                  Cancel Edit
                </button>
              ) : null}
            </div>

            <LanguageTabs
              activeLang={editLang}
              onChange={setEditLang}
              translations={tourForm.translations}
              primaryFields={['title', 'subtitle']}
            />

            <div className="grid-2">
              <div className="field">
                <label>Package Title ({editLang.toUpperCase()})</label>
                <input
                  className="input"
                  placeholder="e.g., Kashi Vishwanath & Ayodhya Yatra"
                  value={getLangField(tourForm.translations, editLang, 'title', tourForm.title ?? '')}
                  onChange={(e) =>
                    setTourForm({
                      ...tourForm,
                      title: editLang === 'en' ? e.target.value : tourForm.title,
                      translations: setLangField(
                        tourForm.translations,
                        editLang,
                        'title',
                        e.target.value
                      ),
                    })
                  }
                />
              </div>
              <div className="field">
                <label>Sacred City / Region</label>
                <input
                  className="input"
                  placeholder="e.g., Varanasi & Ayodhya"
                  value={tourForm.city ?? ''}
                  onChange={(e) => setTourForm({ ...tourForm, city: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Duration ({editLang.toUpperCase()})</label>
                <input
                  className="input"
                  placeholder="e.g., 4 Days · 3 Nights"
                  value={getLangField(
                    tourForm.translations,
                    editLang,
                    'duration_label',
                    tourForm.duration_label ?? ''
                  )}
                  onChange={(e) =>
                    setTourForm({
                      ...tourForm,
                      duration_label: editLang === 'en' ? e.target.value : tourForm.duration_label,
                      translations: setLangField(
                        tourForm.translations,
                        editLang,
                        'duration_label',
                        e.target.value
                      ),
                    })
                  }
                />
              </div>
              <div className="field">
                <label>Price per Devotee (INR)</label>
                <input
                  className="input"
                  type="number"
                  value={tourForm.price_inr ?? 4999}
                  onChange={(e) => setTourForm({ ...tourForm, price_inr: Number(e.target.value) })}
                />
              </div>
              <div className="field" style={{ gridColumn: '1 / -1' }}>
                <label>Itinerary Highlights ({editLang.toUpperCase()})</label>
                <input
                  className="input"
                  placeholder="Includes VIP Darshan, Temple Stay, Ganga Aarti & Pandit guidance"
                  value={getLangField(
                    tourForm.translations,
                    editLang,
                    'subtitle',
                    tourForm.subtitle ?? ''
                  )}
                  onChange={(e) =>
                    setTourForm({
                      ...tourForm,
                      subtitle: editLang === 'en' ? e.target.value : tourForm.subtitle,
                      translations: setLangField(
                        tourForm.translations,
                        editLang,
                        'subtitle',
                        e.target.value
                      ),
                    })
                  }
                />
              </div>
              <div className="field" style={{ gridColumn: '1 / -1' }}>
                <R2MediaUploader
                  label="Tour Card Cover Image (Upload to R2 or URL)"
                  value={tourForm.image_url ?? ''}
                  onChange={(url) => setTourForm({ ...tourForm, image_url: url })}
                  accept="image/*"
                  folder="images"
                  previewKind="image"
                />
              </div>
            </div>
            <button className="btn btn-primary" style={{ marginTop: 12 }} type="submit">
              {tourForm.id ? 'Update Tour Package' : 'Save Tour Package'}
            </button>
          </form>

          {/* Visual Cards Grid of Tour Packages */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(275px, 1fr))',
              gap: 16,
            }}>
            {tours.map((t) => (
              <div
                key={t.id}
                className="card"
                style={{
                  padding: 0,
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                }}>
                <div>
                  <div
                    style={{
                      position: 'relative',
                      height: 148,
                      background: '#5A0808',
                    }}>
                    <img
                      src={t.image_url || FALLBACK_TOUR_PHOTO}
                      alt={t.title}
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        display: 'block',
                      }}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        background: 'linear-gradient(to top, rgba(25,6,4,0.8), rgba(25,6,4,0.18))',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        padding: 12,
                      }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                        <span
                          style={{
                            background: '#F3D27A',
                            color: '#2A1800',
                            fontWeight: 800,
                            fontSize: 11,
                            padding: '4px 10px',
                            borderRadius: 999,
                          }}>
                          {t.duration_label}
                        </span>
                        <span
                          style={{
                            background: 'rgba(255,255,255,0.9)',
                            color: '#710000',
                            fontWeight: 700,
                            fontSize: 11,
                            padding: '4px 10px',
                            borderRadius: 999,
                          }}>
                          📍 {t.city}
                        </span>
                      </div>
                      <div style={{ color: '#FFFFFF', fontWeight: 800, fontSize: 16 }}>
                        ₹{Number(t.price_inr).toLocaleString('en-IN')} / person
                      </div>
                    </div>
                  </div>

                  <div style={{ padding: 14 }}>
                    <div style={{ fontWeight: 800, fontSize: 16, marginBottom: 4 }}>{t.title}</div>
                    <div style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.45 }}>
                      {t.subtitle}
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    padding: '10px 14px',
                    borderTop: '1px solid var(--border)',
                    display: 'flex',
                    gap: 8,
                  }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ flex: 1 }}
                    onClick={() => setTourForm(t)}>
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={async () => {
                      await supabase.from('tour_packages').delete().eq('id', t.id);
                      await loadData();
                    }}>
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      ) : null}

      {subTab === 'requests' ? (
        <div className="card table-wrap">
          <h3 style={{ marginTop: 0 }}>Custom Spiritual Tour Requests ({tourRequests.length})</h3>
          {tourRequests.length === 0 ? (
            <p style={{ color: 'var(--muted)' }}>
              No custom tour requests submitted yet. Devotees can request a custom itinerary under Explore → Spiritual Tour Packages.
            </p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Destination &amp; Contact</th>
                  <th>Travelers, Budget &amp; Notes</th>
                  <th>Status</th>
                  <th>Admin Quote / Reply</th>
                </tr>
              </thead>
              <tbody>
                {tourRequests.map((req) => (
                  <tr key={req.id}>
                    <td>
                      <strong>{req.destination}</strong>
                      <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                        From: {req.departure_city || '—'} · Date: {req.preferred_date || 'Flexible'} ({req.duration_days} days)
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                        Phone: {req.contact_phone || '—'}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontSize: 12 }}>
                        <strong>{req.travelers_count} Travelers</strong>{' '}
                        {req.budget_range || req.budget_label
                          ? `· Budget: ${req.budget_range || req.budget_label}`
                          : ''}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                        {req.itinerary_notes || 'No extra itinerary notes'}
                      </div>
                    </td>
                    <td>
                      <select
                        className="select"
                        value={req.status}
                        onChange={async (e) => {
                          await supabase
                            .from('tour_requests')
                            .update({ status: e.target.value })
                            .eq('id', req.id);
                          await loadData();
                        }}>
                        <option value="pending">pending</option>
                        <option value="quoted">quoted</option>
                        <option value="confirmed">confirmed</option>
                        <option value="completed">completed</option>
                        <option value="cancelled">cancelled</option>
                      </select>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <input
                          className="input"
                          style={{ minWidth: 165 }}
                          defaultValue={req.admin_note ?? ''}
                          placeholder="Add price/schedule quote..."
                          onBlur={async (e) => {
                            const val = e.target.value.trim();
                            if (val !== (req.admin_note ?? '')) {
                              await supabase
                                .from('tour_requests')
                                .update({ admin_note: val })
                                .eq('id', req.id);
                              await loadData();
                            }
                          }}
                        />
                        <button
                          type="button"
                          className="btn btn-danger"
                          onClick={async () => {
                            await supabase.from('tour_requests').delete().eq('id', req.id);
                            await loadData();
                          }}>
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ) : null}
    </div>
  );
}
