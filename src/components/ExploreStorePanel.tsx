import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type {
  AdminLanguage,
  LocalEvent,
  SellerApplication,
  StoreOrder,
  StoreProduct,
  SupportTicket,
  TourPackage,
  TourRequest,
  WallpaperItem,
} from '../types';
import {
  getLangField,
  LanguageTabs,
  resolveBaseField,
  setLangField,
} from './LanguageTabs';
import { R2MediaUploader } from './R2MediaUploader';

export function ExploreStorePanel() {
  const [tab, setTab] = useState<
    'products' | 'orders' | 'events' | 'tours' | 'tour_requests' | 'wallpapers' | 'sellers' | 'support'
  >('products');
  const [editLang, setEditLang] = useState<AdminLanguage>('en');
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [orders, setOrders] = useState<StoreOrder[]>([]);
  const [events, setEvents] = useState<LocalEvent[]>([]);
  const [tours, setTours] = useState<TourPackage[]>([]);
  const [tourRequests, setTourRequests] = useState<TourRequest[]>([]);
  const [wallpapers, setWallpapers] = useState<WallpaperItem[]>([]);
  const [sellers, setSellers] = useState<SellerApplication[]>([]);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);
  const [notice, setNotice] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  const [prodForm, setProdForm] = useState<Partial<StoreProduct>>({
    title: '',
    subtitle: '',
    category: 'Samagri Kits',
    badge_label: 'Temple Grade',
    price_inr: 499,
    image_url: '',
    in_stock: true,
    is_active: true,
  });

  const [eventForm, setEventForm] = useState<Partial<LocalEvent>>({
    title: '',
    city: 'Tirupati',
    venue: '',
    category: 'Homams',
    event_date_label: 'Sun · 6:00 AM',
    price_inr: 0,
    passes_remaining: 50,
    is_featured: true,
    is_active: true,
  });

  const [wpForm, setWpForm] = useState<Partial<WallpaperItem>>({
    title: '',
    category: 'Temple Art',
    image_url: '',
  });

  const [tourForm, setTourForm] = useState<Partial<TourPackage>>({
    title: '',
    subtitle: '',
    duration_label: '3 Days · 2 Nights',
    price_inr: 4999,
    city: 'Tirupati',
    image_url: '',
  });

  const loadAll = async () => {
    const [p, o, e, t, tr, w, s, st] = await Promise.all([
      supabase.from('store_products').select('*').order('id', { ascending: false }),
      supabase.from('store_orders').select('*').order('created_at', { ascending: false }).limit(60),
      supabase.from('local_events').select('*').order('id', { ascending: false }),
      supabase.from('tour_packages').select('*').order('id', { ascending: false }),
      supabase.from('tour_requests').select('*').order('created_at', { ascending: false }).limit(80),
      supabase.from('wallpapers').select('*').order('id', { ascending: false }),
      supabase.from('seller_applications').select('*').order('created_at', { ascending: false }),
      supabase.from('support_tickets').select('*').order('created_at', { ascending: false }).limit(100),
    ]);
    if (p.data) setProducts(p.data as StoreProduct[]);
    if (o.data) setOrders(o.data as StoreOrder[]);
    if (e.data) setEvents(e.data as LocalEvent[]);
    if (t.data) setTours(t.data as TourPackage[]);
    if (tr.data) setTourRequests(tr.data as TourRequest[]);
    if (w.data) setWallpapers(w.data as WallpaperItem[]);
    if (s.data) setSellers(s.data as SellerApplication[]);
    if (st.data) setSupportTickets(st.data as SupportTicket[]);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const saveProduct = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const resolvedTitle = resolveBaseField(prodForm.translations, 'title', prodForm.title ?? '');
    const resolvedSubtitle = resolveBaseField(prodForm.translations, 'subtitle', prodForm.subtitle ?? '');
    if (!resolvedTitle || !resolvedSubtitle) return;
    const payload = {
      title: resolvedTitle,
      subtitle: resolvedSubtitle,
      category: prodForm.category || 'Samagri Kits',
      badge_label: resolveBaseField(prodForm.translations, 'badge_label', prodForm.badge_label ?? '') || 'Pure',
      price_inr: Number(prodForm.price_inr ?? 499),
      image_url: prodForm.image_url?.trim() || null,
      in_stock: prodForm.in_stock !== false,
      is_active: prodForm.is_active !== false,
      translations: prodForm.translations ?? {},
    };
    const { error } = prodForm.id
      ? await supabase.from('store_products').update(payload).eq('id', prodForm.id)
      : await supabase.from('store_products').insert(payload);
    if (error) setNotice({ type: 'error', text: error.message });
    else {
      setNotice({ type: 'ok', text: 'Product saved!' });
      setProdForm({ title: '', subtitle: '', category: 'Samagri Kits', badge_label: 'Temple Grade', price_inr: 499, image_url: '', in_stock: true, is_active: true, translations: {} });
      await loadAll();
    }
  };

  const saveEvent = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const resolvedTitle = resolveBaseField(eventForm.translations, 'title', eventForm.title ?? '');
    const resolvedVenue = resolveBaseField(eventForm.translations, 'venue', eventForm.venue ?? '');
    if (!resolvedTitle || !resolvedVenue) return;
    const payload = {
      title: resolvedTitle,
      city: eventForm.city?.trim() || 'Tirupati',
      venue: resolvedVenue,
      category: eventForm.category || 'Homams',
      event_date_label: resolveBaseField(eventForm.translations, 'event_date_label', eventForm.event_date_label ?? '') || 'Upcoming',
      price_inr: Number(eventForm.price_inr ?? 0),
      passes_remaining: Number(eventForm.passes_remaining ?? 50),
      is_featured: Boolean(eventForm.is_featured),
      is_active: eventForm.is_active !== false,
      translations: eventForm.translations ?? {},
    };
    const { error } = eventForm.id
      ? await supabase.from('local_events').update(payload).eq('id', eventForm.id)
      : await supabase.from('local_events').insert(payload);
    if (error) setNotice({ type: 'error', text: error.message });
    else {
      setNotice({ type: 'ok', text: 'Event saved!' });
      setEventForm({ title: '', city: 'Tirupati', venue: '', category: 'Homams', event_date_label: 'Sun · 6:00 AM', price_inr: 0, passes_remaining: 50, is_featured: true, is_active: true, translations: {} });
      await loadAll();
    }
  };

  const saveWallpaper = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!wpForm.title?.trim()) return;
    const payload = {
      title: wpForm.title.trim(),
      category: wpForm.category?.trim() || 'Temple Art',
      image_url: wpForm.image_url?.trim() || null,
    };
    const { error } = wpForm.id
      ? await supabase.from('wallpapers').update(payload).eq('id', wpForm.id)
      : await supabase.from('wallpapers').insert(payload);
    if (error) setNotice({ type: 'error', text: error.message });
    else {
      setNotice({ type: 'ok', text: 'Wallpaper saved!' });
      setWpForm({ title: '', category: 'Temple Art', image_url: '' });
      await loadAll();
    }
  };

  const saveTour = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const resolvedTitle = resolveBaseField(tourForm.translations, 'title', tourForm.title ?? '');
    const resolvedSubtitle = resolveBaseField(tourForm.translations, 'subtitle', tourForm.subtitle ?? '');
    if (!resolvedTitle || !resolvedSubtitle) return;
    const payload = {
      title: resolvedTitle,
      subtitle: resolvedSubtitle,
      duration_label: resolveBaseField(tourForm.translations, 'duration_label', tourForm.duration_label ?? '') || '3 Days',
      price_inr: Number(tourForm.price_inr ?? 4999),
      city: tourForm.city?.trim() || 'Tirupati',
      image_url: tourForm.image_url?.trim() || null,
      translations: tourForm.translations ?? {},
    };
    const { error } = tourForm.id
      ? await supabase.from('tour_packages').update(payload).eq('id', tourForm.id)
      : await supabase.from('tour_packages').insert(payload);
    if (error) setNotice({ type: 'error', text: error.message });
    else {
      setNotice({ type: 'ok', text: 'Tour package saved!' });
      setTourForm({ title: '', subtitle: '', duration_label: '3 Days · 2 Nights', price_inr: 4999, city: 'Tirupati', image_url: '', translations: {} });
      await loadAll();
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Explore, Store & Wallpapers</h1>
          <p className="page-sub">Manage Pooja Store inventory, customer orders, local temple events, tour packages, wallpapers, and seller applications.</p>
        </div>
      </div>

      {notice ? <div className={`notice ${notice.type}`}>{notice.text}</div> : null}

      <div className="pill-tabs">
        {[
          ['products', `Products (${products.length})`],
          ['orders', `Orders (${orders.length})`],
          ['events', `Events (${events.length})`],
          ['tours', `Tours (${tours.length})`],
          ['tour_requests', `Tour Requests (${tourRequests.length})`],
          ['wallpapers', `Wallpapers (${wallpapers.length})`],
          ['sellers', `Sellers (${sellers.length})`],
          ['support', `Support & Contact (${supportTickets.length})`],
        ].map(([k, lbl]) => (
          <button
            key={k}
            className={`pill-tab ${tab === k ? 'active' : ''}`}
            onClick={() => setTab(k as typeof tab)}>
            {lbl}
          </button>
        ))}
      </div>

      {tab === 'products' ? (
        <>
          <form className="card" onSubmit={saveProduct}>
            <h3 style={{ marginTop: 0 }}>{prodForm.id ? 'Edit Product' : 'Add Store Product'}</h3>
            <LanguageTabs activeLang={editLang} onChange={setEditLang} translations={prodForm.translations} primaryFields={['title', 'subtitle']} />
            <div className="grid-2">
              <div className="field">
                <label>Title ({editLang.toUpperCase()})</label>
                <input
                  className="input"
                  value={getLangField(prodForm.translations, editLang, 'title', prodForm.title ?? '')}
                  onChange={(e) =>
                    setProdForm({
                      ...prodForm,
                      title: editLang === 'en' ? e.target.value : prodForm.title,
                      translations: setLangField(prodForm.translations, editLang, 'title', e.target.value),
                    })
                  }
                />
              </div>
              <div className="field">
                <label>Category</label>
                <select className="select" value={prodForm.category ?? 'Samagri Kits'} onChange={(e) => setProdForm({ ...prodForm, category: e.target.value })}>
                  <option>Samagri Kits</option>
                  <option>Brass & Idols</option>
                  <option>Diyas & Incense</option>
                  <option>Rudraksha</option>
                </select>
              </div>
              <div className="field">
                <label>Badge ({editLang.toUpperCase()})</label>
                <input
                  className="input"
                  value={getLangField(prodForm.translations, editLang, 'badge_label', prodForm.badge_label ?? '')}
                  onChange={(e) =>
                    setProdForm({
                      ...prodForm,
                      badge_label: editLang === 'en' ? e.target.value : prodForm.badge_label,
                      translations: setLangField(prodForm.translations, editLang, 'badge_label', e.target.value),
                    })
                  }
                />
              </div>
              <div className="field">
                <label>Price (INR)</label>
                <input className="input" type="number" value={prodForm.price_inr ?? 499} onChange={(e) => setProdForm({ ...prodForm, price_inr: Number(e.target.value) })} />
              </div>
              <div className="field" style={{ gridColumn: '1 / -1' }}>
                <label>Subtitle ({editLang.toUpperCase()})</label>
                <input
                  className="input"
                  value={getLangField(prodForm.translations, editLang, 'subtitle', prodForm.subtitle ?? '')}
                  onChange={(e) =>
                    setProdForm({
                      ...prodForm,
                      subtitle: editLang === 'en' ? e.target.value : prodForm.subtitle,
                      translations: setLangField(prodForm.translations, editLang, 'subtitle', e.target.value),
                    })
                  }
                />
              </div>
              <div className="field" style={{ gridColumn: '1 / -1' }}>
                <R2MediaUploader
                  label="Product Image (R2 Upload or URL)"
                  value={prodForm.image_url ?? ''}
                  onChange={(url) => setProdForm({ ...prodForm, image_url: url })}
                  accept="image/*"
                  folder="store"
                  previewKind="image"
                />
              </div>
            </div>
            <button className="btn btn-primary" style={{ marginTop: 12 }} type="submit">Save Product</button>
          </form>

          <div className="card table-wrap">
            <table>
              <thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Actions</th></tr></thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id}>
                    <td><strong>{p.title}</strong><div style={{ fontSize: 12, color: 'var(--muted)' }}>{p.subtitle}</div></td>
                    <td>{p.category}</td>
                    <td>₹{Number(p.price_inr).toLocaleString('en-IN')}</td>
                    <td>
                      <div className="row-actions">
                        <button className="btn btn-secondary" onClick={() => setProdForm(p)}>Edit</button>
                        <button className="btn btn-danger" onClick={async () => { await supabase.from('store_products').delete().eq('id', p.id); await loadAll(); }}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}

      {tab === 'orders' ? (
        <div className="card table-wrap">
          <table>
            <thead><tr><th>Order #</th><th>Address</th><th>Total</th><th>Status</th></tr></thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td><strong>#{o.id}</strong></td>
                  <td>{o.shipping_address}</td>
                  <td>₹{Number(o.total_inr).toLocaleString('en-IN')}</td>
                  <td>
                    <select className="select" value={o.status} onChange={async (e) => { await supabase.from('store_orders').update({ status: e.target.value }).eq('id', o.id); await loadAll(); }}>
                      <option value="placed">placed</option>
                      <option value="packed">packed</option>
                      <option value="shipped">shipped</option>
                      <option value="delivered">delivered</option>
                      <option value="cancelled">cancelled</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {tab === 'events' ? (
        <>
          <form className="card" onSubmit={saveEvent}>
            <h3 style={{ marginTop: 0 }}>{eventForm.id ? 'Edit Event' : 'Add Local Event'}</h3>
            <LanguageTabs activeLang={editLang} onChange={setEditLang} translations={eventForm.translations} primaryFields={['title', 'venue']} />
            <div className="grid-2">
              <div className="field"><label>Title ({editLang.toUpperCase()})</label><input className="input" value={getLangField(eventForm.translations, editLang, 'title', eventForm.title ?? '')} onChange={(e) => setEventForm({ ...eventForm, title: editLang === 'en' ? e.target.value : eventForm.title, translations: setLangField(eventForm.translations, editLang, 'title', e.target.value) })} /></div>
              <div className="field"><label>City</label><input className="input" value={eventForm.city ?? ''} onChange={(e) => setEventForm({ ...eventForm, city: e.target.value })} /></div>
              <div className="field"><label>Venue ({editLang.toUpperCase()})</label><input className="input" value={getLangField(eventForm.translations, editLang, 'venue', eventForm.venue ?? '')} onChange={(e) => setEventForm({ ...eventForm, venue: editLang === 'en' ? e.target.value : eventForm.venue, translations: setLangField(eventForm.translations, editLang, 'venue', e.target.value) })} /></div>
              <div className="field"><label>Date Label ({editLang.toUpperCase()})</label><input className="input" value={getLangField(eventForm.translations, editLang, 'event_date_label', eventForm.event_date_label ?? '')} onChange={(e) => setEventForm({ ...eventForm, event_date_label: editLang === 'en' ? e.target.value : eventForm.event_date_label, translations: setLangField(eventForm.translations, editLang, 'event_date_label', e.target.value) })} /></div>
              <div className="field"><label>Price (INR)</label><input className="input" type="number" value={eventForm.price_inr ?? 0} onChange={(e) => setEventForm({ ...eventForm, price_inr: Number(e.target.value) })} /></div>
              <div className="field"><label>Passes Left</label><input className="input" type="number" value={eventForm.passes_remaining ?? 50} onChange={(e) => setEventForm({ ...eventForm, passes_remaining: Number(e.target.value) })} /></div>
            </div>
            <button className="btn btn-primary" style={{ marginTop: 12 }} type="submit">Save Event</button>
          </form>
          <div className="card table-wrap">
            <table>
              <thead><tr><th>Event</th><th>City & Venue</th><th>Price</th><th>Actions</th></tr></thead>
              <tbody>
                {events.map((ev) => (
                  <tr key={ev.id}>
                    <td><strong>{ev.title}</strong></td>
                    <td>{ev.city} · {ev.venue}</td>
                    <td>{Number(ev.price_inr) === 0 ? 'Free' : `₹${ev.price_inr}`}</td>
                    <td>
                      <div className="row-actions">
                        <button className="btn btn-secondary" onClick={() => setEventForm(ev)}>Edit</button>
                        <button className="btn btn-danger" onClick={async () => { await supabase.from('local_events').delete().eq('id', ev.id); await loadAll(); }}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}

      {tab === 'tours' ? (
        <>
          <form className="card" onSubmit={saveTour}>
            <h3 style={{ marginTop: 0 }}>{tourForm.id ? 'Edit Tour Package' : 'Add Tour Package'}</h3>
            <LanguageTabs activeLang={editLang} onChange={setEditLang} translations={tourForm.translations} primaryFields={['title', 'subtitle']} />
            <div className="grid-2">
              <div className="field"><label>Title ({editLang.toUpperCase()})</label><input className="input" value={getLangField(tourForm.translations, editLang, 'title', tourForm.title ?? '')} onChange={(e) => setTourForm({ ...tourForm, title: editLang === 'en' ? e.target.value : tourForm.title, translations: setLangField(tourForm.translations, editLang, 'title', e.target.value) })} /></div>
              <div className="field"><label>City</label><input className="input" value={tourForm.city ?? ''} onChange={(e) => setTourForm({ ...tourForm, city: e.target.value })} /></div>
              <div className="field"><label>Duration ({editLang.toUpperCase()})</label><input className="input" value={getLangField(tourForm.translations, editLang, 'duration_label', tourForm.duration_label ?? '')} onChange={(e) => setTourForm({ ...tourForm, duration_label: editLang === 'en' ? e.target.value : tourForm.duration_label, translations: setLangField(tourForm.translations, editLang, 'duration_label', e.target.value) })} /></div>
              <div className="field"><label>Price (INR)</label><input className="input" type="number" value={tourForm.price_inr ?? 4999} onChange={(e) => setTourForm({ ...tourForm, price_inr: Number(e.target.value) })} /></div>
              <div className="field" style={{ gridColumn: '1 / -1' }}><label>Subtitle ({editLang.toUpperCase()})</label><input className="input" value={getLangField(tourForm.translations, editLang, 'subtitle', tourForm.subtitle ?? '')} onChange={(e) => setTourForm({ ...tourForm, subtitle: editLang === 'en' ? e.target.value : tourForm.subtitle, translations: setLangField(tourForm.translations, editLang, 'subtitle', e.target.value) })} /></div>
            </div>
            <button className="btn btn-primary" style={{ marginTop: 12 }} type="submit">Save Tour</button>
          </form>
          <div className="card table-wrap">
            <table>
              <thead><tr><th>Tour</th><th>City</th><th>Price</th><th>Actions</th></tr></thead>
              <tbody>
                {tours.map((t) => (
                  <tr key={t.id}>
                    <td><strong>{t.title}</strong></td>
                    <td>{t.city} · {t.duration_label}</td>
                    <td>₹{Number(t.price_inr).toLocaleString('en-IN')}</td>
                    <td>
                      <div className="row-actions">
                        <button className="btn btn-secondary" onClick={() => setTourForm(t)}>Edit</button>
                        <button className="btn btn-danger" onClick={async () => { await supabase.from('tour_packages').delete().eq('id', t.id); await loadAll(); }}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}

      {tab === 'tour_requests' ? (
        <div className="card table-wrap">
          <h3 style={{ marginTop: 0 }}>Custom Spiritual Tour Package Requests ({tourRequests.length})</h3>
          {tourRequests.length === 0 ? (
            <p style={{ color: 'var(--muted)' }}>
              No custom tour package requests submitted yet. Users can submit requests from the Explore → Spiritual Tour section.
            </p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Destination & Dates</th>
                  <th>Travelers, Budget & Itinerary</th>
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
                        From: {req.departure_city || '—'} · Date: {req.preferred_date} ({req.duration_days} days)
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
                          await loadAll();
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
                          style={{ minWidth: 160 }}
                          defaultValue={req.admin_note ?? ''}
                          placeholder="Add price/schedule note..."
                          onBlur={async (e) => {
                            const val = e.target.value.trim();
                            if (val !== (req.admin_note ?? '')) {
                              await supabase
                                .from('tour_requests')
                                .update({ admin_note: val })
                                .eq('id', req.id);
                              await loadAll();
                            }
                          }}
                        />
                        <button
                          type="button"
                          className="btn btn-danger"
                          onClick={async () => {
                            await supabase.from('tour_requests').delete().eq('id', req.id);
                            await loadAll();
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

      {tab === 'wallpapers' ? (
        <>
          <form className="card" onSubmit={saveWallpaper}>
            <h3 style={{ marginTop: 0 }}>Add Sacred Wallpaper</h3>
            <div className="grid-2">
              <div className="field"><label>Title</label><input className="input" value={wpForm.title ?? ''} onChange={(e) => setWpForm({ ...wpForm, title: e.target.value })} /></div>
              <div className="field"><label>Category</label><input className="input" value={wpForm.category ?? ''} onChange={(e) => setWpForm({ ...wpForm, category: e.target.value })} /></div>
              <div className="field" style={{ gridColumn: '1 / -1' }}>
                <R2MediaUploader
                  label="4K Wallpaper Image (Upload to R2)"
                  value={wpForm.image_url ?? ''}
                  onChange={(url) => setWpForm({ ...wpForm, image_url: url })}
                  accept="image/*"
                  folder="wallpapers"
                  previewKind="image"
                />
              </div>
            </div>
            <button className="btn btn-primary" style={{ marginTop: 12 }} type="submit">Save Wallpaper</button>
          </form>
          <div className="card table-wrap">
            <table>
              <thead><tr><th>Title</th><th>Category</th><th>Actions</th></tr></thead>
              <tbody>
                {wallpapers.map((w) => (
                  <tr key={w.id}>
                    <td><strong>{w.title}</strong></td>
                    <td>{w.category}</td>
                    <td><button className="btn btn-danger" onClick={async () => { await supabase.from('wallpapers').delete().eq('id', w.id); await loadAll(); }}>Delete</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}

      {tab === 'sellers' ? (
        <div className="card table-wrap">
          <table>
            <thead><tr><th>Shop Name</th><th>City &amp; Phone</th><th>Categories</th><th>Status</th></tr></thead>
            <tbody>
              {sellers.map((s) => (
                <tr key={s.id}>
                  <td><strong>{s.shop_name}</strong></td>
                  <td>{s.city} · {s.phone}</td>
                  <td>{s.product_categories}</td>
                  <td>
                    <select className="select" value={s.status} onChange={async (e) => { await supabase.from('seller_applications').update({ status: e.target.value }).eq('id', s.id); await loadAll(); }}>
                      <option value="submitted">submitted</option>
                      <option value="approved">approved</option>
                      <option value="rejected">rejected</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {tab === 'support' ? (
        <div className="card table-wrap">
          <h3 style={{ marginTop: 0 }}>Contact Us &amp; Grievance Tickets ({supportTickets.length})</h3>
          {supportTickets.length === 0 ? (
            <p style={{ color: 'var(--muted)' }}>
              No support tickets submitted yet. Users can contact Kshetram from Profile → Contact Us / Grievance Officer.
            </p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Sender &amp; Category</th>
                  <th>Subject &amp; Message</th>
                  <th>Status</th>
                  <th>Admin Reply</th>
                </tr>
              </thead>
              <tbody>
                {supportTickets.map((tk) => (
                  <tr key={tk.id}>
                    <td>
                      <strong>{tk.name || 'Devotee'}</strong>
                      <div style={{ fontSize: 12, color: 'var(--muted)' }}>{tk.email}</div>
                      <span className="pill" style={{ marginTop: 4, display: 'inline-block' }}>
                        {tk.category}
                      </span>
                    </td>
                    <td>
                      <strong>{tk.subject}</strong>
                      <div style={{ fontSize: 12, color: 'var(--muted)', whiteSpace: 'pre-wrap' }}>
                        {tk.message}
                      </div>
                    </td>
                    <td>
                      <select
                        className="select"
                        value={tk.status}
                        onChange={async (e) => {
                          await supabase
                            .from('support_tickets')
                            .update({ status: e.target.value })
                            .eq('id', tk.id);
                          await loadAll();
                        }}>
                        <option value="open">open</option>
                        <option value="in_progress">in_progress</option>
                        <option value="resolved">resolved</option>
                        <option value="closed">closed</option>
                      </select>
                    </td>
                    <td>
                      <input
                        className="input"
                        style={{ minWidth: 160 }}
                        defaultValue={tk.admin_reply ?? ''}
                        placeholder="Type reply or resolution..."
                        onBlur={async (e) => {
                          const val = e.target.value.trim();
                          if (val !== (tk.admin_reply ?? '')) {
                            await supabase
                              .from('support_tickets')
                              .update({ admin_reply: val })
                              .eq('id', tk.id);
                            await loadAll();
                          }
                        }}
                      />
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

