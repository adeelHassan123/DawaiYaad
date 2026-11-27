import type { Coordinates } from '@/services/location';

// Demo pharmacies are shown a short walk from the user so the map stays on their area.
// Each pharmacy gets a fixed offset (picked from its id) so it lands in the same spot on every screen.
const OFFSETS: readonly { km: number; bearingDeg: number }[] = [
  { km: 0.6, bearingDeg: 35 },
  { km: 1.1, bearingDeg: 150 },
  { km: 1.4, bearingDeg: 255 },
  { km: 0.9, bearingDeg: 320 },
];

function hash(value: string): number {
  let h = 0;
  for (let i = 0; i < value.length; i += 1) h = (h * 31 + value.charCodeAt(i)) >>> 0;
  return h;
}

export function demoPosition(pharmacyId: string, user: Coordinates): Coordinates {
  const { km, bearingDeg } = OFFSETS[hash(pharmacyId) % OFFSETS.length];
  const bearing = (bearingDeg * Math.PI) / 180;
  const dLat = (km * Math.cos(bearing)) / 111.32;
  const dLng = (km * Math.sin(bearing)) / (111.32 * Math.cos((user.latitude * Math.PI) / 180));
  return { latitude: user.latitude + dLat, longitude: user.longitude + dLng };
}
