import { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { AdminLanguage, PanchangamDay } from '../types';
import {
  getLangField,
  LanguageTabs,
  listFilledLanguages,
  resolveBaseField,
  setLangField,
} from './LanguageTabs';

const CITY_PRESETS = ['Tirupati', 'Hyderabad', 'Varanasi', 'Srisailam', 'Vijayawada', 'Visakhapatnam', 'Kakinada'];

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
  brahma_muhurtam: '04:44 – 05:32 AM',
  gulika_kalam: '09:00 – 10:30 AM',
  yamaganda: '07:30 – 09:00 AM',
  durmuhurtam: '10:15 – 11:00 AM',
  festival_note: '',
  telugu_summary: '',
  source: 'manual',
  translations: {},
};

function addDaysIso(baseIso: string, offset: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() + offset);
  return dt.toISOString().slice(0, 10);
}

function getWeekdayName(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  return ['Ravivara (Sun)', 'Somavara (Mon)', 'Mangalavara (Tue)', 'Budhavara (Wed)', 'Guruvara (Thu)', 'Shukravara (Fri)', 'Shanivara (Sat)'][dt.getUTCDay()];
}

export function PanchangamPanel() {
  const [rows, setRows] = useState<PanchangamDay[]>([]);
  const [loading, setLoading] = useState(true);

  // 15-Day Batch Manual Entry Sheet
  const [batchCity, setBatchCity] = useState('Tirupati');
  const [customBatchCity, setCustomBatchCity] = useState('');
  const [batchStartDate, setBatchStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [batchRows, setBatchRows] = useState<PanchangamDay[]>([]);
  const [savingBatch, setSavingBatch] = useState(false);

  // Single-Day Manual Editor
  const [editLang, setEditLang] = useState<AdminLanguage>('en');
  const [form, setForm] = useState<PanchangamDay>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  // Stored Table Filters
  const [filterCity, setFilterCity] = useState('All');
  const [filterMonth, setFilterMonth] = useState('');
  const [notice, setNotice] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const editorRef = useRef<HTMLFormElement>(null);

  const effectiveBatchCity = customBatchCity.trim() || batchCity;

  const uniqueCities = ['All', ...Array.from(new Set(rows.map((r) => r.city)))];
  const filteredRows = rows.filter((r) => {
    const cityOk = filterCity === 'All' || r.city === filterCity;
    const monthOk = !filterMonth || r.panchang_date.startsWith(filterMonth);
    return cityOk && monthOk;
  });

  const buildBatchSheet = (existingRows: PanchangamDay[], startIso: string, city: string) => {
    const next15: PanchangamDay[] = [];
    for (let i = 0; i < 15; i += 1) {
      const dIso = addDaysIso(startIso, i);
      const found = existingRows.find(
        (r) => r.panchang_date === dIso && r.city.toLowerCase() === city.toLowerCase()
      );
      if (found) {
        next15.push({
          ...EMPTY_FORM,
          ...found,
          city,
          source: 'manual',
        });
      } else {
        next15.push({
          ...EMPTY_FORM,
          panchang_date: dIso,
          city,
          vara: getWeekdayName(dIso),
          source: 'manual',
        });
      }
    }
    setBatchRows(next15);
  };

  const loadRows = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('panchangam_days')
      .select('*')
      .order('panchang_date', { ascending: true })
      .order('city', { ascending: true })
      .limit(240);
    if (!error && data) {
      const typed = data as PanchangamDay[];
      setRows(typed);
      buildBatchSheet(typed, batchStartDate, effectiveBatchCity);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadRows();
  }, []);

  const handleLoad15DaySheet = () => {
    buildBatchSheet(rows, batchStartDate, effectiveBatchCity);
    setNotice({
      type: 'ok',
      text: `Loaded 15-day manual sheet for ${effectiveBatchCity} starting ${batchStartDate}. Edit any day and save all at once.`,
    });
  };

  const updateBatchCell = (idx: number, field: keyof PanchangamDay, value: string) => {
    setBatchRows((prev) => prev.map((r, i) => (i === idx ? { ...r, [field]: value } : r)));
  };

  const handleCopyDay1Timings = () => {
    if (batchRows.length === 0) return;
    const first = batchRows[0];
    setBatchRows((prev) =>
      prev.map((r, idx) =>
        idx === 0
          ? r
          : {
              ...r,
              sunrise: r.sunrise || first.sunrise,
              sunset: r.sunset || first.sunset,
              abhijit_muhurtam: first.abhijit_muhurtam,
              rahukalam: r.rahukalam || first.rahukalam,
              brahma_muhurtam: first.brahma_muhurtam ?? '',
              gulika_kalam: first.gulika_kalam ?? '',
              yamaganda: first.yamaganda ?? '',
              durmuhurtam: first.durmuhurtam ?? '',
            }
      )
    );
    setNotice({ type: 'ok', text: 'Copied Day 1 Muhurtam & timings across all 15 rows.' });
  };

  const handleSaveBatch = async () => {
    const filled = batchRows.filter((r) => r.tithi.trim() && r.nakshatra.trim());
    if (filled.length === 0) {
      setNotice({
        type: 'error',
        text: 'Enter at least Tithi and Nakshatra on 1 or more rows before saving.',
      });
      return;
    }

    setSavingBatch(true);
    setNotice(null);
    try {
      const payloads = filled.map((r) => ({
        panchang_date: r.panchang_date,
        city: effectiveBatchCity,
        tithi: r.tithi.trim(),
        nakshatra: r.nakshatra.trim(),
        vara: (r.vara ?? '').trim(),
        yoga: (r.yoga ?? '').trim(),
        karana: (r.karana ?? '').trim(),
        sunrise: r.sunrise.trim() || '06:20 AM',
        sunset: r.sunset.trim() || '05:54 PM',
        abhijit_muhurtam: r.abhijit_muhurtam.trim() || '11:48 – 12:34',
        rahukalam: r.rahukalam.trim() || '13:30 – 15:00',
        brahma_muhurtam: (r.brahma_muhurtam ?? '').trim(),
        gulika_kalam: (r.gulika_kalam ?? '').trim(),
        yamaganda: (r.yamaganda ?? '').trim(),
        durmuhurtam: (r.durmuhurtam ?? '').trim(),
        festival_note: (r.festival_note ?? '').trim(),
        telugu_summary: r.telugu_summary.trim(),
        source: 'manual',
      }));

      const { error } = await supabase
        .from('panchangam_days')
        .upsert(payloads, { onConflict: 'panchang_date,city' });

      if (error) {
        setNotice({ type: 'error', text: error.message });
      } else {
        setNotice({
          type: 'ok',
          text: `Saved ${payloads.length} manual Panchangam day(s) for ${effectiveBatchCity}! App users automatically see each date’s exact entry.`,
        });
        await loadRows();
      }
    } finally {
      setSavingBatch(false);
    }
  };

  const handleStartEdit = (row: PanchangamDay) => {
    setForm({ ...EMPTY_FORM, ...row, translations: row.translations ?? {} });
    editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSaveManual = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedTithi = resolveBaseField(form.translations, 'tithi', form.tithi);
    const resolvedNakshatra = resolveBaseField(form.translations, 'nakshatra', form.nakshatra);
    if (!form.panchang_date || !form.city.trim() || !resolvedTithi || !resolvedNakshatra) {
      setNotice({ type: 'error', text: 'Date, City, Tithi, and Nakshatra are required.' });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const payload = {
        panchang_date: form.panchang_date,
        city: form.city.trim(),
        tithi: resolvedTithi,
        nakshatra: resolvedNakshatra,
        vara: resolveBaseField(form.translations, 'vara', form.vara ?? ''),
        yoga: resolveBaseField(form.translations, 'yoga', form.yoga ?? ''),
        karana: resolveBaseField(form.translations, 'karana', form.karana ?? ''),
        sunrise: form.sunrise.trim(),
        sunset: form.sunset.trim(),
        abhijit_muhurtam: form.abhijit_muhurtam.trim(),
        rahukalam: form.rahukalam.trim(),
        brahma_muhurtam: form.brahma_muhurtam?.trim() ?? '',
        gulika_kalam: form.gulika_kalam?.trim() ?? '',
        yamaganda: form.yamaganda?.trim() ?? '',
        durmuhurtam: form.durmuhurtam?.trim() ?? '',
        festival_note: resolveBaseField(form.translations, 'festival_note', form.festival_note ?? ''),
        telugu_summary: resolveBaseField(form.translations, 'telugu_summary', form.telugu_summary),
        source: 'manual',
        translations: form.translations ?? {},
      };
      const { error } = await supabase
        .from('panchangam_days')
        .upsert(payload, { onConflict: 'panchang_date,city' });
      if (error) {
        setNotice({ type: 'error', text: error.message });
      } else {
        setNotice({ type: 'ok', text: `Saved manual Panchangam for ${payload.city} (${payload.panchang_date}).` });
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
          <h1 className="page-title">Manual 15-Day Panchangam Manager</h1>
          <p className="page-sub">
            Enter accurate Panchangam details manually for the next 15 days at once (external API calls disabled). The Kshetram app automatically reads the matching date & allows users to browse past 7 days to next 7 days.
          </p>
        </div>
      </div>

      {notice ? <div className={`notice ${notice.type}`}>{notice.text}</div> : null}

      {/* 15-Day Batch Manual Entry */}
      <div className="card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            gap: 12,
            flexWrap: 'wrap',
            marginBottom: 14,
          }}>
          <div>
            <h3 style={{ margin: '0 0 4px' }}>15-Day Batch Manual Entry Sheet</h3>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>
              Choose City & Start Date, fill each day’s Tithi, Nakshatra & timings, then save all 15 days together.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <select
              className="select"
              style={{ width: 'auto' }}
              value={batchCity}
              onChange={(e) => {
                setBatchCity(e.target.value);
                setCustomBatchCity('');
              }}>
              {CITY_PRESETS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              className="input"
              style={{ width: 150 }}
              value={customBatchCity}
              onChange={(e) => setCustomBatchCity(e.target.value)}
              placeholder="Or custom city"
            />
            <input
              type="date"
              className="input"
              style={{ width: 'auto' }}
              value={batchStartDate}
              onChange={(e) => setBatchStartDate(e.target.value)}
            />
            <button type="button" className="btn btn-secondary" onClick={handleLoad15DaySheet}>
              Load 15-Day Sheet
            </button>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Tithi *</th>
                <th>Nakshatra *</th>
                <th>Vara</th>
                <th>Sunrise / Sunset</th>
                <th>Abhijit / Rahu</th>
                <th>Yoga / Karana</th>
                <th>Note / Festival</th>
              </tr>
            </thead>
            <tbody>
              {batchRows.map((row, idx) => (
                <tr key={row.panchang_date}>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <strong>{row.panchang_date}</strong>
                    <div style={{ fontSize: 11, color: 'var(--muted)' }}>Day {idx + 1}</div>
                  </td>
                  <td>
                    <input
                      className="input"
                      style={{ minWidth: 145 }}
                      value={row.tithi}
                      onChange={(e) => updateBatchCell(idx, 'tithi', e.target.value)}
                      placeholder="Shukla Ekadashi"
                    />
                  </td>
                  <td>
                    <input
                      className="input"
                      style={{ minWidth: 135 }}
                      value={row.nakshatra}
                      onChange={(e) => updateBatchCell(idx, 'nakshatra', e.target.value)}
                      placeholder="Rohini"
                    />
                  </td>
                  <td>
                    <input
                      className="input"
                      style={{ minWidth: 120 }}
                      value={row.vara ?? ''}
                      onChange={(e) => updateBatchCell(idx, 'vara', e.target.value)}
                      placeholder="Guruvara"
                    />
                  </td>
                  <td>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <input
                        className="input"
                        style={{ minWidth: 105 }}
                        value={row.sunrise}
                        onChange={(e) => updateBatchCell(idx, 'sunrise', e.target.value)}
                        placeholder="06:20 AM"
                      />
                      <input
                        className="input"
                        style={{ minWidth: 105 }}
                        value={row.sunset}
                        onChange={(e) => updateBatchCell(idx, 'sunset', e.target.value)}
                        placeholder="05:54 PM"
                      />
                    </div>
                  </td>
                  <td>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <input
                        className="input"
                        style={{ minWidth: 120 }}
                        value={row.abhijit_muhurtam}
                        onChange={(e) => updateBatchCell(idx, 'abhijit_muhurtam', e.target.value)}
                        placeholder="11:48 – 12:34"
                      />
                      <input
                        className="input"
                        style={{ minWidth: 120 }}
                        value={row.rahukalam}
                        onChange={(e) => updateBatchCell(idx, 'rahukalam', e.target.value)}
                        placeholder="13:30 – 15:00"
                      />
                    </div>
                  </td>
                  <td>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <input
                        className="input"
                        style={{ minWidth: 115 }}
                        value={row.yoga ?? ''}
                        onChange={(e) => updateBatchCell(idx, 'yoga', e.target.value)}
                        placeholder="Yoga"
                      />
                      <input
                        className="input"
                        style={{ minWidth: 115 }}
                        value={row.karana ?? ''}
                        onChange={(e) => updateBatchCell(idx, 'karana', e.target.value)}
                        placeholder="Karana"
                      />
                    </div>
                  </td>
                  <td>
                    <input
                      className="input"
                      style={{ minWidth: 175 }}
                      value={row.telugu_summary}
                      onChange={(e) => updateBatchCell(idx, 'telugu_summary', e.target.value)}
                      placeholder="Festival / Special Note"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div style={{ display: 'flex', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-primary"
            disabled={savingBatch}
            onClick={handleSaveBatch}>
            {savingBatch ? 'Saving 15-Day Sheet...' : `Save Filled Days for ${effectiveBatchCity}`}
          </button>
          <button type="button" className="btn btn-gold" onClick={handleCopyDay1Timings}>
            Copy Day 1 Muhurtam & Timings to All 15 Days
          </button>
        </div>
      </div>

      {/* Single-Day Full Details Manual Editor */}
      <form ref={editorRef} className="card" onSubmit={handleSaveManual}>
        <h3 style={{ marginTop: 0, marginBottom: 12 }}>
          {form.id
            ? `Detailed Single-Day Editor — ${form.city} (${form.panchang_date})`
            : 'Detailed Single-Day Editor (All View More Fields & Languages)'}
        </h3>
        <LanguageTabs
          activeLang={editLang}
          onChange={setEditLang}
          translations={form.translations}
          primaryFields={['tithi', 'nakshatra']}
        />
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
            <label>Tithi ({editLang.toUpperCase()})</label>
            <input
              className="input"
              value={getLangField(form.translations, editLang, 'tithi', form.tithi)}
              onChange={(e) =>
                setForm({
                  ...form,
                  tithi: editLang === 'en' ? e.target.value : form.tithi,
                  translations: setLangField(form.translations, editLang, 'tithi', e.target.value),
                })
              }
              placeholder="Shukla Ekadashi"
            />
          </div>
          <div className="field">
            <label>Nakshatra ({editLang.toUpperCase()})</label>
            <input
              className="input"
              value={getLangField(form.translations, editLang, 'nakshatra', form.nakshatra)}
              onChange={(e) =>
                setForm({
                  ...form,
                  nakshatra: editLang === 'en' ? e.target.value : form.nakshatra,
                  translations: setLangField(form.translations, editLang, 'nakshatra', e.target.value),
                })
              }
              placeholder="Ashwini"
            />
          </div>
          <div className="field">
            <label>Vara ({editLang.toUpperCase()})</label>
            <input
              className="input"
              value={getLangField(form.translations, editLang, 'vara', form.vara ?? '')}
              onChange={(e) =>
                setForm({
                  ...form,
                  vara: editLang === 'en' ? e.target.value : form.vara,
                  translations: setLangField(form.translations, editLang, 'vara', e.target.value),
                })
              }
              placeholder="Guruvara"
            />
          </div>
          <div className="field">
            <label>Yoga / Karana ({editLang.toUpperCase()})</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="input"
                value={getLangField(form.translations, editLang, 'yoga', form.yoga ?? '')}
                onChange={(e) =>
                  setForm({
                    ...form,
                    yoga: editLang === 'en' ? e.target.value : form.yoga,
                    translations: setLangField(form.translations, editLang, 'yoga', e.target.value),
                  })
                }
                placeholder="Yoga"
              />
              <input
                className="input"
                value={getLangField(form.translations, editLang, 'karana', form.karana ?? '')}
                onChange={(e) =>
                  setForm({
                    ...form,
                    karana: editLang === 'en' ? e.target.value : form.karana,
                    translations: setLangField(form.translations, editLang, 'karana', e.target.value),
                  })
                }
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
          <div className="field">
            <label>Brahma Muhurtam (View More)</label>
            <input
              className="input"
              value={form.brahma_muhurtam ?? ''}
              onChange={(e) => setForm({ ...form, brahma_muhurtam: e.target.value })}
              placeholder="04:44 – 05:32 AM"
            />
          </div>
          <div className="field">
            <label>Gulika Kalam (View More)</label>
            <input
              className="input"
              value={form.gulika_kalam ?? ''}
              onChange={(e) => setForm({ ...form, gulika_kalam: e.target.value })}
              placeholder="09:00 – 10:30 AM"
            />
          </div>
          <div className="field">
            <label>Yamaganda (View More)</label>
            <input
              className="input"
              value={form.yamaganda ?? ''}
              onChange={(e) => setForm({ ...form, yamaganda: e.target.value })}
              placeholder="07:30 – 09:00 AM"
            />
          </div>
          <div className="field">
            <label>Durmuhurtam (View More)</label>
            <input
              className="input"
              value={form.durmuhurtam ?? ''}
              onChange={(e) => setForm({ ...form, durmuhurtam: e.target.value })}
              placeholder="10:15 – 11:00 AM"
            />
          </div>
          <div className="field">
            <label>Festival / Ekadashi Tag ({editLang.toUpperCase()})</label>
            <input
              className="input"
              value={getLangField(form.translations, editLang, 'festival_note', form.festival_note ?? '')}
              onChange={(e) =>
                setForm({
                  ...form,
                  festival_note: editLang === 'en' ? e.target.value : form.festival_note,
                  translations: setLangField(
                    form.translations,
                    editLang,
                    'festival_note',
                    e.target.value
                  ),
                })
              }
              placeholder="e.g. Mokshada Ekadashi · Gita Jayanti"
            />
          </div>
          <div className="field">
            <label>Summary / Special Note ({editLang.toUpperCase()})</label>
            <input
              className="input"
              value={getLangField(
                form.translations,
                editLang,
                'telugu_summary',
                form.telugu_summary
              )}
              onChange={(e) =>
                setForm({
                  ...form,
                  telugu_summary: editLang === 'en' ? e.target.value : form.telugu_summary,
                  translations: setLangField(
                    form.translations,
                    editLang,
                    'telugu_summary',
                    e.target.value
                  ),
                })
              }
              placeholder="శుక్ల ఏకాదశి · విష్ణు సహస్రనామ పారాయణం శుభప్రదం"
            />
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
          <button className="btn btn-primary" type="submit" disabled={saving}>
            {saving ? 'Saving...' : 'Save Single Day'}
          </button>
          {form.id ? (
            <button className="btn btn-secondary" type="button" onClick={() => setForm(EMPTY_FORM)}>
              Cancel Edit
            </button>
          ) : null}
        </div>
      </form>

      {/* Stored Table */}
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
                      <span className={`badge ${r.source === 'manual' ? 'ok' : ''}`}>
                        {r.source || 'manual'}
                      </span>
                      <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 4 }}>
                        {listFilledLanguages(r.translations).map((l) => l.toUpperCase()).join(', ') || 'EN'}
                      </div>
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
