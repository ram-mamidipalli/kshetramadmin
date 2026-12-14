import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { AdminLanguage, Community, CommunityVerification, Priest } from '../types';
import {
  getLangField,
  LanguageTabs,
  listFilledLanguages,
  resolveBaseField,
  setLangField,
} from './LanguageTabs';
import { R2MediaUploader } from './R2MediaUploader';

type MemberRow = {
  community_id: number;
  user_id: string;
  status: 'approved' | 'pending' | 'banned';
  member_role: 'follower' | 'publisher' | 'admin';
  is_starred: boolean;
  joined_at: string;
  display_name?: string;
  email?: string;
};

type MessageRow = {
  id: number;
  community_id: number;
  sender_name: string;
  sender_role: string;
  body: string;
  created_at: string;
};

type CommunityPriestLink = {
  id: number;
  community_id: number;
  priest_id: number;
  role_label: string;
  priest_name?: string;
  priest_city?: string;
  has_gold_badge?: boolean;
};

const EMPTY_FORM: Partial<Community> = {
  name: '',
  city: '',
  description: '',
  bio: '',
  pinned_announcement: '',
  avatar_url: '',
  member_count: 1,
  is_verified: true,
  is_active: true,
  channel_mode: true,
  access_level: 'public',
  latitude: null,
  longitude: null,
  translations: {},
};

