import { useEffect, useState } from 'react';

import {
  DOCUMENTS,
  formatDate,
  parsePoint,
  reviewPharmacy,
  signedDocumentUrls,
  STATUS_LABEL,
  type PharmacyRecord,
  type ReviewAction,
} from '../../lib/pharmacies';

const CHECKS = [
  'License matches the pharmacy name',
  'Registration matches the address',
  'CNIC matches the pharmacist in charge',
  'NTN number is valid',
] as const;

const DONE_MESSAGE: Record<ReviewAction, string> = {
  approve: 'Pharmacy approved. It can now receive requests.',
  request_info: 'Sent back to the pharmacy with your note.',
  reject: 'Application rejected.',
};

interface Props {
  pharmacy: PharmacyRecord;
  onReviewed: () => Promise<void>;
}

export default function PharmacyDetail({ pharmacy, onReviewed }: Props) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [urlError, setUrlError] = useState<string | null>(null);
  const [checked, setChecked] = useState<boolean[]>(() => CHECKS.map(() => false));
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<ReviewAction | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const docPaths = pharmacy.pharmacy_documents.map((d) => d.file_path).sort().join('|');

  useEffect(() => {
    let active = true;
    signedDocumentUrls(docPaths ? docPaths.split('|') : [])
      .then((result) => {
        if (active) setUrls(result);
      })
      .catch((e: unknown) => {
        if (active) setUrlError(e instanceof Error ? e.message : 'Could not load documents.');
      });
    return () => {
      active = false;
    };
  }, [docPaths]);

  const allChecked = checked.every(Boolean);
  const point = parsePoint(pharmacy.location);

  const act = async (action: ReviewAction) => {
    setError(null);
    setMessage(null);
    if (action !== 'approve' && !note.trim()) {
      setError('Add a note so the pharmacy knows what to fix.');
      return;
    }
    setBusy(action);
    try {
      await reviewPharmacy(pharmacy.id, action, note);
      setMessage(DONE_MESSAGE[action]);
      setNote('');
      await onReviewed();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The review could not be saved.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="detail-body">
      <div className="detail-header">
        <div>
          <h2>{pharmacy.name}</h2>
          <p className="muted small">Submitted {formatDate(pharmacy.submitted_at)}</p>
        </div>
        <span className={`chip ${pharmacy.status}`}>{STATUS_LABEL[pharmacy.status]}</span>
      </div>

      <dl className="info-grid">
        <div>
          <dt>Pharmacist in charge</dt>
          <dd>{pharmacy.pharmacist_name}</dd>
        </div>
        <div>
          <dt>Account holder</dt>
          <dd>
            {pharmacy.owner?.full_name || 'Unknown'}
            {pharmacy.owner?.phone ? ` · ${pharmacy.owner.phone}` : ''}
          </dd>
        </div>
        <div>
          <dt>NTN</dt>
          <dd>{pharmacy.ntn || 'Not provided'}</dd>
        </div>
        <div>
          <dt>Location</dt>
          <dd>
            {point ? (
              <a
                className="text-link"
                href={`https://www.openstreetmap.org/?mlat=${point.lat}&mlon=${point.lng}#map=17/${point.lat}/${point.lng}`}
                target="_blank"
                rel="noreferrer"
              >
                View on map
              </a>
            ) : (
              'Not pinned'
            )}
          </dd>
        </div>
        <div className="wide">
          <dt>Address</dt>
          <dd>{pharmacy.address}</dd>
        </div>
        {pharmacy.admin_note ? (
          <div className="wide">
            <dt>Previous admin note</dt>
            <dd>{pharmacy.admin_note}</dd>
          </div>
        ) : null}
      </dl>

      <h3>Documents</h3>
      {urlError ? <p className="error">{urlError}</p> : null}
      <div className="doc-grid">
        {DOCUMENTS.map(({ type, label }) => {
          const doc = pharmacy.pharmacy_documents.find((d) => d.type === type);
          const url = doc ? urls[doc.file_path] : undefined;
          return (
            <figure key={type} className="doc">
              {url ? (
                <a href={url} target="_blank" rel="noreferrer" title={`Open ${label} full size`}>
                  <img src={url} alt={label} loading="lazy" />
                </a>
              ) : (
                <div className="doc-missing">{doc ? 'Loading…' : 'Not uploaded'}</div>
              )}
              <figcaption>{label}</figcaption>
            </figure>
          );
        })}
      </div>

      <h3>Checklist</h3>
      <div className="checklist">
        {CHECKS.map((label, index) => (
          <label key={label} className="check">
            <input
              type="checkbox"
              checked={checked[index]}
              onChange={(e) =>
                setChecked((current) => current.map((v, i) => (i === index ? e.target.checked : v)))
              }
            />
            <span>{label}</span>
          </label>
        ))}
      </div>

      <label className="field">
        <span>Note to the pharmacy</span>
        <textarea
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Required when asking for more information or rejecting"
        />
      </label>

      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="success" role="status">
          {message}
        </p>
      ) : null}

      <div className="actions">
        <button
          type="button"
          className="btn primary"
          disabled={!allChecked || busy !== null || pharmacy.status === 'approved'}
          title={allChecked ? undefined : 'Tick all four checks to approve'}
          onClick={() => void act('approve')}
        >
          {busy === 'approve' ? 'Approving…' : 'Approve'}
        </button>
        <button
          type="button"
          className="btn secondary"
          disabled={busy !== null}
          onClick={() => void act('request_info')}
        >
          {busy === 'request_info' ? 'Sending…' : 'Ask for more info'}
        </button>
        <button
          type="button"
          className="btn danger"
          disabled={busy !== null}
          onClick={() => void act('reject')}
        >
          {busy === 'reject' ? 'Rejecting…' : 'Reject'}
        </button>
      </div>
    </div>
  );
}
