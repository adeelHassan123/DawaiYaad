function read(value: string | undefined): string {
  return (value ?? '').trim();
}

export const site = {
  apkUrl: read(import.meta.env.VITE_APK_URL),
  apkMirrorUrl: read(import.meta.env.VITE_APK_MIRROR_URL),
  demoVideoUrl: read(import.meta.env.VITE_DEMO_VIDEO_URL),
  logins: [
    {
      role: 'Patient',
      description: 'Scan, compare replies, reserve and set alarms.',
      email: read(import.meta.env.VITE_DEMO_PATIENT_EMAIL),
      password: read(import.meta.env.VITE_DEMO_PATIENT_PASSWORD),
    },
    {
      role: 'Pharmacist',
      description: 'Verify prescriptions and hand over orders.',
      email: read(import.meta.env.VITE_DEMO_PHARMACY_EMAIL),
      password: read(import.meta.env.VITE_DEMO_PHARMACY_PASSWORD),
    },
    {
      role: 'Admin',
      description: 'Approve pharmacies on this website.',
      email: read(import.meta.env.VITE_DEMO_ADMIN_EMAIL),
      password: read(import.meta.env.VITE_DEMO_ADMIN_PASSWORD),
    },
  ].filter((login) => login.email && login.password),
  samples: [
    { src: '/samples/prescription-1.svg', label: 'Antibiotic course with meal timings' },
    { src: '/samples/prescription-2.svg', label: "Child's prescription with an SOS medicine" },
  ],
};

// YouTube and Vimeo links become embeds; anything else is treated as a direct video file.
export function videoEmbed(url: string): { kind: 'iframe' | 'video'; src: string } | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '');
    if (host === 'youtu.be') return { kind: 'iframe', src: `https://www.youtube-nocookie.com/embed${parsed.pathname}` };
    if (host.endsWith('youtube.com')) {
      const id = parsed.searchParams.get('v') ?? parsed.pathname.split('/').pop();
      return id ? { kind: 'iframe', src: `https://www.youtube-nocookie.com/embed/${id}` } : null;
    }
    if (host === 'vimeo.com') return { kind: 'iframe', src: `https://player.vimeo.com/video${parsed.pathname}` };
    if (host.endsWith('drive.google.com')) {
      return { kind: 'iframe', src: url.replace(/\/view.*$/, '/preview') };
    }
    return { kind: 'video', src: url };
  } catch {
    return null;
  }
}
