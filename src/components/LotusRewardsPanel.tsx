import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

type LotusConfig = {
  enabled: boolean;
  lotus_per_story: number;
  lotus_per_streak_day: number;
  lotus_per_japa: number;
  tier_1_points: number;
  tier_1_label: string;
  tier_1_enabled: boolean;
  tier_2_points: number;
  tier_2_label: string;
  tier_2_enabled: boolean;
};

type DevoteeBalance = {
  id: string;
  full_name: string;
  email: string | null;
  city: string;
  lotus_points: number;
};

type LotusTx = {
  id: number;
  user_id: string;
  source_type: string;
  points: number;
  description: string;
  created_at: string;
};

const DEFAULT_CFG: LotusConfig = {
  enabled: true,
  lotus_per_story: 1,
  lotus_per_streak_day: 1,
  lotus_per_japa: 1,
  tier_1_points: 108,
  tier_1_label: 'Free Sankalpam / Archana Puja',
  tier_1_enabled: true,
  tier_2_points: 1000,
  tier_2_label: 'Free Grand Home / Special Homam Puja',
  tier_2_enabled: true,
};

export function LotusRewardsPanel() {
  const [cfg, setCfg] = useState<LotusConfig>(DEFAULT_CFG);
  const [devotees, setDevotees] = useState<DevoteeBalance[]>([]);
  const [transactions, setTransactions] = useState<LotusTx[]>([]);
  const [saving, setSaving] = useState(false);
  const [adjustDelta, setAdjustDelta] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  const loadAll = async () => {
    const [cfgRes, devRes, txRes] = await Promise.all([
      supabase.from('app_settings').select('value').eq('key', 'lotus_rewards').maybeSingle(),
      supabase
        .from('profiles')
        .select('id, full_name, email, city, lotus_points')
        .order('lotus_points', { ascending: false })
        .limit(50),
      supabase
        .from('lotus_transactions')
        .select('id, user_id, source_type, points, description, created_at')
        .order('created_at', { ascending: false })
        .limit(40),
    ]);

    if (cfgRes.data?.value) {
      setCfg({ ...DEFAULT_CFG, ...(cfgRes.data.value as Partial<LotusConfig>) });
    }
    if (devRes.data) setDevotees(devRes.data as DevoteeBalance[]);
    if (txRes.data) setTransactions(txRes.data as LotusTx[]);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const { error } = await supabase.from('app_settings').upsert(
        {
          key: 'lotus_rewards',
          value: cfg,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'key' }
      );
      if (error) {
        setNotice({ type: 'error', text: error.message });
      } else {
        setNotice({ type: 'ok', text: 'Lotus Rewards settings updated across the app!' });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleAdjust = async (userId: string) => {
    const raw = Number(adjustDelta[userId] ?? 0);
    if (!Number.isFinite(raw) || raw === 0) return;
    setNotice(null);
    const { data, error } = await supabase.rpc('admin_adjust_lotus', {
      p_target_user_id: userId,
      p_points: Math.round(raw),
      p_description: `Admin grant (${raw > 0 ? `+${raw}` : raw} Lotus)`,
    });
    if (error || !data?.ok) {
      setNotice({ type: 'error', text: error?.message || data?.error || 'Adjustment failed' });
    } else {
      setAdjustDelta((prev) => ({ ...prev, [userId]: '' }));
      setNotice({ type: 'ok', text: `Updated devotee balance to ${data.balance} 🪷.` });
      await loadAll();
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Lotus Points & Free Pooja Rewards</h1>
          <p className="page-sub">
            Enable/disable Lotus rewards, customize points earned per story/streak/Japa, set 108 & 1000 Free Pooja tiers, and adjust balances.
          </p>
        </div>
      </div>

      {notice ? <div className={`notice ${notice.type}`}>{notice.text}</div> : null}

      <form className="card" onSubmit={handleSaveSettings}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
          <h3 style={{ margin: 0 }}>Global Lotus Rules & Free Pooja Tiers</h3>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 14 }}>
            <input
              type="checkbox"
              checked={cfg.enabled}
              onChange={(e) => setCfg({ ...cfg, enabled: e.target.checked })}
            />
            Lotus Rewards Feature Enabled in App
          </label>
        </div>

        <div className="grid-2">
          <div className="field">
            <label>Lotus Earned per Story / Sloka Read</label>
            <input
              type="number"
              className="input"
              value={cfg.lotus_per_story}
              onChange={(e) => setCfg({ ...cfg, lotus_per_story: Number(e.target.value) })}
            />
          </div>
          <div className="field">
            <label>Lotus Earned per Daily Streak Day</label>
            <input
              type="number"
              className="input"
              value={cfg.lotus_per_streak_day}
              onChange={(e) => setCfg({ ...cfg, lotus_per_streak_day: Number(e.target.value) })}
            />
          </div>
          <div className="field">
            <label>Lotus Earned per 108 Daily Japa</label>
            <input
              type="number"
              className="input"
              value={cfg.lotus_per_japa}
              onChange={(e) => setCfg({ ...cfg, lotus_per_japa: Number(e.target.value) })}
            />
          </div>
          <div />

          <div className="field">
            <label>Tier 1 Required Lotus (Default 108)</label>
            <input
              type="number"
              className="input"
              value={cfg.tier_1_points}
              onChange={(e) => setCfg({ ...cfg, tier_1_points: Number(e.target.value) })}
            />
          </div>
          <div className="field">
            <label>Tier 1 Free Pooja Name</label>
            <input
              className="input"
              value={cfg.tier_1_label}
              onChange={(e) => setCfg({ ...cfg, tier_1_label: e.target.value })}
            />
          </div>
          <div className="field">
            <label>Tier 2 Required Lotus (Default 1000)</label>
            <input
              type="number"
              className="input"
              value={cfg.tier_2_points}
              onChange={(e) => setCfg({ ...cfg, tier_2_points: Number(e.target.value) })}
            />
          </div>
          <div className="field">
            <label>Tier 2 Free Pooja Name</label>
            <input
              className="input"
              value={cfg.tier_2_label}
              onChange={(e) => setCfg({ ...cfg, tier_2_label: e.target.value })}
            />
          </div>
        </div>

        <div style={{ display: 'flex', gap: 16, marginTop: 12, flexWrap: 'wrap' }}>
          <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13 }}>
            <input
              type="checkbox"
              checked={cfg.tier_1_enabled}
              onChange={(e) => setCfg({ ...cfg, tier_1_enabled: e.target.checked })}
            />
            Tier 1 Active ({cfg.tier_1_points} 🪷)
          </label>
          <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13 }}>
            <input
              type="checkbox"
              checked={cfg.tier_2_enabled}
              onChange={(e) => setCfg({ ...cfg, tier_2_enabled: e.target.checked })}
            />
            Tier 2 Active ({cfg.tier_2_points} 🪷)
          </label>
        </div>

        <button className="btn btn-primary" type="submit" disabled={saving} style={{ marginTop: 14 }}>
          {saving ? 'Saving Settings...' : 'Save Lotus Rules'}
        </button>
      </form>

      <div className="card table-wrap">
        <h3 style={{ marginTop: 0 }}>Devotee Lotus Balances ({devotees.length})</h3>
        <table>
          <thead>
            <tr>
              <th>Devotee</th>
              <th>City</th>
              <th>Balance</th>
              <th>Admin Adjust (+ / -)</th>
            </tr>
          </thead>
          <tbody>
            {devotees.map((d) => (
              <tr key={d.id}>
                <td>
                  <strong>{d.full_name || 'Devotee'}</strong>
                  <div style={{ fontSize: 12, color: 'var(--muted)' }}>{d.email}</div>
                </td>
                <td>{d.city}</td>
                <td>
                  <span className="badge ok">🪷 {d.lotus_points}</span>
                </td>
                <td>
                  <div className="row-actions" style={{ alignItems: 'center' }}>
                    <input
                      className="input"
                      type="number"
                      style={{ width: 95, padding: '6px 10px' }}
                      placeholder="+10"
                      value={adjustDelta[d.id] ?? ''}
                      onChange={(e) =>
                        setAdjustDelta((prev) => ({ ...prev, [d.id]: e.target.value }))
                      }
                    />
                    <button className="btn btn-gold" onClick={() => handleAdjust(d.id)}>
                      Apply
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card table-wrap">
        <h3 style={{ marginTop: 0 }}>Recent Lotus Activity ({transactions.length})</h3>
        {transactions.length === 0 ? (
          <p style={{ color: 'var(--muted)', fontSize: 13 }}>No Lotus transactions yet.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Task / Source</th>
                <th>Points</th>
                <th>Description</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((tx) => (
                <tr key={tx.id}>
                  <td><span className="badge">{tx.source_type}</span></td>
                  <td>
                    <strong style={{ color: tx.points >= 0 ? 'var(--success)' : 'var(--maroon)' }}>
                      {tx.points >= 0 ? `+${tx.points}` : tx.points} 🪷
                    </strong>
                  </td>
                  <td>{tx.description}</td>
                  <td style={{ fontSize: 12, color: 'var(--muted)' }}>
                    {new Date(tx.created_at).toLocaleString()}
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
