import { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { PanchangamDay } from '../types';

const CITY_PRESETS = [
  { city: 'Tirupati', latitude: 13.6288, longitude: 79.4192 },
  { city: 'Hyderabad', latitude: 17.385, longitude: 78.4867 },
  { city: 'Varanasi', latitude: 25.3176, longitude: 83.0068 },
  { city: 'Srisailam', latitude: 16.0733, longitude: 78.8687 },
  { city: 'Vijayawada', latitude: 16.5062, longitude: 80.648 },
  { city: 'Visakhapatnam', latitude: 17.6868, longitude: 83.2185 },
  { city: 'Kakinada', latitude: 16.9891, longitude: 82.2475 },
];

const EMPTY_FORM: PanchangamDay = {
  panchang_date: new Date().toISOString().slice(0, 10),
  city: 'Tirupati',
  tithi: '',
  nakshatra: '',
  vara: '',
  yoga: '',
  karana: '',
  sunrise: '06:20 AM',
  sunset: '05:54 PM',
  abhijit_muhurtam: '11:48 – 12:34',
  rahukalam: '13:30 – 15:00',
  telugu_summary: '',
  source: 'manual',
};

export function PanchangamPanel() {
  const [rows, setRows] = useState<PanchangamDay[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncCity, setSyncCity] = useState(CITY_PRESETS[0].city);
  const [customCity, setCustomCity] = useState('');
  const [customLat, setCustomLat] = useState('13.6288');
  const [customLon, setCustomLon] = useState('79.4192');
  const [targetMonth, setTargetMonth] = useState(new Date().toISOString().slice(0, 7));
  const [forceSync, setForceSync] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const [form, setForm] = useState<PanchangamDay>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [filterCity, setFilterCity] = useState('All');
  const [filterMonth, setFilterMonth] = useState('');
  const [notice, setNotice] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const editorRef = useRef<HTMLFormElement>(null);

  const uniqueCities = ['All', ...Array.from(new Set(rows.map((r) => r.city)))];
  const filteredRows = rows.filter((r) => {
    const cityOk = filterCity === 'All' || r.city === filterCity;
    const monthOk = !filterMonth || r.panchang_date.startsWith(filterMonth);
    return cityOk && monthOk;
  });

  const handleStartEdit = (row: PanchangamDay) => {
    setForm(row);
    editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const loadRows = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('panchangam_days')
      .select('*')
      .order('panchang_date', { ascending: true })
      .order('city', { ascending: true })
      .limit(200);
    if (!error && data) {
      setRows(data as PanchangamDay[]);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadRows();
  }, []);

  const handlePresetChange = (cityName: string) => {
    setSyncCity(cityName);
    const preset = CITY_PRESETS.find((c) => c.city === cityName);
    if (preset) {
      setCustomCity(preset.city);
      setCustomLat(String(preset.latitude));
      setCustomLon(String(preset.longitude));
    }
  };

  const runNavamshaSync = async (mode: 'month' | 'days15') => {
    setSyncing(true);
    setNotice(null);
    const targetCity = (customCity || syncCity).trim() || 'Tirupati';
    const lat = Number(customLat) || 13.6288;
    const lon = Number(customLon) || 79.4192;
    const [yrStr, moStr] = targetMonth.split('-');
    const year = Number(yrStr) || new Date().getFullYear();
    const month = Number(moStr) || new Date().getMonth() + 1;

    try {
      const { data, error } = await supabase.functions.invoke('sync-panchangam', {
        body:
          mode === 'month'
            ? {
                city: targetCity,
                latitude: lat,
                longitude: lon,
                tzone: 5.5,
                mode: 'month',
                year,
                month,
                force: forceSync,
              }
            : {
                city: targetCity,
                latitude: lat,
                longitude: lon,
                tzone: 5.5,
                days: 15,
                force: forceSync,
              },
      });
      if (error) {
        setNotice({ type: 'error', text: error.message });
      } else if (!data?.ok) {
        setNotice({
          type: 'error',
          text:
            data?.error ||
            'Could not sync from Navamsha API. Make sure NAVAMSHA_API_KEY is added in Supabase Edge Function Secrets.',
        });
      } else {
        setNotice({
          type: data.partialError ? 'error' : 'ok',
          text: data.partialError
            ? `Generated ${data.syncedCount} day(s) for ${data.city}, but some days failed: ${data.partialError}. Click again to fill remaining missing days.`
            : `Generated ${data.syncedCount} new day(s) and reused ${data.skippedCachedCount} cached day(s) for ${data.city}. All app users now read strictly from Supabase with zero extra API calls!`,
        });
        await loadRows();
      }
    } finally {
      setSyncing(false);
    }
  };

  const handleSaveManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.panchang_date || !form.city.trim() || !form.tithi.trim() || !form.nakshatra.trim()) {
      setNotice({ type: 'error', text: 'Date, City, Tithi, and Nakshatra are required.' });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const payload = {
        panchang_date: form.panchang_date,
        city: form.city.trim(),
        tithi: form.tithi.trim(),
        nakshatra: form.nakshatra.trim(),
        vara: form.vara?.trim() ?? '',
        yoga: form.yoga?.trim() ?? '',
        karana: form.karana?.trim() ?? '',
        sunrise: form.sunrise.trim(),
        sunset: form.sunset.trim(),
        abhijit_muhurtam: form.abhijit_muhurtam.trim(),
        rahukalam: form.rahukalam.trim(),
        telugu_summary: form.telugu_summary.trim(),
        source: form.source || 'manual',
      };
      const { error } = await supabase
        .from('panchangam_days')
        .upsert(payload, { onConflict: 'panchang_date,city' });
      if (error) {
        setNotice({ type: 'error', text: error.message });
      } else {
        setNotice({ type: 'ok', text: `Saved Panchangam for ${payload.city} (${payload.panchang_date}).` });
        setForm(EMPTY_FORM);
        await loadRows();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id?: number) => {
    if (!id) return;
    const { error } = await supabase.from('panchangam_days').delete().eq('id', id);
    if (error) {
      setNotice({ type: 'error', text: error.message });
    } else {
      await loadRows();
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Panchangam Monthly Generator & Cache</h1>
          <p className="page-sub">
            Generate an entire month at once from Navamsha API and store it in Supabase. App users read directly from your database—saving API calls.
          </p>
        </div>
      </div>

      {notice ? <div className={`notice ${notice.type}`}>{notice.text}</div> : null}

      <div className="card">
        <h3 style={{ marginTop: 0, marginBottom: 8 }}>Generate Entire Month / 15-Day Batch (Navamsha API)</h3>
        <p style={{ fontSize: 13, color: 'var(--muted)', marginTop: 0 }}>
          Need an API key? Sign up free at <strong>https://www.navamsha.in/auth/signup</strong> (10,000 free credits/month, no card), then add <code>NAVAMSHA_API_KEY</code> in <strong>Supabase Dashboard → Edge Functions → Secrets</strong>. Already-saved dates are skipped automatically.
        </p>
        <div className="grid-2" style={{ marginBottom: 12 }}>
          <div className="field">
            <label>Preset City</label>
            <select
              className="select"
              value={syncCity}
              onChange={(e) => handlePresetChange(e.target.value)}>
              {CITY_PRESETS.map((c) => (
                <option key={c.city} value={c.city}>
                  {c.city} ({c.latitude}, {c.longitude})
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Target Month (Full Month Sync)</label>
            <input
              type="month"
              className="input"
              value={targetMonth}
              onChange={(e) => setTargetMonth(e.target.value)}
            />
          </div>
          <div className="field">
            <label>City Name (Saved in DB)</label>
            <input
              className="input"
              value={customCity || syncCity}
              onChange={(e) => setCustomCity(e.target.value)}
            />
          </div>
          <div className="field">
            <label>Coordinates (Lat, Lon)</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="input"
                value={customLat}
                onChange={(e) => setCustomLat(e.target.value)}
                placeholder="Latitude"
              />
              <input
                className="input"
                value={customLon}
                onChange={(e) => setCustomLon(e.target.value)}
                placeholder="Longitude"
              />
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            className="btn btn-primary"
            disabled={syncing}
            onClick={() => runNavamshaSync('month')}>
            {syncing ? 'Generating Month...' : `Generate Entire Month (${targetMonth})`}
          </button>
          <button
            className="btn btn-gold"
            disabled={syncing}
            onClick={() => runNavamshaSync('days15')}>
            {syncing ? 'Syncing...' : 'Sync Next 15 Days'}
          </button>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
            <input
              type="checkbox"
              checked={forceSync}
              onChange={(e) => setForceSync(e.target.checked)}
            />
            Overwrite already cached dates
          </label>
        </div>
      </div>

      <form ref={editorRef} className="card" onSubmit={handleSaveManual}>
        <h3 style={{ marginTop: 0, marginBottom: 12 }}>
          {form.id
            ? `Manual Panchangam Editor — Modifying ${form.city} (${form.panchang_date})`
            : 'Manual Panchangam Editor (Add or Modify Any Day)'}
        </h3>
        <div className="grid-2">
          <div className="field">
            <label>Date</label>
            <input
              type="date"
              className="input"
              value={form.panchang_date}
              onChange={(e) => setForm({ ...form, panchang_date: e.target.value })}
            />
          </div>
          <div className="field">
            <label>City</label>
            <input
              className="input"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
            />
          </div>
          <div className="field">
            <label>Tithi</label>
            <input
              className="input"
              value={form.tithi}
              onChange={(e) => setForm({ ...form, tithi: e.target.value })}
              placeholder="Shukla Ekadashi"
            />
          </div>
          <div className="field">
            <label>Nakshatra</label>
            <input
              className="input"
              value={form.nakshatra}
              onChange={(e) => setForm({ ...form, nakshatra: e.target.value })}
              placeholder="Ashwini"
            />
          </div>
          <div className="field">
            <label>Vara (Weekday)</label>
            <input
              className="input"
              value={form.vara ?? ''}
              onChange={(e) => setForm({ ...form, vara: e.target.value })}
              placeholder="Guruvara"
            />
          </div>
          <div className="field">
            <label>Yoga / Karana</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="input"
                value={form.yoga ?? ''}
                onChange={(e) => setForm({ ...form, yoga: e.target.value })}
                placeholder="Yoga"
              />
              <input
                className="input"
                value={form.karana ?? ''}
                onChange={(e) => setForm({ ...form, karana: e.target.value })}
                placeholder="Karana"
              />
            </div>
          </div>
          <div className="field">
            <label>Sunrise</label>
            <input
              className="input"
              value={form.sunrise}
              onChange={(e) => setForm({ ...form, sunrise: e.target.value })}
            />
          </div>
          <div className="field">
            <label>Sunset</label>
            <input
              className="input"
              value={form.sunset}
              onChange={(e) => setForm({ ...form, sunset: e.target.value })}
            />
          </div>
          <div className="field">
            <label>Abhijit Muhurtam</label>
            <input
              className="input"
              value={form.abhijit_muhurtam}
              onChange={(e) => setForm({ ...form, abhijit_muhurtam: e.target.value })}
            />
          </div>
          <div className="field">
            <label>Rahukalam</label>
            <input
              className="input"
              value={form.rahukalam}
              onChange={(e) => setForm({ ...form, rahukalam: e.target.value })}
            />
          </div>
          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <label>Summary / Special Note</label>
            <input
              className="input"
              value={form.telugu_summary}
              onChange={(e) => setForm({ ...form, telugu_summary: e.target.value })}
              placeholder="శుక్ల ఏకాదశి · విష్ణు సహస్రనామ పారాయణం శుభప్రదం"
            />
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
          <button className="btn btn-primary" type="submit" disabled={saving}>
            {saving ? 'Saving...' : 'Save Panchangam Day'}
          </button>
          {form.id ? (
            <button className="btn btn-secondary" type="button" onClick={() => setForm(EMPTY_FORM)}>
              Cancel Edit
            </button>
          ) : null}
        </div>
      </form>

      <div className="card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
            marginBottom: 12,
          }}>
          <h3 style={{ margin: 0 }}>Stored Panchangam Days ({filteredRows.length})</h3>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <select
              className="select"
              style={{ width: 'auto' }}
              value={filterCity}
              onChange={(e) => setFilterCity(e.target.value)}>
              {uniqueCities.map((c) => (
                <option key={c} value={c}>
                  City: {c}
                </option>
              ))}
            </select>
            <input
              type="month"
              className="input"
              style={{ width: 'auto' }}
              value={filterMonth}
              onChange={(e) => setFilterMonth(e.target.value)}
            />
            {filterMonth ? (
              <button className="btn btn-secondary" onClick={() => setFilterMonth('')}>
                All Months
              </button>
            ) : null}
          </div>
        </div>
        {loading ? (
          <p>Loading...</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>City</th>
                  <th>Tithi & Nakshatra</th>
                  <th>Muhurtam / Rahukalam</th>
                  <th>Source</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((r) => (
                  <tr key={r.id ?? `${r.panchang_date}-${r.city}`}>
                    <td><strong>{r.panchang_date}</strong></td>
                    <td>{r.city}</td>
                    <td>
                      <div>{r.tithi}</div>
                      <div style={{ fontSize: 12, color: 'var(--muted)' }}>{r.nakshatra}</div>
                    </td>
                    <td>
                      <div>{r.abhijit_muhurtam}</div>
                      <div style={{ fontSize: 12, color: 'var(--muted)' }}>Rahu: {r.rahukalam}</div>
                    </td>
                    <td>
                      <span className={`badge ${r.source === 'navamsha' ? 'ok' : ''}`}>
                        {r.source || 'manual'}
                      </span>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button className="btn btn-secondary" onClick={() => handleStartEdit(r)}>
                          Edit
                        </button>
                        <button className="btn btn-danger" onClick={() => handleDelete(r.id)}>
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
