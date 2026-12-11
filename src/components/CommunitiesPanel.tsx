import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Community } from '../types';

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

const EMPTY_FORM: Partial<Community> = {
  name: '',
  city: '',
  description: '',
  pinned_announcement: '',
  member_count: 1,
  is_verified: true,
  is_active: true,
  channel_mode: true,
  access_level: 'public',
  latitude: null,
  longitude: null,
};

export function CommunitiesPanel() {
  const [communities, setCommunities] = useState<Community[]>([]);
  const [form, setForm] = useState<Partial<Community>>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  const [selectedComm, setSelectedComm] = useState<Community | null>(null);
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [adminMsg, setAdminMsg] = useState('');

  const loadCommunities = async () => {
    const { data, error } = await supabase
      .from('communities')
      .select('*')
      .order('id', { ascending: false });
    if (!error && data) {
      setCommunities(data as Community[]);
    }
  };

  useEffect(() => {
    loadCommunities();
  }, []);

  const openManageDrawer = async (comm: Community) => {
    setSelectedComm(comm);
    const [mRes, msgRes] = await Promise.all([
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
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name?.trim() || !form.city?.trim()) {
      setNotice({ type: 'error', text: 'Community Name and City are required.' });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const payload = {
        name: form.name.trim(),
        city: form.city.trim(),
        description: form.description?.trim() ?? '',
        pinned_announcement: form.pinned_announcement?.trim() ?? '',
        member_count: Number(form.member_count ?? 1),
        is_verified: Boolean(form.is_verified),
        is_active: form.is_active !== false,
        channel_mode: form.channel_mode !== false,
        access_level: form.access_level ?? 'public',
        latitude: form.latitude !== null && form.latitude !== undefined ? Number(form.latitude) : null,
        longitude: form.longitude !== null && form.longitude !== undefined ? Number(form.longitude) : null,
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
          <h1 className="page-title">Temple Communities & Access Control</h1>
          <p className="page-sub">
            Create temple sanghas, set GPS coordinates for nearby discovery, toggle public/private/suspended access, and moderate chats.
          </p>
        </div>
      </div>

      {notice ? <div className={`notice ${notice.type}`}>{notice.text}</div> : null}

      <form className="card" onSubmit={handleSave}>
        <h3 style={{ marginTop: 0, marginBottom: 12 }}>
          {form.id ? `Edit Community: ${form.name}` : 'Create New Temple Community'}
        </h3>
        <div className="grid-2">
          <div className="field">
            <label>Temple / Sangha Name</label>
            <input
              className="input"
              value={form.name ?? ''}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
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
          <div className="field">
            <label>Latitude (for Nearby GPS Match)</label>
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
            <label>Longitude (for Nearby GPS Match)</label>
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
            <label>Description</label>
            <textarea
              className="textarea"
              value={form.description ?? ''}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <label>Pinned Announcement Banner</label>
            <input
              className="input"
              value={form.pinned_announcement ?? ''}
              onChange={(e) => setForm({ ...form, pinned_announcement: e.target.value })}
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
            WhatsApp Channel Mode (Only Authorized Publishers Post; Followers Read & React)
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
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0 }}>
              Access & Moderation: {selectedComm.name} ({selectedComm.city})
            </h3>
            <button className="btn btn-secondary" onClick={() => setSelectedComm(null)}>
              Close
            </button>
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
              <h4 style={{ marginTop: 0 }}>Members ({members.length})</h4>
              {members.length === 0 ? (
                <p style={{ color: 'var(--muted)', fontSize: 13 }}>No members recorded yet.</p>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th>Member</th>
                      <th>Channel Role</th>
                      <th>Status</th>
                      <th>Set Access</th>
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
                            <option value="publisher">publisher (can message)</option>
                            <option value="admin">admin (full channel)</option>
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
                <th>Location / Coords</th>
                <th>Access</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {communities.map((c) => (
                <tr key={c.id}>
                  <td>
                    <strong>{c.name}</strong>
                    <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                      {c.member_count.toLocaleString()} members {c.is_verified ? '· Verified' : ''} {c.is_auto_discovered ? '· Auto-OSM' : ''}
                    </div>
                  </td>
                  <td>
                    <div>{c.city}</div>
                    <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                      {c.latitude != null ? `${c.latitude}, ${c.longitude}` : 'No GPS coords'}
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
                      <button className="btn btn-gold" onClick={() => openManageDrawer(c)}>
                        Moderate
                      </button>
                      <button
                        className="btn btn-secondary"
                        onClick={() => updateAccess(c, { channel_mode: c.channel_mode === false })}>
                        {c.channel_mode !== false ? 'Channel Mode' : 'Open Chat'}
                      </button>
                      <button className="btn btn-secondary" onClick={() => setForm(c)}>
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
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

