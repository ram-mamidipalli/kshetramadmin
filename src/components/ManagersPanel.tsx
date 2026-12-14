import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import {
  type AdminManager,
  MANAGED_SECTION_OPTIONS,
  type ManagedSectionKey,
} from '../types';

export function ManagersPanel({ currentUserId }: { currentUserId: string }) {
  const [managers, setManagers] = useState<AdminManager[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [allowedSections, setAllowedSections] = useState<ManagedSectionKey[]>([
    'banners',
    'stories',
    'tours',
  ]);
  const [isActive, setIsActive] = useState(true);

  const loadManagers = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('admin_managers')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) {
      setNotice({ type: 'error', text: error.message });
    } else if (data) {
      setManagers(data as AdminManager[]);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadManagers();
  }, []);

  const toggleSection = (key: ManagedSectionKey) => {
    setAllowedSections((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

  const resetForm = () => {
    setEditingId(null);
    setEmail('');
    setDisplayName('');
    setAllowedSections(['banners', 'stories', 'tours']);
    setIsActive(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setNotice({ type: 'error', text: 'Please enter a valid manager email address.' });
      return;
    }
    if (allowedSections.length === 0) {
      setNotice({
        type: 'error',
        text: 'Select at least one section this manager is permitted to manage.',
      });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        email: cleanEmail,
        display_name: displayName.trim() || cleanEmail.split('@')[0],
        allowed_sections: allowedSections,
        is_active: isActive,
        added_by: currentUserId,
        updated_at: new Date().toISOString(),
      };

      const { error } = editingId
        ? await supabase.from('admin_managers').update(payload).eq('id', editingId)
        : await supabase.from('admin_managers').upsert(payload, { onConflict: 'email' });

      if (error) {
        setNotice({ type: 'error', text: error.message });
        return;
      }

      setNotice({
        type: 'ok',
        text: editingId
          ? `Updated manager permissions for ${cleanEmail}.`
          : `Granted Manager Portal access to ${cleanEmail}! They can sign in under "Manager Login".`,
      });
      resetForm();
      await loadManagers();
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (m: AdminManager) => {
    setEditingId(m.id);
    setEmail(m.email);
    setDisplayName(m.display_name);
    setAllowedSections(m.allowed_sections ?? []);
    setIsActive(m.is_active);
    setNotice(null);
  };

  const toggleActive = async (m: AdminManager) => {
    const { error } = await supabase
      .from('admin_managers')
      .update({ is_active: !m.is_active, updated_at: new Date().toISOString() })
      .eq('id', m.id);
    if (error) {
      setNotice({ type: 'error', text: error.message });
    } else {
      await loadManagers();
    }
  };

  const handleDelete = async (m: AdminManager) => {
    const { error } = await supabase.from('admin_managers').delete().eq('id', m.id);
    if (error) {
      setNotice({ type: 'error', text: error.message });
    } else {
      setNotice({ type: 'ok', text: `Removed manager access for ${m.email}.` });
      await loadManagers();
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Managers &amp; Role Permissions</h1>
          <p className="page-sub">
            Grant scoped Manager Dashboard access by email and choose exactly which sections each manager controls.
          </p>
        </div>
      </div>

      {notice ? <div className={`notice ${notice.type}`}>{notice.text}</div> : null}

      <form className="card" onSubmit={handleSave}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 12 }}>
          <h3 style={{ margin: 0 }}>
            {editingId ? 'Edit Manager Access' : 'Invite / Grant Manager Access by Email'}
          </h3>
          {editingId ? (
            <button type="button" className="btn btn-secondary" onClick={resetForm}>
              Cancel Edit
            </button>
          ) : null}
        </div>

        <div className="grid-2" style={{ marginBottom: 14 }}>
          <div className="field">
            <label>Manager Email ID *</label>
            <input
              type="email"
              className="input"
              placeholder="manager@kshetram.app"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label>Manager Name / Title</label>
            <input
              type="text"
              className="input"
              placeholder="e.g., Content & Tours Lead"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 10, flexWrap: 'wrap' }}>
          <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--muted)' }}>
            SECTIONS THIS MANAGER CAN ACCESS ({allowedSections.length} SELECTED)
          </label>
          <div className="row-actions">
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '5px 12px', fontSize: 11 }}
              onClick={() => setAllowedSections(MANAGED_SECTION_OPTIONS.map((o) => o.key))}>
              Select All
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '5px 12px', fontSize: 11 }}
              onClick={() => setAllowedSections([])}>
              Clear All
            </button>
          </div>
        </div>

        <div className="perm-grid">
          {MANAGED_SECTION_OPTIONS.map((opt) => {
            const checked = allowedSections.includes(opt.key);
            return (
              <label
                key={opt.key}
                className={`perm-tile ${checked ? 'selected' : ''}`}>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleSection(opt.key)}
                />
                <div>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>{opt.label}</div>
                  <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 2 }}>
                    {opt.description}
                  </div>
                </div>
              </label>
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 16, flexWrap: 'wrap', gap: 12 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600 }}>
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
            />
            Manager access active (can log into Manager Dashboard)
          </label>
          <button className="btn btn-primary" type="submit" disabled={saving}>
            {saving ? 'Saving...' : editingId ? 'Update Permissions' : 'Grant Manager Access'}
          </button>
        </div>
      </form>

      <div className="card table-wrap">
        <h3 style={{ marginTop: 0 }}>Authorized Managers ({managers.length})</h3>
        <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 0 }}>
          Any user whose email matches an active entry below will be able to sign in with their Kshetram email &amp; password under <strong>Manager Login</strong>.
        </p>

        {loading ? (
          <p style={{ color: 'var(--muted)' }}>Loading managers...</p>
        ) : managers.length === 0 ? (
          <p style={{ color: 'var(--muted)' }}>
            No managers added yet. Enter a team member&apos;s email above to grant scoped access.
          </p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Manager</th>
                <th>Permitted Dashboard Sections</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {managers.map((m) => (
                <tr key={m.id}>
                  <td>
                    <strong>{m.display_name || m.email}</strong>
                    <div style={{ fontSize: 12, color: 'var(--muted)' }}>{m.email}</div>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {(m.allowed_sections ?? []).map((sec) => {
                        const meta = MANAGED_SECTION_OPTIONS.find((o) => o.key === sec);
                        return (
                          <span key={sec} className="badge">
                            {meta?.label ?? sec}
                          </span>
                        );
                      })}
                    </div>
                  </td>
                  <td>
                    <span className={`badge ${m.is_active ? 'ok' : 'danger'}`}>
                      {m.is_active ? 'Active' : 'Paused'}
                    </span>
                  </td>
                  <td>
                    <div className="row-actions">
                      <button type="button" className="btn btn-secondary" onClick={() => startEdit(m)}>
                        Edit Access
                      </button>
                      <button type="button" className="btn btn-gold" onClick={() => toggleActive(m)}>
                        {m.is_active ? 'Pause' : 'Activate'}
                      </button>
                      <button type="button" className="btn btn-danger" onClick={() => handleDelete(m)}>
                        Remove
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
