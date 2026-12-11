import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Priest, PujaBooking, PujaService } from '../types';
import { R2MediaUploader } from './R2MediaUploader';

const EMPTY_PRIEST: Partial<Priest> = {
  name: '',
  specialties: '',
  languages: 'Telugu, Sanskrit',
  experience_years: 10,
  base_fee_inr: 1500,
  city: 'Tirupati',
  is_verified: true,
  is_active: true,
};

const EMPTY_SERVICE: Partial<PujaService> = {
  title: '',
  subtitle: '',
  category: 'virtual_seva',
  badge_label: 'Live Sankalpam',
  price_inr: 501,
  image_url: '',
  is_active: true,
};

export function PujaPanel() {
  const [subTab, setSubTab] = useState<'bookings' | 'priests' | 'services'>('bookings');
  const [bookings, setBookings] = useState<PujaBooking[]>([]);
  const [priests, setPriests] = useState<Priest[]>([]);
  const [services, setServices] = useState<PujaService[]>([]);
  const [priestForm, setPriestForm] = useState<Partial<Priest>>(EMPTY_PRIEST);
  const [serviceForm, setServiceForm] = useState<Partial<PujaService>>(EMPTY_SERVICE);
  const [notice, setNotice] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  const loadAll = async () => {
    const [bRes, pRes, sRes] = await Promise.all([
      supabase.from('puja_bookings').select('*').order('created_at', { ascending: false }).limit(80),
      supabase.from('priests').select('*').order('id', { ascending: true }),
      supabase.from('puja_services').select('*').order('id', { ascending: true }),
    ]);
    if (bRes.data) setBookings(bRes.data as PujaBooking[]);
    if (pRes.data) setPriests(pRes.data as Priest[]);
    if (sRes.data) setServices(sRes.data as PujaService[]);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSavePriest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!priestForm.name?.trim() || !priestForm.specialties?.trim()) {
      setNotice({ type: 'error', text: 'Priest Name and Specialties are required.' });
      return;
    }
    const payload = {
      name: priestForm.name.trim(),
      specialties: priestForm.specialties.trim(),
      languages: priestForm.languages?.trim() || 'Telugu, Sanskrit',
      experience_years: Number(priestForm.experience_years ?? 10),
      base_fee_inr: Number(priestForm.base_fee_inr ?? 1500),
      city: priestForm.city?.trim() || 'Tirupati',
      is_verified: Boolean(priestForm.is_verified),
      is_active: priestForm.is_active !== false,
    };
    const { error } = priestForm.id
      ? await supabase.from('priests').update(payload).eq('id', priestForm.id)
      : await supabase.from('priests').insert(payload);
    if (error) {
      setNotice({ type: 'error', text: error.message });
    } else {
      setNotice({ type: 'ok', text: 'Priest profile saved!' });
      setPriestForm(EMPTY_PRIEST);
      await loadAll();
    }
  };

  const handleSaveService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!serviceForm.title?.trim() || !serviceForm.subtitle?.trim()) {
      setNotice({ type: 'error', text: 'Service Title and Subtitle are required.' });
      return;
    }
    const payload = {
      title: serviceForm.title.trim(),
      subtitle: serviceForm.subtitle.trim(),
      category: serviceForm.category ?? 'virtual_seva',
      badge_label: serviceForm.badge_label?.trim() || 'Verified',
      price_inr: Number(serviceForm.price_inr ?? 501),
      image_url: serviceForm.image_url?.trim() || null,
      is_active: serviceForm.is_active !== false,
    };
    const { error } = serviceForm.id
      ? await supabase.from('puja_services').update(payload).eq('id', serviceForm.id)
      : await supabase.from('puja_services').insert(payload);
    if (error) {
      setNotice({ type: 'error', text: error.message });
    } else {
      setNotice({ type: 'ok', text: 'Puja service saved!' });
      setServiceForm(EMPTY_SERVICE);
      await loadAll();
    }
  };

  const updateBooking = async (id: number, patch: Partial<PujaBooking>) => {
    const { error } = await supabase.from('puja_bookings').update(patch).eq('id', id);
    if (!error) await loadAll();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Puja, Priests & Bookings</h1>
          <p className="page-sub">
            Approve and assign puja bookings, onboard verified priests, and update virtual sevas, homams, and astrology services.
          </p>
        </div>
      </div>

      {notice ? <div className={`notice ${notice.type}`}>{notice.text}</div> : null}

      <div className="pill-tabs">
        <button
          className={`pill-tab ${subTab === 'bookings' ? 'active' : ''}`}
          onClick={() => setSubTab('bookings')}>
          Bookings ({bookings.length})
        </button>
        <button
          className={`pill-tab ${subTab === 'priests' ? 'active' : ''}`}
          onClick={() => setSubTab('priests')}>
          Verified Priests ({priests.length})
        </button>
        <button
          className={`pill-tab ${subTab === 'services' ? 'active' : ''}`}
          onClick={() => setSubTab('services')}>
          Sevas, Homams & Astrology ({services.length})
        </button>
      </div>

      {subTab === 'bookings' ? (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Service / Priest</th>
                <th>Schedule & Address</th>
                <th>Gotra</th>
                <th>Amount</th>
                <th>Assign Priest</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {bookings.map((b) => (
                <tr key={b.id}>
                  <td>
                    <strong>{b.service_title}</strong>
                    {b.is_lotus_reward ? (
                      <div style={{ marginTop: 4 }}>
                        <span className="badge ok">FREE REWARD ({b.lotus_tier ?? 108} 🪷)</span>
                      </div>
                    ) : null}
                  </td>
                  <td>
                    <div>{b.scheduled_date}</div>
                    <div style={{ fontSize: 12, color: 'var(--muted)' }}>{b.address}</div>
                  </td>
                  <td>{b.sankalpam_gotra || '—'}</td>
                  <td>
                    {b.is_lotus_reward ? 'FREE (🪷)' : `₹${Number(b.amount_inr).toLocaleString('en-IN')}`}
                  </td>
                  <td>
                    <select
                      className="select"
                      value={b.priest_id ?? ''}
                      onChange={(e) =>
                        updateBooking(b.id, {
                          priest_id: e.target.value ? Number(e.target.value) : null,
                        })
                      }>
                      <option value="">Unassigned</option>
                      {priests.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <select
                      className="select"
                      value={b.status}
                      onChange={(e) => updateBooking(b.id, { status: e.target.value })}>
                      <option value="pending">pending</option>
                      <option value="confirmed">confirmed</option>
                      <option value="completed">completed</option>
                      <option value="cancelled">cancelled</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {subTab === 'priests' ? (
        <>
          <form className="card" onSubmit={handleSavePriest}>
            <h3 style={{ marginTop: 0 }}>
              {priestForm.id ? `Edit Priest: ${priestForm.name}` : 'Add Verified Priest'}
            </h3>
            <div className="grid-2">
              <div className="field">
                <label>Priest Name</label>
                <input
                  className="input"
                  value={priestForm.name ?? ''}
                  onChange={(e) => setPriestForm({ ...priestForm, name: e.target.value })}
                />
              </div>
              <div className="field">
                <label>City</label>
                <input
                  className="input"
                  value={priestForm.city ?? ''}
                  onChange={(e) => setPriestForm({ ...priestForm, city: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Specialties</label>
                <input
                  className="input"
                  value={priestForm.specialties ?? ''}
                  onChange={(e) => setPriestForm({ ...priestForm, specialties: e.target.value })}
                  placeholder="Ganapati Homam, Satyanarayana Vratam"
                />
              </div>
              <div className="field">
                <label>Languages</label>
                <input
                  className="input"
                  value={priestForm.languages ?? ''}
                  onChange={(e) => setPriestForm({ ...priestForm, languages: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Experience (Years)</label>
                <input
                  className="input"
                  type="number"
                  value={priestForm.experience_years ?? 10}
                  onChange={(e) =>
                    setPriestForm({ ...priestForm, experience_years: Number(e.target.value) })
                  }
                />
              </div>
              <div className="field">
                <label>Base Fee (INR)</label>
                <input
                  className="input"
                  type="number"
                  value={priestForm.base_fee_inr ?? 1500}
                  onChange={(e) =>
                    setPriestForm({ ...priestForm, base_fee_inr: Number(e.target.value) })
                  }
                />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 12, marginTop: 14 }}>
              <button className="btn btn-primary" type="submit">
                {priestForm.id ? 'Update Priest' : 'Add Priest'}
              </button>
              {priestForm.id ? (
                <button
                  className="btn btn-secondary"
                  type="button"
                  onClick={() => setPriestForm(EMPTY_PRIEST)}>
                  Cancel
                </button>
              ) : null}
            </div>
          </form>

          <div className="card table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Specialties</th>
                  <th>Fee</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {priests.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <strong>{p.name}</strong>
                      <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                        {p.city} · {p.languages}
                      </div>
                    </td>
                    <td>{p.specialties}</td>
                    <td>₹{Number(p.base_fee_inr).toLocaleString('en-IN')}</td>
                    <td>
                      <div className="row-actions">
                        <button className="btn btn-secondary" onClick={() => setPriestForm(p)}>
                          Edit
                        </button>
                        <button
                          className="btn btn-danger"
                          onClick={async () => {
                            await supabase.from('priests').delete().eq('id', p.id);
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
          </div>
        </>
      ) : null}

      {subTab === 'services' ? (
        <>
          <form className="card" onSubmit={handleSaveService}>
            <h3 style={{ marginTop: 0 }}>
              {serviceForm.id ? `Edit Service: ${serviceForm.title}` : 'Add Puja / Seva / Astrology Service'}
            </h3>
            <div className="grid-2">
              <div className="field">
                <label>Service Title</label>
                <input
                  className="input"
                  value={serviceForm.title ?? ''}
                  onChange={(e) => setServiceForm({ ...serviceForm, title: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Category</label>
                <select
                  className="select"
                  value={serviceForm.category ?? 'virtual_seva'}
                  onChange={(e) =>
                    setServiceForm({
                      ...serviceForm,
                      category: e.target.value as PujaService['category'],
                    })
                  }>
                  <option value="virtual_seva">Virtual Seva</option>
                  <option value="prasadam">Prasadam Delivery</option>
                  <option value="homam">Homam & Ritual</option>
                  <option value="astrology">Astrology / Muhurtam Consultation</option>
                </select>
              </div>
              <div className="field">
                <label>Badge Label</label>
                <input
                  className="input"
                  value={serviceForm.badge_label ?? ''}
                  onChange={(e) =>
                    setServiceForm({ ...serviceForm, badge_label: e.target.value })
                  }
                />
              </div>
              <div className="field">
                <label>Price (INR)</label>
                <input
                  className="input"
                  type="number"
                  value={serviceForm.price_inr ?? 501}
                  onChange={(e) =>
                    setServiceForm({ ...serviceForm, price_inr: Number(e.target.value) })
                  }
                />
              </div>
              <div className="field" style={{ gridColumn: '1 / -1' }}>
                <label>Subtitle / Included Details</label>
                <input
                  className="input"
                  value={serviceForm.subtitle ?? ''}
                  onChange={(e) => setServiceForm({ ...serviceForm, subtitle: e.target.value })}
                />
              </div>
              <div className="field" style={{ gridColumn: '1 / -1' }}>
                <R2MediaUploader
                  label="Service Image (Optional R2 Upload)"
                  value={serviceForm.image_url ?? ''}
                  onChange={(url) => setServiceForm({ ...serviceForm, image_url: url })}
                  accept="image/*"
                  folder="images"
                  previewKind="image"
                />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 12, marginTop: 14 }}>
              <button className="btn btn-primary" type="submit">
                {serviceForm.id ? 'Update Service' : 'Add Service'}
              </button>
              {serviceForm.id ? (
                <button
                  className="btn btn-secondary"
                  type="button"
                  onClick={() => setServiceForm(EMPTY_SERVICE)}>
                  Cancel
                </button>
              ) : null}
            </div>
          </form>

          <div className="card table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Service</th>
                  <th>Category</th>
                  <th>Price</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {services.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <strong>{s.title}</strong>
                      <div style={{ fontSize: 12, color: 'var(--muted)' }}>{s.subtitle}</div>
                    </td>
                    <td><span className="badge">{s.category}</span></td>
                    <td>₹{Number(s.price_inr).toLocaleString('en-IN')}</td>
                    <td>
                      <div className="row-actions">
                        <button className="btn btn-secondary" onClick={() => setServiceForm(s)}>
                          Edit
                        </button>
                        <button
                          className="btn btn-danger"
                          onClick={async () => {
                            await supabase.from('puja_services').delete().eq('id', s.id);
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
          </div>
        </>
      ) : null}
    </div>
  );
}

