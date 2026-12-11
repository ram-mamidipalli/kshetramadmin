import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type {
  LocalEvent,
  SellerApplication,
  StoreOrder,
  StoreProduct,
  TourPackage,
  WallpaperItem,
} from '../types';
import { R2MediaUploader } from './R2MediaUploader';

export function ExploreStorePanel() {
  const [tab, setTab] = useState<'products' | 'orders' | 'events' | 'tours' | 'wallpapers' | 'sellers'>('products');
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [orders, setOrders] = useState<StoreOrder[]>([]);
  const [events, setEvents] = useState<LocalEvent[]>([]);
  const [tours, setTours] = useState<TourPackage[]>([]);
  const [wallpapers, setWallpapers] = useState<WallpaperItem[]>([]);
  const [sellers, setSellers] = useState<SellerApplication[]>([]);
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
    const [p, o, e, t, w, s] = await Promise.all([
      supabase.from('store_products').select('*').order('id', { ascending: false }),
      supabase.from('store_orders').select('*').order('created_at', { ascending: false }).limit(60),
      supabase.from('local_events').select('*').order('id', { ascending: false }),
      supabase.from('tour_packages').select('*').order('id', { ascending: false }),
      supabase.from('wallpapers').select('*').order('id', { ascending: false }),
      supabase.from('seller_applications').select('*').order('created_at', { ascending: false }),
    ]);
    if (p.data) setProducts(p.data as StoreProduct[]);
    if (o.data) setOrders(o.data as StoreOrder[]);
    if (e.data) setEvents(e.data as LocalEvent[]);
    if (t.data) setTours(t.data as TourPackage[]);
    if (w.data) setWallpapers(w.data as WallpaperItem[]);
    if (s.data) setSellers(s.data as SellerApplication[]);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const saveProduct = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!prodForm.title?.trim() || !prodForm.subtitle?.trim()) return;
    const payload = {
      title: prodForm.title.trim(),
      subtitle: prodForm.subtitle.trim(),
      category: prodForm.category || 'Samagri Kits',
      badge_label: prodForm.badge_label || 'Pure',
      price_inr: Number(prodForm.price_inr ?? 499),
      image_url: prodForm.image_url?.trim() || null,
      in_stock: prodForm.in_stock !== false,
      is_active: prodForm.is_active !== false,
    };
    const { error } = prodForm.id
      ? await supabase.from('store_products').update(payload).eq('id', prodForm.id)
      : await supabase.from('store_products').insert(payload);
    if (error) setNotice({ type: 'error', text: error.message });
    else {
      setNotice({ type: 'ok', text: 'Product saved!' });
      setProdForm({ title: '', subtitle: '', category: 'Samagri Kits', badge_label: 'Temple Grade', price_inr: 499, image_url: '', in_stock: true, is_active: true });
      await loadAll();
    }
  };

  const saveEvent = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!eventForm.title?.trim() || !eventForm.venue?.trim()) return;
    const payload = {
      title: eventForm.title.trim(),
      city: eventForm.city?.trim() || 'Tirupati',
      venue: eventForm.venue.trim(),
      category: eventForm.category || 'Homams',
      event_date_label: eventForm.event_date_label?.trim() || 'Upcoming',
      price_inr: Number(eventForm.price_inr ?? 0),
      passes_remaining: Number(eventForm.passes_remaining ?? 50),
      is_featured: Boolean(eventForm.is_featured),
      is_active: eventForm.is_active !== false,
    };
    const { error } = eventForm.id
      ? await supabase.from('local_events').update(payload).eq('id', eventForm.id)
      : await supabase.from('local_events').insert(payload);
    if (error) setNotice({ type: 'error', text: error.message });
    else {
      setNotice({ type: 'ok', text: 'Event saved!' });
      setEventForm({ title: '', city: 'Tirupati', venue: '', category: 'Homams', event_date_label: 'Sun · 6:00 AM', price_inr: 0, passes_remaining: 50, is_featured: true, is_active: true });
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
    if (!tourForm.title?.trim() || !tourForm.subtitle?.trim()) return;
    const payload = {
      title: tourForm.title.trim(),
      subtitle: tourForm.subtitle.trim(),
      duration_label: tourForm.duration_label?.trim() || '3 Days',
      price_inr: Number(tourForm.price_inr ?? 4999),
      city: tourForm.city?.trim() || 'Tirupati',
      image_url: tourForm.image_url?.trim() || null,
    };
    const { error } = tourForm.id
      ? await supabase.from('tour_packages').update(payload).eq('id', tourForm.id)
      : await supabase.from('tour_packages').insert(payload);
    if (error) setNotice({ type: 'error', text: error.message });
    else {
      setNotice({ type: 'ok', text: 'Tour package saved!' });
      setTourForm({ title: '', subtitle: '', duration_label: '3 Days · 2 Nights', price_inr: 4999, city: 'Tirupati', image_url: '' });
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
          ['wallpapers', `Wallpapers (${wallpapers.length})`],
          ['sellers', `Sellers (${sellers.length})`],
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
            <div className="grid-2">
              <div className="field">
                <label>Title</label>
                <input className="input" value={prodForm.title ?? ''} onChange={(e) => setProdForm({ ...prodForm, title: e.target.value })} />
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
                <label>Badge</label>
                <input className="input" value={prodForm.badge_label ?? ''} onChange={(e) => setProdForm({ ...prodForm, badge_label: e.target.value })} />
              </div>
              <div className="field">
                <label>Price (INR)</label>
                <input className="input" type="number" value={prodForm.price_inr ?? 499} onChange={(e) => setProdForm({ ...prodForm, price_inr: Number(e.target.value) })} />
              </div>
              <div className="field" style={{ gridColumn: '1 / -1' }}>
                <label>Subtitle</label>
                <input className="input" value={prodForm.subtitle ?? ''} onChange={(e) => setProdForm({ ...prodForm, subtitle: e.target.value })} />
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
            <div className="grid-2">
              <div className="field"><label>Title</label><input className="input" value={eventForm.title ?? ''} onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })} /></div>
              <div className="field"><label>City</label><input className="input" value={eventForm.city ?? ''} onChange={(e) => setEventForm({ ...eventForm, city: e.target.value })} /></div>
              <div className="field"><label>Venue</label><input className="input" value={eventForm.venue ?? ''} onChange={(e) => setEventForm({ ...eventForm, venue: e.target.value })} /></div>
              <div className="field"><label>Date Label</label><input className="input" value={eventForm.event_date_label ?? ''} onChange={(e) => setEventForm({ ...eventForm, event_date_label: e.target.value })} /></div>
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
            <div className="grid-2">
              <div className="field"><label>Title</label><input className="input" value={tourForm.title ?? ''} onChange={(e) => setTourForm({ ...tourForm, title: e.target.value })} /></div>
              <div className="field"><label>City</label><input className="input" value={tourForm.city ?? ''} onChange={(e) => setTourForm({ ...tourForm, city: e.target.value })} /></div>
              <div className="field"><label>Duration</label><input className="input" value={tourForm.duration_label ?? ''} onChange={(e) => setTourForm({ ...tourForm, duration_label: e.target.value })} /></div>
              <div className="field"><label>Price (INR)</label><input className="input" type="number" value={tourForm.price_inr ?? 4999} onChange={(e) => setTourForm({ ...tourForm, price_inr: Number(e.target.value) })} /></div>
              <div className="field" style={{ gridColumn: '1 / -1' }}><label>Subtitle</label><input className="input" value={tourForm.subtitle ?? ''} onChange={(e) => setTourForm({ ...tourForm, subtitle: e.target.value })} /></div>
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
            <thead><tr><th>Shop Name</th><th>City & Phone</th><th>Categories</th><th>Status</th></tr></thead>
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
    </div>
  );
}

