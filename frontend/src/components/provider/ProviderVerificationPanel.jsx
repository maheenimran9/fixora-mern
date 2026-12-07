import React, { useState } from 'react';
import { Upload, FileText, X, ShieldCheck, Clock, XCircle, CheckCircle2, AlertCircle } from 'lucide-react';
import { authService } from '../../services/authService';
import { Panel, Btn, Field, Input, Pill, cx, fmtDateTime } from '../../ui/primitives';
import { prepareUploads, formatBytes, TOTAL_MAX_BYTES } from '../../utils/compressUpload';
import '../../ui/ui.css';

export const ProviderVerificationPanel = ({
  user,
  onSubmitted,
  allowResubmit = true,
  title = 'Verification documents'
}) => {
  const [form, setForm] = useState({
    businessName: user?.businessName || '',
    documentReference: user?.documentReference || '',
    yearsExperience: user?.yearsExperience != null ? String(user.yearsExperience) : '',
    shortDescription: user?.shortDescription || user?.bio || '',
    note: ''
  });
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const stage =
    user?.verificationStage ||
    (user?.approvalStatus === 'Approved' ? 'VERIFIED' : user?.approvalStatus === 'Rejected' ? 'REJECTED' : 'PENDING');
  const isVerified = stage === 'VERIFIED' || user?.approvalStatus === 'Approved';
  const isRejected = stage === 'REJECTED' || user?.approvalStatus === 'Rejected';
  const stageLabel = isVerified ? 'Verified' : isRejected ? 'Rejected' : 'Pending';
  const totalSize = files.reduce((s, f) => s + f.size, 0);

  const handleFilePick = async (e) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = '';
    if (!picked.length) return;
    setProcessing(true);
    const res = await prepareUploads(picked, files);
    setProcessing(false);
    setFiles(res.files);
    setFeedback(res.error ? { type: 'error', text: res.error } : { type: '', text: '' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setFeedback({ type: '', text: '' });
    try {
      const fd = new FormData();
      if (form.businessName.trim()) fd.append('businessName', form.businessName.trim());
      if (form.documentReference.trim()) fd.append('documentReference', form.documentReference.trim());
      if (form.yearsExperience !== '') fd.append('yearsExperience', String(Math.max(0, Number(form.yearsExperience) || 0)));
      if (form.shortDescription.trim()) fd.append('shortDescription', form.shortDescription.trim());
      if (form.note.trim()) fd.append('note', form.note.trim());
      files.forEach((f) => fd.append('documents', f));
      const res = await authService.submitProviderVerification(fd);
      setFiles([]);
      setForm((p) => ({ ...p, note: '' }));
      setFeedback({ type: 'success', text: res.message || 'Submitted for admin review.' });
      if (onSubmitted) await onSubmitted(res.user);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.status === 413 ? 'Upload was too large for the server. Remove a file and try again.' : err.message || 'Could not submit documents.'
      });
    } finally {
      setBusy(false);
    }
  };

  const existingDocs = Array.isArray(user?.verificationDocuments) ? user.verificationDocuments : [];
  const history = Array.isArray(user?.verificationHistory) ? user.verificationHistory : [];
  const StageIcon = isVerified ? ShieldCheck : isRejected ? XCircle : Clock;

  return (
    <div className="ui-root space-y-5 !bg-transparent text-sm">
      <Panel
        title={title}
        subtitle="Admins check your ID and trade papers before the Verified badge shows to customers."
        action={<Pill status={stageLabel} />}
      >
        <div className="flex items-center gap-3 rounded-xl bg-canvas px-4 py-3">
          <span className={cx('grid h-10 w-10 place-items-center rounded-full', isVerified ? 'bg-brand-50 text-brand' : isRejected ? 'bg-rose-50 text-rose' : 'bg-sun-50 text-sun-600')}>
            <StageIcon size={20} />
          </span>
          <p className="text-[13px] text-muted">
            {isVerified
              ? 'You are verified. Customers see the badge on your profile.'
              : isRejected
                ? 'Your application was not approved. Update the details below and resubmit.'
                : 'Your documents are with the admin team. This page updates when they decide.'}
          </p>
        </div>

        <h3 className="mb-2 mt-5 font-display text-[13px] font-semibold">Uploaded files ({existingDocs.length})</h3>
        {existingDocs.length === 0 ? (
          <p className="text-[13px] text-muted">No files yet. Reference on record: {user?.documentReference || 'not set'}.</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {existingDocs.map((doc) => (
              <div key={doc.filename} className="flex items-center gap-3 rounded-xl border border-line-soft p-3">
                <FileText size={18} className="shrink-0 text-brand" />
                <div className="min-w-0">
                  <div className="truncate text-[13px] font-semibold">{doc.originalName || doc.filename}</div>
                  <div className="text-xs text-muted">{formatBytes(doc.size || 0)} · only admins can open this</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {history.length > 0 && (
          <>
            <h3 className="mb-2 mt-5 font-display text-[13px] font-semibold">Review history</h3>
            <ol className="space-y-2 border-l-2 border-line-soft pl-4">
              {history.map((item, idx) => (
                <li key={`${item.stage || item.status}-${idx}`} className="relative text-[13px]">
                  <span className="absolute -left-[22px] top-1.5 h-2.5 w-2.5 rounded-full bg-brand" />
                  <div className="font-semibold">
                    {item.stage || item.status}
                    <span className="font-normal text-muted"> by {item.actorName || item.changedBy || 'Sahulat'}</span>
                  </div>
                  {item.note && <div className="text-muted">{item.note}</div>}
                  <div className="text-xs text-faint">{item.timestamp ? fmtDateTime(item.timestamp) : ''}</div>
                </li>
              ))}
            </ol>
          </>
        )}
      </Panel>

      {allowResubmit && (
        <form onSubmit={handleSubmit}>
          <Panel
            title={isRejected ? 'Update and resubmit' : isVerified ? 'Add trade certificates' : 'Add more documents'}
            subtitle={isRejected ? 'Resubmitting sends your application back to the admin queue.' : 'Files are stored privately.'}
          >
            {feedback.text && (
              <div role="status" className={cx('mb-4 flex items-start gap-2 rounded-xl border p-3 text-[13px] font-medium', feedback.type === 'error' ? 'border-[#f0c4cf] bg-rose-50 text-[#8d2640]' : 'border-brand/25 bg-brand-50 text-brand-700')}>
                {feedback.type === 'error' ? <AlertCircle size={16} className="mt-0.5 shrink-0" /> : <CheckCircle2 size={16} className="mt-0.5 shrink-0" />}
                <span>{feedback.text}</span>
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Business name"><Input value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} /></Field>
              <Field label="CNIC or license number"><Input className="font-mono" value={form.documentReference} onChange={(e) => setForm({ ...form, documentReference: e.target.value })} /></Field>
              <Field label="Years of experience"><Input type="number" min={0} max={60} value={form.yearsExperience} onChange={(e) => setForm({ ...form, yearsExperience: e.target.value })} /></Field>
            </div>
            <div className="mt-3">
              <Field label="Note for the reviewer" hint="Optional, for example: new CNIC front and back attached.">
                <Input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
              </Field>
            </div>

            <label className="mt-4 flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-dashed border-faint/60 bg-canvas px-4 py-3 hover:border-brand">
              <span className="flex items-center gap-2.5 text-[13px] font-medium">
                <Upload size={17} className="text-brand" />
                <span>
                  {processing ? 'Preparing files...' : 'Attach PDF or photos'}
                  <span className="block text-xs font-normal text-muted">Up to 5 files, {formatBytes(TOTAL_MAX_BYTES)} in total. Photos are shrunk automatically.</span>
                </span>
              </span>
              <span className="text-[13px] font-semibold text-brand">Browse</span>
              <input type="file" multiple className="sr-only" accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp" onChange={handleFilePick} disabled={processing} />
            </label>

            {files.length > 0 && (
              <ul className="mt-3 space-y-1.5">
                {files.map((file, idx) => (
                  <li key={`${file.name}-${idx}`} className="flex items-center justify-between gap-2 rounded-lg bg-canvas px-3 py-1.5 text-[13px]">
                    <span className="truncate font-medium">{file.name} <span className="text-faint">({formatBytes(file.size)})</span></span>
                    <button type="button" aria-label={`Remove ${file.name}`} onClick={() => setFiles((p) => p.filter((_, i) => i !== idx))} className="text-faint hover:text-rose"><X size={15} /></button>
                  </li>
                ))}
                <li className="text-right text-xs text-muted">Total {formatBytes(totalSize)}</li>
              </ul>
            )}

            <div className="mt-4 flex justify-end">
              <Btn type="submit" variant="primary" loading={busy}>
                {busy ? 'Submitting' : isRejected ? 'Resubmit for review' : 'Upload and save'}
              </Btn>
            </div>
          </Panel>
        </form>
      )}
    </div>
  );
};
