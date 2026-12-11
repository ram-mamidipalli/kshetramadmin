import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { R2MediaUploader } from './R2MediaUploader';

type WaitlistRow = {
  id: number;
  email: string;
  city: string | null;
  preferred_language: string | null;
  created_at: string;
};

export function IntegrationsPanel() {
  const [waitlist, setWaitlist] = useState<WaitlistRow[]>([]);
  const [testUrl, setTestUrl] = useState('');

  const loadWaitlist = async () => {
    const { data } = await supabase
      .from('waitlist')
      .select('id, email, city, preferred_language, created_at')
      .order('created_at', { ascending: false })
      .limit(50);
    if (data) setWaitlist(data as WaitlistRow[]);
  };

  useEffect(() => {
    loadWaitlist();
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Media Storage & Waitlist</h1>
          <p className="page-sub">
            Upload images, audio bhajans, and short videos right now using Supabase Free Storage (1 GB free, no credit card needed).
          </p>
        </div>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Test Media File Upload (Ready Now · $0 / No Card)</h3>
        <p style={{ fontSize: 13, color: 'var(--muted)' }}>
          Files upload directly to your public <code>media</code> bucket in Supabase (up to 50 MB per file, 1 GB total free). Later, when your library grows past 1 GB, you can switch the dropdown to Cloudflare R2 anytime.
        </p>
        <R2MediaUploader
          label="Test File Upload"
          value={testUrl}
          onChange={setTestUrl}
          accept="image/*,audio/*,video/*"
          folder="images"
        />
      </div>

      <div className="card table-wrap">
        <h3 style={{ marginTop: 0 }}>Waitlist Signups ({waitlist.length})</h3>
        {waitlist.length === 0 ? (
          <p style={{ color: 'var(--muted)', fontSize: 13 }}>No waitlist signups recorded yet.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Email</th>
                <th>City</th>
                <th>Language</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {waitlist.map((w) => (
                <tr key={w.id}>
                  <td><strong>{w.email}</strong></td>
                  <td>{w.city || '—'}</td>
                  <td>{w.preferred_language || 'en'}</td>
                  <td>
                    <button
                      className="btn btn-danger"
                      onClick={async () => {
                        await supabase.from('waitlist').delete().eq('id', w.id);
                        await loadWaitlist();
                      }}>
                      Remove
                    </button>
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