export function CommunitiesPanel() {
  const [communities, setCommunities] = useState<Community[]>([]);
  const [commVerifications, setCommVerifications] = useState<CommunityVerification[]>([]);
  const [allPriests, setAllPriests] = useState<Priest[]>([]);
  const [editLang, setEditLang] = useState<AdminLanguage>('en');
  const [form, setForm] = useState<Partial<Community>>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  const [selectedComm, setSelectedComm] = useState<Community | null>(null);
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [linkedPriests, setLinkedPriests] = useState<CommunityPriestLink[]>([]);
  const [pickPriestId, setPickPriestId] = useState<number | ''>('');
  const [pickPriestRole, setPickPriestRole] = useState('Temple Chief Pandit');
  const [adminMsg, setAdminMsg] = useState('');

  const loadCommunities = async () => {
    const [cRes, cvRes, pRes] = await Promise.all([
      supabase.from('communities').select('*').order('id', { ascending: false }),
      supabase.from('community_verifications').select('*').order('created_at', { ascending: false }),
      supabase.from('priests').select('*').eq('is_verified', true).order('name', { ascending: true }),
    ]);
    const cList = (cRes.data ?? []) as Community[];
    if (!cRes.error) setCommunities(cList);
    if (cvRes.data) {
      const cMap = new Map(cList.map((c) => [c.id, c.name]));
      setCommVerifications(
        (cvRes.data as CommunityVerification[]).map((v) => ({
          ...v,
          community_name: cMap.get(v.community_id) ?? `Community #${v.community_id}`,
        }))
      );
    }
    if (!pRes.error && pRes.data) setAllPriests(pRes.data as Priest[]);
  };

  const approveCommunityVerification = async (req: CommunityVerification) => {
    const nowIso = new Date().toISOString();
    await Promise.all([
      supabase.from('communities').update({ is_verified: true }).eq('id', req.community_id),
      supabase
        .from('community_verifications')
        .update({ status: 'approved', reviewed_at: nowIso })
        .eq('id', req.id),
    ]);
    setNotice({
      type: 'ok',
      text: `Approved & awarded Verified Golden Tick to ${req.community_name}!`,
    });
    await loadCommunities();
  };

  const rejectCommunityVerification = async (req: CommunityVerification) => {
    const reason = prompt('Optional reason for rejecting community verification:') ?? '';
    await supabase
      .from('community_verifications')
      .update({
        status: 'rejected',
        admin_notes: reason,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', req.id);
    await loadCommunities();
  };

  useEffect(() => {
    loadCommunities();
  }, []);

  const openManageDrawer = async (comm: Community) => {
    setSelectedComm(comm);
    const [mRes, msgRes, cpRes] = await Promise.all([
      supabase
        .from('community_members')
        .select('*')
        .eq('community_id', comm.id)
        .order('joined_at', { ascending: false }),
      supabase
        .from('community_messages')
        .select('*')
        .eq('community_id', comm.id)
        .order('created_at', { ascending: false })
        .limit(40),
      supabase.from('community_priests').select('*').eq('community_id', comm.id),
    ]);

    if (mRes.data) {
      const rawMembers = mRes.data as MemberRow[];
      const userIds = rawMembers.map((m) => m.user_id);
      const profileMap = new Map<string, { full_name: string; email: string }>();
      if (userIds.length > 0) {
        const { data: profRows } = await supabase
          .from('profiles')
          .select('id, full_name, email')
          .in('id', userIds);
        (profRows ?? []).forEach((p: { id: string; full_name: string; email: string }) => {
          profileMap.set(p.id, p);
        });
      }
      setMembers(
        rawMembers.map((m) => ({
          ...m,
          display_name: profileMap.get(m.user_id)?.full_name || 'Devotee',
          email: profileMap.get(m.user_id)?.email || '',
        }))
      );
    }

    if (msgRes.data) setMessages(msgRes.data as MessageRow[]);

    if (cpRes.data) {
      const priestMap = new Map(allPriests.map((p) => [p.id, p]));
      setLinkedPriests(
        (cpRes.data as CommunityPriestLink[]).map((cp) => {
          const pr = priestMap.get(cp.priest_id);
          return {
            ...cp,
            priest_name: pr?.name ?? `Priest #${cp.priest_id}`,
            priest_city: pr?.city ?? '',
            has_gold_badge: pr?.has_gold_badge ?? true,
          };
        })
      );
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedName = resolveBaseField(form.translations, 'name', form.name ?? '');
    if (!resolvedName || !form.city?.trim()) {
      setNotice({ type: 'error', text: 'Community Name and City are required.' });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const payload = {
        name: resolvedName,
        city: form.city.trim(),
        description: resolveBaseField(form.translations, 'description', form.description ?? ''),
        bio: resolveBaseField(form.translations, 'bio', form.bio ?? ''),
        pinned_announcement: resolveBaseField(
          form.translations,
          'pinned_announcement',
          form.pinned_announcement ?? ''
        ),
        avatar_url: form.avatar_url?.trim() || null,
        member_count: Number(form.member_count ?? 1),
        is_verified: Boolean(form.is_verified),
        is_active: form.is_active !== false,
        channel_mode: form.channel_mode !== false,
        access_level: form.access_level ?? 'public',
        latitude: form.latitude !== null && form.latitude !== undefined ? Number(form.latitude) : null,
        longitude: form.longitude !== null && form.longitude !== undefined ? Number(form.longitude) : null,
        translations: form.translations ?? {},
      };
      const { error } = form.id
        ? await supabase.from('communities').update(payload).eq('id', form.id)
        : await supabase.from('communities').insert(payload);
      if (error) {
        setNotice({ type: 'error', text: error.message });
      } else {
        setNotice({ type: 'ok', text: form.id ? 'Community updated!' : 'Community created!' });
        setForm(EMPTY_FORM);
        await loadCommunities();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Delete this community and all its messages?')) return;
    const { error } = await supabase.from('communities').delete().eq('id', id);
    if (error) {
      setNotice({ type: 'error', text: error.message });
    } else {
      if (selectedComm?.id === id) setSelectedComm(null);
      await loadCommunities();
    }
  };

  const updateAccess = async (comm: Community, patch: Partial<Community>) => {
    const { error } = await supabase.from('communities').update(patch).eq('id', comm.id);
    if (error) {
      setNotice({ type: 'error', text: error.message });
    } else {
      await loadCommunities();
    }
  };

  const updateMember = async (
    userId: string,
    patch: Partial<Pick<MemberRow, 'status' | 'member_role'>>
  ) => {
    if (!selectedComm) return;
    await supabase
      .from('community_members')
      .update(patch)
      .eq('community_id', selectedComm.id)
      .eq('user_id', userId);
    await openManageDrawer(selectedComm);
  };

  const associatePriest = async () => {
    if (!selectedComm || !pickPriestId) return;
    const { data: authData } = await supabase.auth.getUser();
    const { error } = await supabase.from('community_priests').upsert(
      {
        community_id: selectedComm.id,
        priest_id: Number(pickPriestId),
        role_label: pickPriestRole.trim() || 'Temple Pandit',
        added_by: authData.user?.id ?? null,
      },
      { onConflict: 'community_id,priest_id' }
    );
    if (error) {
      setNotice({ type: 'error', text: error.message });
    } else {
      setPickPriestId('');
      await openManageDrawer(selectedComm);
    }
  };

  const removePriestAssociation = async (linkId: number) => {
    if (!selectedComm) return;
    await supabase.from('community_priests').delete().eq('id', linkId);
    await openManageDrawer(selectedComm);
  };

  const postOfficialAnnouncement = async () => {
    if (!selectedComm || !adminMsg.trim()) return;
    const { data: authData } = await supabase.auth.getUser();
    const { error } = await supabase.from('community_messages').insert({
      community_id: selectedComm.id,
      user_id: authData.user?.id ?? null,
      sender_name: 'Kshetram Temple Admin',
      sender_role: 'priest',
      body: adminMsg.trim(),
    });
    if (!error) {
      setAdminMsg('');
      await openManageDrawer(selectedComm);
    }
  };

  const deleteMessage = async (msgId: number) => {
    if (!selectedComm) return;
    await supabase.from('community_messages').delete().eq('id', msgId);
    await openManageDrawer(selectedComm);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Temple Communities, Heads & Priests</h1>
          <p className="page-sub">
            Manage community pictures, multi-language bios, Head roles, associated Golden-Badge Pandits, GPS discovery, and channel moderation.
          </p>
        </div>
      </div>

      {notice ? <div className={`notice ${notice.type}`}>{notice.text}</div> : null}

      {/* Community Verification Applications Queue */}
      <div className="card">
        <h3 style={{ marginTop: 0, marginBottom: 10 }}>
          Community Verification Applications ({commVerifications.filter((v) => v.status === 'pending').length} pending)
        </h3>
        {commVerifications.length === 0 ? (
          <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>
            No community verification requests yet. Users & community heads can apply from Community Bio inside the app.
          </p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Community & Address</th>
                  <th>Contact & Trust Info</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {commVerifications.map((v) => (
                  <tr key={v.id}>
                    <td>
                      <strong>🛕 {v.community_name}</strong>
                      <div style={{ fontSize: 12, color: 'var(--muted)' }}>{v.temple_address}</div>
                    </td>
                    <td>
                      <div style={{ fontSize: 12 }}>
                        <strong>{v.contact_name}</strong> {v.contact_phone ? `· ${v.contact_phone}` : ''}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                        {v.registration_or_trust_info || v.notes || 'No trust info provided'}
                      </div>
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
                          type="button"
                          className="btn btn-gold"
                          onClick={() => approveCommunityVerification(v)}>
                          ✓ Award Golden Tick
                        </button>
                        {v.status !== 'rejected' ? (
                          <button
                            type="button"
                            className="btn btn-danger"
                            onClick={() => rejectCommunityVerification(v)}>
                            Reject
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <form className="card" onSubmit={handleSave}>
        <h3 style={{ marginTop: 0, marginBottom: 12 }}>
          {form.id ? `Edit Community: ${form.name}` : 'Create New Temple Community'}
        </h3>

        <LanguageTabs
          activeLang={editLang}
          onChange={setEditLang}
          translations={form.translations}
          primaryFields={['name', 'bio', 'description']}
        />

        <div className="grid-2">
          <div className="field">
            <label>Temple / Sangha Name ({editLang.toUpperCase()})</label>
            <input
              className="input"
              value={getLangField(form.translations, editLang, 'name', form.name ?? '')}
              onChange={(e) =>
                setForm({
                  ...form,
                  name: editLang === 'en' ? e.target.value : form.name,
                  translations: setLangField(form.translations, editLang, 'name', e.target.value),
                })
              }
              placeholder="e.g. Ainavilli Sri Siddhi Vinayaka Sangha"
            />
          </div>
          <div className="field">
            <label>City / Town</label>
            <input
              className="input"
              value={form.city ?? ''}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              placeholder="e.g. Ainavilli"
            />
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
            <R2MediaUploader
              label="Community Profile Picture (Heads can also update in app)"
              value={form.avatar_url ?? ''}
              onChange={(url) => setForm({ ...form, avatar_url: url })}
              accept="image/*"
              folder="images"
              previewKind="image"
            />
          </div>
          <div className="field">
            <label>Latitude (Nearby GPS Match)</label>
            <input
              className="input"
              type="number"
              step="any"
              value={form.latitude ?? ''}
              onChange={(e) =>
                setForm({ ...form, latitude: e.target.value ? Number(e.target.value) : null })
              }
              placeholder="16.6579"
            />
          </div>
          <div className="field">
            <label>Longitude (Nearby GPS Match)</label>
            <input
              className="input"
              type="number"
              step="any"
              value={form.longitude ?? ''}
              onChange={(e) =>
                setForm({ ...form, longitude: e.target.value ? Number(e.target.value) : null })
              }
              placeholder="82.0672"
            />
          </div>
          <div className="field">
            <label>Access Level</label>
            <select
              className="select"
              value={form.access_level ?? 'public'}
              onChange={(e) =>
                setForm({ ...form, access_level: e.target.value as Community['access_level'] })
              }>
              <option value="public">Public (Anyone can join & chat)</option>
              <option value="approval_required">Approval Required</option>
              <option value="private">Private (Admin invited only)</option>
              <option value="suspended">Suspended (Hidden from app)</option>
            </select>
          </div>
          <div className="field">
            <label>Initial / Displayed Member Count</label>
            <input
              className="input"
              type="number"
              value={form.member_count ?? 1}
              onChange={(e) => setForm({ ...form, member_count: Number(e.target.value) })}
            />
          </div>
          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <label>Short Tagline / Description ({editLang.toUpperCase()})</label>
            <input
              className="input"
              value={getLangField(form.translations, editLang, 'description', form.description ?? '')}
              onChange={(e) =>
                setForm({
                  ...form,
                  description: editLang === 'en' ? e.target.value : form.description,
                  translations: setLangField(form.translations, editLang, 'description', e.target.value),
                })
              }
            />
          </div>
          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <label>WhatsApp-Style Community Bio & Temple History ({editLang.toUpperCase()})</label>
            <textarea
              className="textarea"
              rows={3}
              value={getLangField(form.translations, editLang, 'bio', form.bio ?? '')}
              onChange={(e) =>
                setForm({
                  ...form,
                  bio: editLang === 'en' ? e.target.value : form.bio,
                  translations: setLangField(form.translations, editLang, 'bio', e.target.value),
                })
              }
              placeholder="Shown when users tap the community name to open Community Bio..."
            />
          </div>
          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <label>Pinned Announcement Banner ({editLang.toUpperCase()})</label>
            <input
              className="input"
              value={getLangField(
                form.translations,
                editLang,
                'pinned_announcement',
                form.pinned_announcement ?? ''
              )}
              onChange={(e) =>
                setForm({
                  ...form,
                  pinned_announcement:
                    editLang === 'en' ? e.target.value : form.pinned_announcement,
                  translations: setLangField(
                    form.translations,
                    editLang,
                    'pinned_announcement',
                    e.target.value
                  ),
                })
              }
            />
          </div>
        </div>

        <div style={{ display: 'flex', gap: 16, marginTop: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13 }}>
            <input
              type="checkbox"
              checked={Boolean(form.is_verified)}
              onChange={(e) => setForm({ ...form, is_verified: e.target.checked })}
            />
            Verified Temple Badge
          </label>
          <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13 }}>
            <input
              type="checkbox"
              checked={form.is_active !== false}
              onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
            />
            Visible / Active in App
          </label>
          <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13 }}>
            <input
              type="checkbox"
              checked={form.channel_mode !== false}
              onChange={(e) => setForm({ ...form, channel_mode: e.target.checked })}
            />
            WhatsApp Channel Mode (Only Authorized Publishers & Heads Post)
          </label>
        </div>

        <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
          <button className="btn btn-primary" type="submit" disabled={saving}>
            {saving ? 'Saving...' : form.id ? 'Update Community' : 'Create Community'}
          </button>
          {form.id ? (
            <button className="btn btn-secondary" type="button" onClick={() => setForm(EMPTY_FORM)}>
              Cancel
            </button>
          ) : null}
        </div>
      </form>

      {selectedComm ? (
        <div className="card" style={{ borderColor: 'var(--maroon)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <h3 style={{ margin: 0 }}>
              Access, Heads, Associated Priests & Moderation: {selectedComm.name} ({selectedComm.city})
            </h3>
            <button className="btn btn-secondary" onClick={() => setSelectedComm(null)}>
              Close
            </button>
          </div>

          {/* Associated Priests Section */}
          <div
            style={{
              marginTop: 14,
              padding: 14,
              borderRadius: 12,
              background: 'var(--parchment)',
              border: '1px solid var(--border)',
            }}>
            <h4 style={{ margin: '0 0 8px' }}>Associated Verified Priests ({linkedPriests.length})</h4>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
              <select
                className="select"
                style={{ width: 'auto', minWidth: 220 }}
                value={pickPriestId}
                onChange={(e) => setPickPriestId(e.target.value ? Number(e.target.value) : '')}>
                <option value="">Select Verified Priest to Link...</option>
                {allPriests.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.city})
                  </option>
                ))}
              </select>
              <input
                className="input"
                style={{ width: 200 }}
                value={pickPriestRole}
                onChange={(e) => setPickPriestRole(e.target.value)}
                placeholder="Role (e.g. Chief Archaka)"
              />
              <button type="button" className="btn btn-gold" onClick={associatePriest}>
                Associate Priest
              </button>
            </div>
            {linkedPriests.length > 0 ? (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {linkedPriests.map((lp) => (
                  <div
                    key={lp.id}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '6px 10px',
                      borderRadius: 999,
                      background: '#fff',
                      border: '1px solid var(--gold)',
                      fontSize: 12,
                    }}>
                    <span>🏅</span>
                    <strong>{lp.priest_name}</strong>
                    <span style={{ color: 'var(--muted)' }}>({lp.role_label})</span>
                    <button
                      type="button"
                      className="btn btn-danger"
                      style={{ padding: '2px 8px', fontSize: 11 }}
                      onClick={() => removePriestAssociation(lp.id)}>
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ margin: 0, fontSize: 12, color: 'var(--muted)' }}>
                No priests linked yet. Approving a community-referred Pandit or linking above associates them automatically.
              </p>
            )}
          </div>

          <div style={{ marginTop: 14, display: 'flex', gap: 8 }}>
            <input
              className="input"
              value={adminMsg}
              onChange={(e) => setAdminMsg(e.target.value)}
              placeholder="Post an official temple announcement or seva update..."
            />
            <button className="btn btn-primary" onClick={postOfficialAnnouncement}>
              Post Announcement
            </button>
          </div>

          <div className="grid-2" style={{ marginTop: 18 }}>
            <div>
              <h4 style={{ marginTop: 0 }}>Members & Heads ({members.length})</h4>
              {members.length === 0 ? (
                <p style={{ color: 'var(--muted)', fontSize: 13 }}>No members recorded yet.</p>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th>Member</th>
                      <th>Role</th>
                      <th>Status</th>
                      <th>Access</th>
                    </tr>
                  </thead>
                  <tbody>
                    {members.map((m) => (
                      <tr key={m.user_id}>
                        <td style={{ fontSize: 12 }}>
                          <strong>{m.display_name || 'Devotee'}</strong>
                          <div style={{ color: 'var(--muted)' }}>{m.email || `${m.user_id.slice(0, 12)}...`}</div>
                        </td>
                        <td>
                          <select
                            className="select"
                            value={m.member_role ?? 'follower'}
                            onChange={(e) =>
                              updateMember(m.user_id, {
                                member_role: e.target.value as MemberRow['member_role'],
                              })
                            }>
                            <option value="follower">follower (read + react)</option>
                            <option value="publisher">publisher (can post)</option>
                            <option value="admin">Community Head (full edit)</option>
                          </select>
                        </td>
                        <td>
                          <span className={`badge ${m.status === 'approved' ? 'ok' : m.status === 'banned' ? 'danger' : ''}`}>
                            {m.status}
                          </span>
                        </td>
                        <td>
                          <div className="row-actions">
                            <button className="btn btn-secondary" onClick={() => updateMember(m.user_id, { status: 'approved' })}>
                              Approve
                            </button>
                            <button className="btn btn-danger" onClick={() => updateMember(m.user_id, { status: 'banned' })}>
                              Ban
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div>
              <h4 style={{ marginTop: 0 }}>Recent Messages ({messages.length})</h4>
              {messages.length === 0 ? (
                <p style={{ color: 'var(--muted)', fontSize: 13 }}>No messages yet.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 280, overflowY: 'auto' }}>
                  {messages.map((msg) => (
                    <div
                      key={msg.id}
                      style={{
                        padding: 10,
                        borderRadius: 10,
                        border: '1px solid var(--border)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 8,
                      }}>
                      <div>
                        <div style={{ fontSize: 12, fontWeight: 700 }}>
                          {msg.sender_name} ({msg.sender_role})
                        </div>
                        <div style={{ fontSize: 13 }}>{msg.body}</div>
                      </div>
                      <button className="btn btn-danger" onClick={() => deleteMessage(msg.id)}>
                        Delete
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}

      <div className="card">
        <h3 style={{ marginTop: 0 }}>All Communities ({communities.length})</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Temple Community</th>
                <th>Location & Languages</th>
                <th>Access</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {communities.map((c) => {
                const langs = listFilledLanguages(c.translations);
                return (
                  <tr key={c.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        {c.avatar_url ? (
                          <img
                            src={c.avatar_url}
                            alt={c.name}
                            style={{ width: 42, height: 42, borderRadius: 21, objectFit: 'cover' }}
                          />
                        ) : null}
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <strong>{c.name}</strong>
                            {c.is_verified ? (
                              <span
                                title="Verified Community Golden Tick"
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
                            {c.member_count.toLocaleString()} members {c.is_verified ? '· Golden Verified' : '· Unverified'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div>{c.city}</div>
                      <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                        {c.latitude != null ? `${c.latitude}, ${c.longitude}` : 'No GPS'} ·{' '}
                        {langs.length > 0 ? langs.map((l) => l.toUpperCase()).join(', ') : 'EN'}
                      </div>
                    </td>
                    <td>
                      <select
                        className="select"
                        value={c.access_level}
                        onChange={(e) =>
                          updateAccess(c, { access_level: e.target.value as Community['access_level'] })
                        }>
                        <option value="public">public</option>
                        <option value="approval_required">approval_required</option>
                        <option value="private">private</option>
                        <option value="suspended">suspended</option>
                      </select>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          className="btn btn-gold"
                          onClick={() => updateAccess(c, { is_verified: !c.is_verified })}>
                          {c.is_verified ? 'Remove Golden Tick' : 'Grant Golden Tick ✓'}
                        </button>
                        <button className="btn btn-gold" onClick={() => openManageDrawer(c)}>
                          Moderate & Priests
                        </button>
                        <button
                          className="btn btn-secondary"
                          onClick={() => updateAccess(c, { channel_mode: c.channel_mode === false })}>
                          {c.channel_mode !== false ? 'Channel Mode' : 'Open Chat'}
                        </button>
                        <button
                          className="btn btn-secondary"
                          onClick={() =>
                            setForm({
                              ...EMPTY_FORM,
                              ...c,
                              translations: c.translations ?? {},
                            })
                          }>
                          Edit
                        </button>
                        <button
                          className="btn btn-secondary"
                          onClick={() => updateAccess(c, { is_active: !c.is_active })}>
                          {c.is_active ? 'Hide' : 'Show'}
                        </button>
                        <button className="btn btn-danger" onClick={() => handleDelete(c.id)}>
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
