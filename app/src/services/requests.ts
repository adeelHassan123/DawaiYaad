import { callFunction } from '@/lib/functions';
import { supabase } from '@/lib/supabase';
import type {
  QuoteLine,
  QuoteVerdict,
  RequestStatus,
  ReservationStatus,
} from '@/types/models';

import type { Coordinates } from './location';

export interface NearbyPharmacy {
  id: string;
  name: string;
  pharmacist_name: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  rating: number | null;
  is_demo: boolean;
  distance_km: number | null;
}

export interface ReplyRow {
  id: string;
  status: RequestStatus;
  sent_at: string;
  expires_at: string;
  distance_km: number | null;
  pharmacy: {
    id: string;
    name: string;
    address: string;
    is_demo: boolean;
    location: unknown;
  } | null;
  quote: {
    id: string;
    verdict: QuoteVerdict;
    total_price: number | null;
    note: string | null;
    lines: QuoteLine[];
    created_at: string;
  } | null;
}

export const MAX_PHARMACIES = 5;

// Without the user's location the RPC still returns demo pharmacies; distances are meaningless then.
export async function fetchNearbyPharmacies(coords: Coordinates | null): Promise<NearbyPharmacy[]> {
  const { data, error } = await supabase.rpc('nearby_pharmacies', {
    lat: coords?.latitude ?? 0,
    lng: coords?.longitude ?? 0,
    radius_km: coords ? 15 : 0.001,
  });
  if (error) throw error;
  return data.map((p) => ({
    id: p.id,
    name: p.name,
    pharmacist_name: p.pharmacist_name,
    address: p.address,
    latitude: p.latitude ?? null,
    longitude: p.longitude ?? null,
    rating: p.rating ?? null,
    is_demo: p.is_demo,
    distance_km: coords && p.distance_km !== null ? p.distance_km : null,
  }));
}

export async function sendToPharmacies(
  prescriptionId: string,
  pharmacyIds: string[],
  coords: Coordinates | null,
) {
  return callFunction<{ requests: { id: string }[] }>('send-request', {
    prescription_id: prescriptionId,
    pharmacy_ids: pharmacyIds,
    ...(coords ? { lat: coords.latitude, lng: coords.longitude } : {}),
  });
}

function one<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

export async function listReplies(prescriptionId: string): Promise<ReplyRow[]> {
  const { data, error } = await supabase
    .from('requests')
    .select(
      'id, status, sent_at, expires_at, distance_km, pharmacy:pharmacies(id, name, address, is_demo, location), quote:quotes(id, verdict, total_price, note, lines, created_at)',
    )
    .eq('prescription_id', prescriptionId)
    .order('sent_at', { ascending: true });
  if (error) throw error;
  return data.map((row) => {
    const quote = one(row.quote);
    return {
      id: row.id,
      status: row.status,
      sent_at: row.sent_at,
      expires_at: row.expires_at,
      distance_km: row.distance_km,
      pharmacy: one(row.pharmacy),
      quote: quote ? { ...quote, lines: (quote.lines ?? []) as unknown as QuoteLine[] } : null,
    };
  });
}

export async function reserveQuote(input: {
  quoteId: string;
  patientId: string;
  pharmacyId: string;
  prescriptionId: string;
}) {
  const { error } = await supabase.from('reservations').insert({
    quote_id: input.quoteId,
    patient_id: input.patientId,
    pharmacy_id: input.pharmacyId,
    prescription_id: input.prescriptionId,
  });
  if (error) {
    if (error.code === '23505') {
      throw new Error('This prescription is already reserved at a pharmacy.');
    }
    throw error;
  }
}

export interface ReservationDetails {
  id: string;
  pickup_code: string;
  qr_token: string;
  held_until: string;
  status: ReservationStatus;
  collected_at: string | null;
  created_at: string;
  pharmacy: {
    id: string;
    name: string;
    address: string;
    is_demo: boolean;
    location: unknown;
  } | null;
  quote: { total_price: number | null; note: string | null; lines: QuoteLine[] } | null;
}

export async function fetchReservation(prescriptionId: string): Promise<ReservationDetails | null> {
  const { data, error } = await supabase
    .from('reservations')
    .select(
      'id, pickup_code, qr_token, held_until, status, collected_at, created_at, pharmacy:pharmacies(id, name, address, is_demo, location), quote:quotes(total_price, note, lines)',
    )
    .eq('prescription_id', prescriptionId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const quote = one(data.quote);
  return {
    ...data,
    pharmacy: one(data.pharmacy),
    quote: quote ? { ...quote, lines: (quote.lines ?? []) as unknown as QuoteLine[] } : null,
  };
}

export function formatDistance(km: number | null): string | null {
  if (km === null) return null;
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`;
}
