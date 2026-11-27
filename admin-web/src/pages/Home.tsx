import { QRCodeSVG } from 'qrcode.react';
import { useState } from 'react';
import { Link } from 'react-router-dom';

import { site, videoEmbed } from '../lib/siteConfig';

const HOW_IT_WORKS = [
  {
    title: 'Scan the prescription',
    text: 'Take a photo of a handwritten prescription. DawaiYaad reads every medicine, dose and duration.',
  },
  {
    title: 'A pharmacist checks it',
    text: 'Send it to up to five licensed pharmacies nearby. They compare the photo, correct mistakes and quote prices.',
  },
  {
    title: 'Reserve and collect',
    text: 'Pick the best reply, reserve for four hours and collect with a single-use QR code.',
  },
  {
    title: 'Never miss a dose',
    text: 'The schedule becomes full-screen alarms with an Urdu voice, timed around your meals.',
  },
];

const INSTALL_STEPS = [
  { title: 'Download the APK', text: 'Tap "Download for Android" on your phone, or scan the QR code.' },
  {
    title: 'Allow the install',
    text: 'When Android asks, allow installing apps from your browser ("unknown apps"). This is only for this download.',
  },
  { title: 'Open DawaiYaad', text: 'Open the downloaded file, tap Install, then open the app and sign in.' },
];

function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="copy-field">
      <span className="copy-label">{label}</span>
      <code>{value}</code>
      <button type="button" className="copy-btn" onClick={() => void copy()} aria-label={`Copy ${label.toLowerCase()}`}>
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}

export default function Home() {
  const video = videoEmbed(site.demoVideoUrl);

  return (
    <div className="landing">
      <header className="landing-nav">
        <div className="landing-brand">
          <img src="/favicon.svg" alt="" width={32} height={32} />
          <strong>DawaiYaad</strong>
        </div>
        <Link className="text-link small" to="/admin">
          Admin panel
        </Link>
      </header>

      <section className="hero">
        <div className="hero-text">
          <h1>DawaiYaad</h1>
          <p className="hero-lead">
            Turn a handwritten prescription into a pharmacist-verified medicine schedule with Urdu
            alarms.
          </p>
          {site.apkUrl ? (
            <div className="hero-actions">
              <a className="btn primary big" href={site.apkUrl}>
                Download for Android
              </a>
              {site.apkMirrorUrl ? (
                <a className="text-link small" href={site.apkMirrorUrl}>
                  Download not working? Try the mirror link
                </a>
              ) : null}
            </div>
          ) : (
            <p className="muted small">The Android download will be available here soon.</p>
          )}
        </div>
        {site.apkUrl ? (
          <div className="hero-qr" aria-label="QR code for the Android download">
            <QRCodeSVG value={site.apkUrl} size={176} fgColor="#15201B" bgColor="#FFFFFF" marginSize={2} />
            <span className="muted small">Scan with your phone camera</span>
          </div>
        ) : null}
      </section>

      {video ? (
        <section className="landing-section">
          <h2>See it in two minutes</h2>
          <div className="video">
            {video.kind === 'iframe' ? (
              <iframe
                src={video.src}
                title="DawaiYaad demo video"
                allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                allowFullScreen
              />
            ) : (
              <video src={video.src} controls preload="metadata" />
            )}
          </div>
        </section>
      ) : null}

      <section className="landing-section">
        <h2>How it works</h2>
        <ol className="steps four">
          {HOW_IT_WORKS.map((step, index) => (
            <li key={step.title} className="step">
              <span className="step-number">{index + 1}</span>
              <h3>{step.title}</h3>
              <p className="muted">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {site.apkUrl ? (
        <section className="landing-section">
          <h2>Install in 3 steps</h2>
          <ol className="steps three">
            {INSTALL_STEPS.map((step, index) => (
              <li key={step.title} className="step">
                <span className="step-number">{index + 1}</span>
                <h3>{step.title}</h3>
                <p className="muted">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <section className="landing-section">
        <h2>Try it</h2>
        <p className="muted">
          No prescription handy? Open the app, tap Scan and point the camera at one of these. You can
          scan them straight off your screen.
        </p>
        <div className="samples">
          {site.samples.map((sample) => (
            <a key={sample.src} className="sample" href={sample.src} target="_blank" rel="noreferrer">
              <img src={sample.src} alt={`Sample prescription: ${sample.label}`} loading="lazy" />
              <span className="small muted">{sample.label}</span>
            </a>
          ))}
        </div>
      </section>

      {site.logins.length > 0 ? (
        <section className="landing-section">
          <h2>Demo logins</h2>
          <p className="muted">
            The demo pharmacy replies automatically about 15 seconds after you send a prescription, so
            you can try the whole flow alone.
          </p>
          <div className="logins">
            {site.logins.map((login) => (
              <div key={login.role} className="card login">
                <h3>{login.role}</h3>
                <p className="muted small">{login.description}</p>
                <CopyField label="Email" value={login.email} />
                <CopyField label="Password" value={login.password} />
              </div>
            ))}
          </div>
          <Link className="btn secondary" to="/admin">
            Open admin panel
          </Link>
        </section>
      ) : null}

      <footer className="landing-footer">
        <span>DawaiYaad · Prescriptions you can trust, doses you won&apos;t miss.</span>
        <Link className="text-link small" to="/admin">
          Admin
        </Link>
      </footer>
    </div>
  );
}
