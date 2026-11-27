import { callFunction } from '@/lib/functions';
import { supabase } from '@/lib/supabase';
import type { RequestStatus } from '@/types/models';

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

export interface SentRequest {
  id: string;
  status: RequestStatus;
  sent_at: string;
  expires_at: string;
  pharmacy: { id: string; name: string; address: string; is_demo: boolean } | null;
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

export async function sendToPharmacies(prescriptionId: string, pharmacyIds: string[]) {
  return callFunction<{ requests: { id: string }[] }>('send-request', {
    prescription_id: prescriptionId,
    pharmacy_ids: pharmacyIds,
  });
}

export async function listRequests(prescriptionId: string): Promise<SentRequest[]> {
  const { data, error } = await supabase
    .from('requests')
    .select('id, status, sent_at, expires_at, pharmacy:pharmacies(id, name, address, is_demo)')
    .eq('prescription_id', prescriptionId)
    .order('sent_at', { ascending: true });
  if (error) throw error;
  return data;
}

export function formatDistance(km: number | null): string | null {
  if (km === null) return null;
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`;
}
