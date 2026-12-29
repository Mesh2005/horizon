'use client';
// The private papers of a land: deed, survey plan, owner's ID and others, with what is still missing.
import { useState } from 'react';
import { api, compressImage, upload, UPLOAD_LIMIT } from '@/lib/client/api';
import { fmtDate } from '@/lib/util';
import type { DocKind, LandDetail, LandDocument } from '@/lib/types';
import Icon from '@/components/staff/Icon';
import { useFeedback } from '@/components/staff/Feedback';
import { useApi, useStaff } from '@/components/staff/Staff';
import { Empty, Skeleton } from '@/components/staff/bits';

const KINDS: [DocKind, string, string][] = [['deed', 'Deed', 'The title deed, as a PDF or a photo'], ['plan', 'Survey plan', 'The surveyor’s plan with the boundaries'], ['owner_id', 'Owner’s ID', 'Only the super admin can open it'], ['other', 'Other papers', 'Street line certificate, tax receipts, extracts']];

export default function DocsPanel({ land: l }: { land: LandDetail }) {
  const { data, error } = useApi<LandDocument[]>(`/api/lands/${l.id}/documents`);
  const { refresh } = useStaff();
  const { toast, confirm } = useFeedback();
  const [busy, setBusy] = useState<DocKind | null>(null);
  if (error) return <Empty card title="Could not load this page">{error}</Empty>;
  if (!data) return <Skeleton />;
  const deedPhotos = l.photos.filter((p) => p.kind === 'deed').length;
  const has = (k: DocKind) => data.some((d) => d.kind === k) || (k === 'deed' && deedPhotos > 0);
  const missing = KINDS.filter(([k]) => k !== 'other' && !has(k));
  const add = async (kind: DocKind, files: File[]) => {
    setBusy(kind);
    try {
      for (const f of files) {
        const small = await compressImage(f, 2600, 0.88);
        if (small.size > UPLOAD_LIMIT) throw new Error(`${f.name} is larger than 4 MB. Scan it in lower quality, or upload photos of the pages.`);
        const form = new FormData(); form.append('kind', kind); form.append('file', small);
        await upload(`/api/lands/${l.id}/documents`, form);
      }
      toast(files.length === 1 ? 'Document saved' : `${files.length} documents saved`);
    } catch (e) { toast((e as Error).message, 'err'); }
    setBusy(null); refresh();
  };
  const del = async (d: LandDocument) => { if (await confirm('Delete this document?', 'The file is removed permanently.', 'Delete', true)) { await api(`/api/documents/${d.id}`, { method: 'DELETE' }); toast('Document deleted'); refresh(); } };
  return (
    <div className="card card-pad">
      <p className={`doc-state${missing.length ? '' : ' all'}`}><Icon name={missing.length ? 'deed' : 'check'} size={18} />{missing.length ? <span>Still missing: <b>{missing.map(([, t]) => t.toLowerCase()).join(', ').replace("owner’s id", 'owner’s ID')}</b></span> : <b>All papers are here.</b>}</p>
      <div className="docs">{KINDS.map(([k, title, hint]) => (
        <section key={k}><header><span className={`tick${has(k) ? ' on' : ''}`}>{has(k) && <Icon name="check" size={13} sw={3} />}</span><div><h3>{title}</h3><small>{hint}</small></div>
          <label className="btn btn-line btn-sm">{busy === k ? <><span className="spin" />Saving</> : <><Icon name="upload" size={14} />Add</>}<input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" multiple hidden disabled={!!busy} onChange={(e) => { const f = [...(e.target.files || [])]; e.target.value = ''; if (f.length) add(k, f); }} /></label></header>
          <ul>{data.filter((d) => d.kind === k).map((d) => <li key={d.id}><Icon name={d.filename === 'pdf' ? 'deed' : 'image'} size={16} />
            {d.locked ? <span>On file, only for the super admin</span> : <a href={`/api/documents/${d.id}/file`} target="_blank" rel="noopener">{d.original_name || title}</a>}
            <small>{fmtDate(d.created_at)}{d.uploaded_by_name ? `, ${d.uploaded_by_name}` : ''}</small>{!d.locked && <button className="icon-btn" aria-label={`Delete ${d.original_name || title}`} onClick={() => del(d)}><Icon name="trash" size={15} /></button>}</li>)}
            {k === 'deed' && deedPhotos > 0 && <li><Icon name="image" size={16} /><span>{deedPhotos} deed photo{deedPhotos === 1 ? '' : 's'} in the Deeds tab</span></li>}</ul>
        </section>))}</div>
      <p className="small muted" style={{ marginBottom: 0 }}>These papers are private. They never appear on the website or in the field app.</p>
    </div>
  );
}
