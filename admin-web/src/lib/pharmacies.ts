import { FunctionsHttpError } from '@supabase/supabase-js';

import type { Tables } from '../types/database';
import { supabase } from './supabase';

export type DocType = Tables<'pharmacy_documents'>['type'];
export type PharmacyStatus = Tables<'pharmacies'>['status'];
export type ReviewAction = 'approve' | 'request_info' | 'reject';

export type PharmacyRecord = Tables<'pharmacies'> & {
  pharmacy_documents: Tables<'pharmacy_documents'>[];
  owner: { full_name: string; phone: string | null } | null;
};

export const DOCUMENTS: readonly { type: DocType; label: string }[] = [
  { type: 'license', label: 'Drug sale license' },
  { type: 'registration', label: 'Registration certificate' },
  { type: 'cnic_front', label: 'CNIC front' },
  { type: 'cnic_back', label: 'CNIC back' },
];

export const STATUS_LABEL: Record<PharmacyStatus, string> = {
  pending: 'Pending',
  info_requested: 'Info requested',
  approved: 'Approved',
  rejected: 'Rejected',
};

function sortKey(p: PharmacyRecord): string {
  return p.submitted_at ?? p.created_at;
}

// Drafts (details saved, never submitted) stay out of the admin views.
export async function listPharmacies(): Promise<PharmacyRecord[]> {
  const { data, error } = await supabase
    .from('pharmacies')
    .select('*, pharmacy_documents(*), owner:profiles(full_name, phone)');
  if (error) throw error;
  return (data as PharmacyRecord[])
    .filter((p) => p.submitted_at !== null && !p.is_demo)
    .sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
}

export async function signedDocumentUrls(paths: string[]): Promise<Record<string, string>> {
  if (paths.length === 0) return {};
  const { data, error } = await supabase.storage.from('pharmacy-docs').createSignedUrls(paths, 600);
  if (error) throw error;
  const urls: Record<string, string> = {};
  for (const item of data) {
    if (item.path && item.signedUrl) urls[item.path] = item.signedUrl;
  }
  return urls;
}

export async function reviewPharmacy(pharmacyId: string, action: ReviewAction, note: string) {
  const { error } = await supabase.functions.invoke('admin-review', {
    body: { pharmacy_id: pharmacyId, action, note: note.trim() || undefined },
  });
  if (!error) return;
  if (error instanceof FunctionsHttpError) {
    const body = (await error.context.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? 'The review could not be saved.');
  }
  throw new Error(error.message);
}

// pharmacies.location comes back as hex EWKB; a point is byte order, type, optional SRID, x, y.
export function parsePoint(hex: unknown): { lat: number; lng: number } | null {
  if (typeof hex !== 'string' || hex.length < 42) return null;
  const bytes = new Uint8Array(hex.match(/.{2}/g)?.map((b) => parseInt(b, 16)) ?? []);
  const view = new DataView(bytes.buffer);
  const little = bytes[0] === 1;
  const type = view.getUint32(1, little);
  const offset = type & 0x20000000 ? 9 : 5;
  if (bytes.length < offset + 16) return null;
  return { lng: view.getFloat64(offset, little), lat: view.getFloat64(offset + 8, little) };
}

export function formatDate(value: string | null): string {
  if (!value) return 'Not submitted';
  return new Date(value).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}
