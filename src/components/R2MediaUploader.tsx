import { useState } from 'react';
import { supabase } from '../lib/supabase';

type Props = {
  label: string;
  value: string;
  onChange: (url: string) => void;
  accept: string;
  folder: 'images' | 'audio' | 'music' | 'videos' | 'wallpapers' | 'store' | 'banners';
  previewKind?: 'image' | 'audio' | 'video';
};

export function R2MediaUploader({
  label,
  value,
  onChange,
  accept,
  folder,
  previewKind,
}: Props) {
  const [target, setTarget] = useState<'supabase' | 'r2'>('supabase');
  const [uploading, setUploading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setStatusMsg(null);
    try {
      const safeName =
        file.name
          .toLowerCase()
          .replace(/[^a-z0-9._-]+/g, '-')
          .replace(/^-+|-+$/g, '') || 'file';
      const objectPath = `${folder}/${Date.now()}-${safeName}`;

      if (target === 'supabase') {
        const { error: uploadErr } = await supabase.storage
          .from('media')
          .upload(objectPath, file, {
            contentType: file.type || 'application/octet-stream',
            upsert: true,
          });

        if (uploadErr) {
          setStatusMsg({ type: 'error', text: uploadErr.message });
          return;
        }

        const { data: urlData } = supabase.storage.from('media').getPublicUrl(objectPath);
        onChange(urlData.publicUrl);
        setStatusMsg({
          type: 'ok',
          text: `Uploaded "${file.name}" to free Supabase Storage!`,
        });
        return;
      }

      const { data, error } = await supabase.functions.invoke('r2-presign', {
        body: {
          fileName: file.name,
          contentType: file.type || 'application/octet-stream',
          folder,
        },
      });

      if (error) {
        setStatusMsg({ type: 'error', text: error.message });
        return;
      }

      if (!data?.ok) {
        setStatusMsg({
          type: 'error',
          text:
            data?.error ||
            'Cloudflare R2 secrets are not set yet. Switch back to Supabase Free Storage or add R2 secrets first.',
        });
        return;
      }

      const uploadRes = await fetch(data.uploadUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': file.type || 'application/octet-stream',
        },
        body: file,
      });

      if (!uploadRes.ok) {
        setStatusMsg({
          type: 'error',
          text: `R2 upload failed (HTTP ${uploadRes.status}). Check your R2 bucket CORS policy.`,
        });
        return;
      }

      onChange(data.publicUrl);
      setStatusMsg({ type: 'ok', text: `Uploaded "${file.name}" to Cloudflare R2!` });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Upload failed',
      });
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div className="field">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <label>{label}</label>
        <select
          className="select"
          style={{ width: 'auto', padding: '4px 10px', fontSize: 12 }}
          value={target}
          onChange={(e) => setTarget(e.target.value as 'supabase' | 'r2')}>
          <option value="supabase">Supabase Free Storage (No Card)</option>
          <option value="r2">Cloudflare R2 (If Configured)</option>
        </select>
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <input
          className="input"
          style={{ flex: 1, minWidth: 220 }}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="https://... (auto-filled when you upload)"
        />
        <label className="btn btn-gold" style={{ cursor: uploading ? 'wait' : 'pointer' }}>
          {uploading ? 'Uploading...' : 'Upload File'}
          <input
            type="file"
            accept={accept}
            onChange={handleFileChange}
            disabled={uploading}
            style={{ display: 'none' }}
          />
        </label>
      </div>
      {statusMsg ? (
        <div
          style={{
            fontSize: 12,
            fontWeight: 600,
            color: statusMsg.type === 'ok' ? 'var(--success)' : 'var(--danger)',
          }}>
          {statusMsg.text}
        </div>
      ) : null}
      {value && previewKind === 'image' ? (
        <img
          src={value}
          alt="Preview"
          style={{
            marginTop: 6,
            width: 140,
            height: 88,
            objectFit: 'cover',
            borderRadius: 10,
            border: '1px solid var(--border)',
          }}
        />
      ) : null}
      {value && previewKind === 'audio' ? (
        <audio controls src={value} style={{ marginTop: 6, width: '100%', height: 36 }} />
      ) : null}
      {value && previewKind === 'video' ? (
        <video
          controls
          src={value}
          style={{ marginTop: 6, width: '100%', maxWidth: 320, borderRadius: 10 }}
        />
      ) : null}
    </div>
  );
}
