// Geography columns come back from PostgREST as hex EWKB. A point is:
// byte order (1) + type (4) + optional SRID (4) + x (8) + y (8).
export function parsePoint(hex: unknown): { latitude: number; longitude: number } | null {
  if (typeof hex !== 'string' || hex.length < 42 || hex.length % 2 !== 0) return null;
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i += 1) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  const view = new DataView(bytes.buffer);
  const little = bytes[0] === 1;
  const type = view.getUint32(1, little);
  const offset = type & 0x20000000 ? 9 : 5;
  if (bytes.length < offset + 16) return null;
  return {
    longitude: view.getFloat64(offset, little),
    latitude: view.getFloat64(offset + 8, little),
  };
}

export function directionsUrl(
  point: { latitude: number; longitude: number } | null,
  address: string,
): string {
  const destination = point ? `${point.latitude},${point.longitude}` : address;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
}
