import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type {
  AdminLanguage,
  Community,
  PanditVerification,
  PoojaSamagriList,
  Priest,
  PujaBooking,
  PujaService,
} from '../types';
import {
  getLangField,
  LanguageTabs,
  listFilledLanguages,
  resolveBaseField,
  setLangField,
} from './LanguageTabs';
import { R2MediaUploader } from './R2MediaUploader';

const EMPTY_PRIEST: Partial<Priest> = {
  name: '',
  specialties: '',
  languages: 'Telugu, Sanskrit',
  experience_years: 10,
  base_fee_inr: 1500,
  city: 'Tirupati',
  bio: '',
  phone: '',
  avatar_url: '',
  latitude: null,
  longitude: null,
  is_verified: true,
  has_gold_badge: true,
  is_active: true,
  translations: {},
};

const EMPTY_SERVICE: Partial<PujaService> = {
  title: '',
  subtitle: '',
  category: 'virtual_seva',
  badge_label: 'Live Sankalpam',
  price_inr: 501,
  image_url: '',
  is_active: true,
  translations: {},
};

export function PujaPanel() {
  const [subTab, setSubTab] = useState<'bookings' | 'verifications' | 'priests' | 'samagri' | 'services'>('verifications');
  const [bookings, setBookings] = useState<PujaBooking[]>([]);
  const [verifications, setVerifications] = useState<PanditVerification[]>([]);
  const [priests, setPriests] = useState<Priest[]>([]);
  const [samagriLists, setSamagriLists] = useState<PoojaSamagriList[]>([]);
  const [services, setServices] = useState<PujaService[]>([]);
  const [communities, setCommunities] = useState<Community[]>([]);

  const [priestLang, setPriestLang] = useState<AdminLanguage>('en');
  const [serviceLang, setServiceLang] = useState<AdminLanguage>('en');
  const [priestForm, setPriestForm] = useState<Partial<Priest>>(EMPTY_PRIEST);
  const [serviceForm, setServiceForm] = useState<Partial<PujaService>>(EMPTY_SERVICE);
  const [notice, setNotice] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  const loadAll = async () => {
    const [bRes, vRes, pRes, samRes, sRes, cRes] = await Promise.all([
      supabase.from('puja_bookings').select('*').order('created_at', { ascending: false }).limit(80),
      supabase.from('pandit_verifications').select('*').order('created_at', { ascending: false }),
      supabase.from('priests').select('*').order('id', { ascending: false }),
      supabase.from('pooja_samagri_lists').select('*').order('created_at', { ascending: false }).limit(80),
      supabase.from('puja_services').select('*').order('id', { ascending: true }),
      supabase.from('communities').select('*').order('name', { ascending: true }),
    ]);

    const commList = (cRes.data ?? []) as Community[];
    setCommunities(commList);
    const commMap = new Map(commList.map((c) => [c.id, c.name]));

    if (bRes.data) setBookings(bRes.data as PujaBooking[]);
    if (vRes.data) {
      setVerifications(
        (vRes.data as PanditVerification[]).map((v) => ({
          ...v,
          community_name: commMap.get(v.referred_community_id) ?? `Community #${v.referred_community_id}`,
        }))
      );
    }
    if (pRes.data) setPriests(pRes.data as Priest[]);
    if (samRes.data) setSamagriLists(samRes.data as PoojaSamagriList[]);
    if (sRes.data) setServices(sRes.data as PujaService[]);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSavePriest = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedSpecialties = resolveBaseField(
      priestForm.translations,
      'specialties',
      priestForm.specialties ?? ''
    );
    const resolvedBio = resolveBaseField(priestForm.translations, 'bio', priestForm.bio ?? '');

    if (!priestForm.name?.trim() || !resolvedSpecialties) {
      setNotice({ type: 'error', text: 'Priest Name and Specialties are required.' });
      return;
    }

    const payload = {
      name: priestForm.name.trim(),
      specialties: resolvedSpecialties,
      languages: priestForm.languages?.trim() || 'Telugu, Sanskrit',
      experience_years: Number(priestForm.experience_years ?? 10),
      base_fee_inr: Number(priestForm.base_fee_inr ?? 1500),
      city: priestForm.city?.trim() || 'Tirupati',
      bio: resolvedBio,
      phone: priestForm.phone?.trim() ?? '',
      avatar_url: priestForm.avatar_url?.trim() || null,
      latitude: priestForm.latitude !== null && priestForm.latitude !== undefined ? Number(priestForm.latitude) : null,
      longitude: priestForm.longitude !== null && priestForm.longitude !== undefined ? Number(priestForm.longitude) : null,
      is_verified: Boolean(priestForm.is_verified),
      has_gold_badge: priestForm.has_gold_badge !== false,
      referred_community_id: priestForm.referred_community_id ?? null,
      is_active: priestForm.is_active !== false,
      translations: priestForm.translations ?? {},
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

  const approvePanditVerification = async (req: PanditVerification) => {
    setNotice(null);
    const nowIso = new Date().toISOString();

    // 1. Check if this user already has a priest profile
    const { data: existingPriest } = await supabase
      .from('priests')
      .select('id')
      .eq('user_id', req.user_id)
      .maybeSingle();

    const priestPayload = {
      user_id: req.user_id,
      name: req.full_name.trim(),
      phone: req.phone.trim(),
      city: req.city.trim(),
      latitude: req.latitude,
      longitude: req.longitude,
      specialties: req.specialties.trim(),
      languages: req.languages.trim() || 'Telugu, Sanskrit',
      experience_years: req.experience_years,
      bio: req.bio.trim(),
      referred_community_id: req.referred_community_id,
      is_verified: true,
      has_gold_badge: true,
      is_active: true,
    };

    let priestId = existingPriest?.id as number | undefined;
    if (priestId) {
      await supabase.from('priests').update(priestPayload).eq('id', priestId);
    } else {
      const { data: inserted, error: insErr } = await supabase
        .from('priests')
        .insert(priestPayload)
        .select('id')
        .single();
      if (insErr || !inserted) {
        setNotice({ type: 'error', text: insErr?.message || 'Could not create priest record.' });
        return;
      }
      priestId = inserted.id as number;
    }

    // 2. Link verified priest to their referring Temple Community automatically
    await supabase.from('community_priests').upsert(
      {
        community_id: req.referred_community_id,
        priest_id: priestId,
        role_label: 'Verified Temple Pandit',
      },
      { onConflict: 'community_id,priest_id' }
    );

    // 3. Grant Golden Pandit Badge on user profile
    await supabase
      .from('profiles')
      .update({ is_verified_pandit: true })
      .eq('id', req.user_id);

    // 4. Mark verification approved
    await supabase
      .from('pandit_verifications')
      .update({
        status: 'approved',
        reviewed_at: nowIso,
      })
      .eq('id', req.id);

    setNotice({
      type: 'ok',
      text: `Approved ${req.full_name}, awarded Golden Pandit Badge, and linked to ${req.community_name}!`,
    });
    await loadAll();
  };

  const rejectPanditVerification = async (req: PanditVerification) => {
    const reason = prompt('Optional note/reason for rejection:') ?? '';
    await supabase
      .from('pandit_verifications')
      .update({
        status: 'rejected',
        admin_notes: reason,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', req.id);
    await loadAll();
  };

  const handleSaveService = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedTitle = resolveBaseField(serviceForm.translations, 'title', serviceForm.title ?? '');
    const resolvedSubtitle = resolveBaseField(
      serviceForm.translations,
      'subtitle',
      serviceForm.subtitle ?? ''
    );
    const resolvedBadge =
      resolveBaseField(serviceForm.translations, 'badge_label', serviceForm.badge_label ?? '') ||
      'Verified';

    if (!resolvedTitle || !resolvedSubtitle) {
      setNotice({ type: 'error', text: 'Service Title and Subtitle are required.' });
      return;
    }

    const payload = {
      title: resolvedTitle,
      subtitle: resolvedSubtitle,
      category: serviceForm.category ?? 'virtual_seva',
      badge_label: resolvedBadge,
      price_inr: Number(serviceForm.price_inr ?? 501),
      image_url: serviceForm.image_url?.trim() || null,
      is_active: serviceForm.is_active !== false,
      translations: serviceForm.translations ?? {},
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

  const pendingVerificationsCount = verifications.filter((v) => v.status === 'pending').length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Pandits, Verifications, Samagri & Puja</h1>
          <p className="page-sub">
            Review temple-referred Pandit applications, issue Golden Pandit Badges, manage Pooja Samagri lists, and edit localized Puja services.
          </p>
        </div>
      </div>

      {notice ? <div className={`notice ${notice.type}`}>{notice.text}</div> : null}

      <div className="pill-tabs">
        <button
          className={`pill-tab ${subTab === 'verifications' ? 'active' : ''}`}
          onClick={() => setSubTab('verifications')}>
          Pandit Verifications ({pendingVerificationsCount} pending)
        </button>
        <button
          className={`pill-tab ${subTab === 'priests' ? 'active' : ''}`}
          onClick={() => setSubTab('priests')}>
          Verified Pandits ({priests.length})
        </button>
        <button
          className={`pill-tab ${subTab === 'samagri' ? 'active' : ''}`}
          onClick={() => setSubTab('samagri')}>
          Pooja Samagri Lists ({samagriLists.length})
        </button>
        <button
          className={`pill-tab ${subTab === 'bookings' ? 'active' : ''}`}
          onClick={() => setSubTab('bookings')}>
          Bookings ({bookings.length})
        </button>
        <button
          className={`pill-tab ${subTab === 'services' ? 'active' : ''}`}
          onClick={() => setSubTab('services')}>
          Sevas & Homams ({services.length})
        </button>
      </div>

      {subTab === 'verifications' ? (
        <div className="card table-wrap">
          <h3 style={{ marginTop: 0 }}>Community-Referred Pandit Verification Queue</h3>
          {verifications.length === 0 ? (
            <p style={{ color: 'var(--muted)' }}>
              No Pandit verification requests yet. Users can apply from their Profile or any Temple Community Bio.
            </p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Applicant Details</th>
                  <th>Referring Temple Community</th>
                  <th>Credentials & Bio</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {verifications.map((v) => (
                  <tr key={v.id}>
                    <td>
                      <strong>{v.full_name}</strong>
                      <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                        {v.city} {v.phone ? `· ${v.phone}` : ''}
                      </div>
                      {v.latitude != null ? (
                        <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                          GPS: {v.latitude.toFixed(4)}, {v.longitude?.toFixed(4)}
                        </div>
                      ) : null}
                    </td>
                    <td>
                      <strong>🛕 {v.community_name}</strong>
                      {v.referrer_note ? (
                        <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                          Ref: {v.referrer_note}
                        </div>
                      ) : null}
                    </td>
                    <td>
                      <div style={{ fontSize: 12 }}>
                        <strong>{v.specialties}</strong> ({v.experience_years} yrs · {v.languages})
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--muted)' }}>{v.bio}</div>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          v.status === 'approved' ? 'ok' : v.status === 'rejected' ? 'danger' : ''
                        }`}>
                        {v.status}
                      </span>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          className="btn btn-gold"
                          onClick={() => approvePanditVerification(v)}>
                          🏅 Approve & Grant Gold Badge
                        </button>
                        {v.status !== 'rejected' ? (
                          <button
                            className="btn btn-danger"
                            onClick={() => rejectPanditVerification(v)}>
                            Reject
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ) : null}

      {subTab === 'priests' ? (
        <>
          <form className="card" onSubmit={handleSavePriest}>
            <h3 style={{ marginTop: 0 }}>
              {priestForm.id ? `Edit Pandit: ${priestForm.name}` : 'Add Verified Pandit'}
            </h3>

            <LanguageTabs
              activeLang={priestLang}
              onChange={setPriestLang}
              translations={priestForm.translations}
              primaryFields={['specialties', 'bio']}
            />

            <div className="grid-2">
              <div className="field">
                <label>Pandit Name</label>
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
                <label>Specialties ({priestLang.toUpperCase()})</label>
                <input
                  className="input"
                  value={getLangField(
                    priestForm.translations,
                    priestLang,
                    'specialties',
                    priestForm.specialties ?? ''
                  )}
                  onChange={(e) =>
                    setPriestForm({
                      ...priestForm,
                      specialties: priestLang === 'en' ? e.target.value : priestForm.specialties,
                      translations: setLangField(
                        priestForm.translations,
                        priestLang,
                        'specialties',
                        e.target.value
                      ),
                    })
                  }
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
              <div className="field">
                <label>Latitude (Nearby Pandit Discovery)</label>
                <input
                  className="input"
                  type="number"
                  step="any"
                  value={priestForm.latitude ?? ''}
                  onChange={(e) =>
                    setPriestForm({
                      ...priestForm,
                      latitude: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                />
              </div>
              <div className="field">
                <label>Longitude (Nearby Pandit Discovery)</label>
                <input
                  className="input"
                  type="number"
                  step="any"
                  value={priestForm.longitude ?? ''}
                  onChange={(e) =>
                    setPriestForm({
                      ...priestForm,
                      longitude: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                />
              </div>
              <div className="field">
                <label>Referring Temple Community (Optional)</label>
                <select
                  className="select"
                  value={priestForm.referred_community_id ?? ''}
                  onChange={(e) =>
                    setPriestForm({
                      ...priestForm,
                      referred_community_id: e.target.value ? Number(e.target.value) : null,
                    })
                  }>
                  <option value="">None</option>
                  {communities.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.city})
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Phone (Admin / Contact)</label>
                <input
                  className="input"
                  value={priestForm.phone ?? ''}
                  onChange={(e) => setPriestForm({ ...priestForm, phone: e.target.value })}
                />
              </div>
              <div className="field" style={{ gridColumn: '1 / -1' }}>
                <label>Pandit Bio ({priestLang.toUpperCase()})</label>
                <textarea
                  className="textarea"
                  rows={2}
                  value={getLangField(priestForm.translations, priestLang, 'bio', priestForm.bio ?? '')}
                  onChange={(e) =>
                    setPriestForm({
                      ...priestForm,
                      bio: priestLang === 'en' ? e.target.value : priestForm.bio,
                      translations: setLangField(
                        priestForm.translations,
                        priestLang,
                        'bio',
                        e.target.value
                      ),
                    })
                  }
                />
              </div>
              <div className="field" style={{ gridColumn: '1 / -1' }}>
                <R2MediaUploader
                  label="Pandit Profile Picture"
                  value={priestForm.avatar_url ?? ''}
                  onChange={(url) => setPriestForm({ ...priestForm, avatar_url: url })}
                  accept="image/*"
                  folder="images"
                  previewKind="image"
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: 16, marginTop: 12, flexWrap: 'wrap' }}>
              <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={priestForm.has_gold_badge !== false}
                  onChange={(e) => setPriestForm({ ...priestForm, has_gold_badge: e.target.checked })}
                />
                🏅 Golden Verified Pandit Badge
              </label>
              <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={priestForm.is_verified !== false}
                  onChange={(e) => setPriestForm({ ...priestForm, is_verified: e.target.checked })}
                />
                Verified Status
              </label>
            </div>

            <div style={{ display: 'flex', gap: 12, marginTop: 14 }}>
              <button className="btn btn-primary" type="submit">
                {priestForm.id ? 'Update Pandit' : 'Add Pandit'}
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
                  <th>Name & Badge</th>
                  <th>Specialties & Bio</th>
                  <th>Followers & Fee</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {priests.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <strong>{p.name}</strong>
                        {p.is_verified && p.has_gold_badge !== false ? (
                          <span
                            title="Verified Pandit Golden Tick"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              width: 18,
                              height: 18,
                              borderRadius: 99,
                              background: '#D4A843',
                              color: '#2A1800',
                              fontSize: 11,
                              fontWeight: 800,
                              border: '1px solid #9C721A',
                            }}>
                            ✓
                          </span>
                        ) : null}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                        {p.city} · {p.languages}
                      </div>
                    </td>
                    <td>
                      <div>{p.specialties}</div>
                      <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                        {listFilledLanguages(p.translations).map((l) => l.toUpperCase()).join(', ') || 'EN'}
                      </div>
                    </td>
                    <td>
                      <div>{p.follower_count ?? 0} followers</div>
                      <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                        ₹{Number(p.base_fee_inr).toLocaleString('en-IN')}
                      </div>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          className="btn btn-gold"
                          onClick={async () => {
                            await supabase
                              .from('priests')
                              .update({
                                is_verified: !p.is_verified || !p.has_gold_badge,
                                has_gold_badge: !(p.is_verified && p.has_gold_badge !== false),
                              })
                              .eq('id', p.id);
                            await loadAll();
                          }}>
                          {p.is_verified && p.has_gold_badge !== false ? 'Remove Golden Tick' : 'Grant Golden Tick ✓'}
                        </button>
                        <button
                          className="btn btn-secondary"
                          onClick={() =>
                            setPriestForm({
                              ...EMPTY_PRIEST,
                              ...p,
                              translations: p.translations ?? {},
                            })
                          }>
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

      {subTab === 'samagri' ? (
        <div className="card table-wrap">
          <h3 style={{ marginTop: 0 }}>Pooja Samagri Lists Created by Verified Pandits</h3>
          {samagriLists.length === 0 ? (
            <p style={{ color: 'var(--muted)' }}>No Samagri lists created yet.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>List Title & Puja</th>
                  <th>Items Count</th>
                  <th>Shareable Code</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {samagriLists.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <strong>{s.title}</strong>
                      <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                        {s.puja_name} · {s.notes}
                      </div>
                    </td>
                    <td>{Array.isArray(s.items) ? s.items.length : 0} items</td>
                    <td><code>/samagri/{s.slug}</code></td>
                    <td>
                      <button
                        className="btn btn-danger"
                        onClick={async () => {
                          await supabase.from('pooja_samagri_lists').delete().eq('id', s.id);
                          await loadAll();
                        }}>
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ) : null}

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

      {subTab === 'services' ? (
        <>
          <form className="card" onSubmit={handleSaveService}>
            <h3 style={{ marginTop: 0 }}>
              {serviceForm.id ? `Edit Service: ${serviceForm.title}` : 'Add Puja / Seva / Astrology Service'}
            </h3>

            <LanguageTabs
              activeLang={serviceLang}
              onChange={setServiceLang}
              translations={serviceForm.translations}
              primaryFields={['title', 'subtitle']}
            />

            <div className="grid-2">
              <div className="field">
                <label>Service Title ({serviceLang.toUpperCase()})</label>
                <input
                  className="input"
                  value={getLangField(
                    serviceForm.translations,
                    serviceLang,
                    'title',
                    serviceForm.title ?? ''
                  )}
                  onChange={(e) =>
                    setServiceForm({
                      ...serviceForm,
                      title: serviceLang === 'en' ? e.target.value : serviceForm.title,
                      translations: setLangField(
                        serviceForm.translations,
                        serviceLang,
                        'title',
                        e.target.value
                      ),
                    })
                  }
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
                <label>Badge Label ({serviceLang.toUpperCase()})</label>
                <input
                  className="input"
                  value={getLangField(
                    serviceForm.translations,
                    serviceLang,
                    'badge_label',
                    serviceForm.badge_label ?? ''
                  )}
                  onChange={(e) =>
                    setServiceForm({
                      ...serviceForm,
                      badge_label: serviceLang === 'en' ? e.target.value : serviceForm.badge_label,
                      translations: setLangField(
                        serviceForm.translations,
                        serviceLang,
                        'badge_label',
                        e.target.value
                      ),
                    })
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
                <label>Subtitle / Included Details ({serviceLang.toUpperCase()})</label>
                <input
                  className="input"
                  value={getLangField(
                    serviceForm.translations,
                    serviceLang,
                    'subtitle',
                    serviceForm.subtitle ?? ''
                  )}
                  onChange={(e) =>
                    setServiceForm({
                      ...serviceForm,
                      subtitle: serviceLang === 'en' ? e.target.value : serviceForm.subtitle,
                      translations: setLangField(
                        serviceForm.translations,
                        serviceLang,
                        'subtitle',
                        e.target.value
                      ),
                    })
                  }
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
                  <th>Category & Languages</th>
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
                    <td>
                      <span className="badge">{s.category}</span>{' '}
                      <span style={{ fontSize: 11, color: 'var(--muted)' }}>
                        {listFilledLanguages(s.translations).map((l) => l.toUpperCase()).join(', ') || 'EN'}
                      </span>
                    </td>
                    <td>₹{Number(s.price_inr).toLocaleString('en-IN')}</td>
                    <td>
                      <div className="row-actions">
                        <button
                          className="btn btn-secondary"
                          onClick={() =>
                            setServiceForm({
                              ...EMPTY_SERVICE,
                              ...s,
                              translations: s.translations ?? {},
                            })
                          }>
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
