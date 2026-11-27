import { getCaller } from '../_shared/auth.ts';
import { errorResponse, json, preflight, readJson, UUID } from '../_shared/cors.ts';
import { adminClient } from '../_shared/supabaseAdmin.ts';
import { scheduleDemoReplies } from './demoReply.ts';

const MAX_PHARMACIES = 5;

interface RequestRow {
  id: string;
  prescription_id: string;
  pharmacy_id: string;
  status: string;
  sent_at: string;
  expires_at: string;
}

interface PharmacyRow {
  id: string;
  name: string;
  status: string;
  accepting_requests: boolean;
  is_demo: boolean;
}

function parsePharmacyIds(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  const ids = [...new Set(value)];
  if (ids.length < 1 || ids.length > MAX_PHARMACIES) return null;
  return ids.every((id): id is string => typeof id === 'string' && UUID.test(id)) ? ids : null;
}

function canReceive(p: PharmacyRow): boolean {
  return p.is_demo || (p.status === 'approved' && p.accepting_requests);
}

function parseCoordinate(value: unknown, limit: number): number | null {
  return typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= limit ? value : null;
}

// Distance from the patient to each pharmacy, so pharmacies see "2.1 km" but never a location.
async function distancesFrom(lat: number | null, lng: number | null): Promise<Map<string, number>> {
  const distances = new Map<string, number>();
  if (lat === null || lng === null) return distances;
  const { data } = await adminClient().rpc('nearby_pharmacies', { lat, lng, radius_km: 25_000 });
  for (const row of (data ?? []) as { id: string; distance_km: number | null }[]) {
    if (row.distance_km !== null) distances.set(row.id, Math.round(row.distance_km * 100) / 100);
  }
  return distances;
}

Deno.serve(async (req) => {
  const early = preflight(req);
  if (early) return early;
  if (req.method !== 'POST') return errorResponse('Method not allowed', 405, 'bad_request');

  const caller = await getCaller(req);
  if (!caller) return errorResponse('Please sign in again', 401, 'unauthorized');

  const body = await readJson(req);
  const prescriptionId = body?.prescription_id;
  const pharmacyIds = parsePharmacyIds(body?.pharmacy_ids);
  if (typeof prescriptionId !== 'string' || !UUID.test(prescriptionId)) {
    return errorResponse('prescription_id must be a valid id', 400, 'bad_request');
  }
  if (!pharmacyIds) {
    return errorResponse(`Choose between 1 and ${MAX_PHARMACIES} pharmacies`, 400, 'bad_request');
  }

  const admin = adminClient();
  const { data: rx } = await admin
    .from('prescriptions')
    .select('id, patient_id, status')
    .eq('id', prescriptionId)
    .maybeSingle();
  if (!rx || rx.patient_id !== caller.user.id) {
    return errorResponse('Prescription not found', 404, 'not_found');
  }
  if (rx.status !== 'scanned' && rx.status !== 'sent') {
    return errorResponse('This prescription can no longer be sent', 409, 'not_sendable');
  }

  const { count } = await admin
    .from('prescription_items')
    .select('id', { count: 'exact', head: true })
    .eq('prescription_id', prescriptionId);
  if (!count) return errorResponse('Add at least one medicine first', 422, 'no_items');

  const { data: pharmacies, error: pharmacyError } = await admin
    .from('pharmacies')
    .select('id, name, status, accepting_requests, is_demo')
    .in('id', pharmacyIds);
  if (pharmacyError) {
    console.error('send-request pharmacy lookup failed', pharmacyError.message);
    return errorResponse('Could not send the prescription', 500, 'send_failed');
  }
  const found = new Map((pharmacies as PharmacyRow[]).map((p) => [p.id, p]));
  const unavailable = pharmacyIds.filter((id) => {
    const p = found.get(id);
    return !p || !canReceive(p);
  });
  if (unavailable.length > 0) {
    return errorResponse(
      'One or more pharmacies are not taking requests right now. Please choose again.',
      422,
      'pharmacy_unavailable',
    );
  }

  const distances = await distancesFrom(
    parseCoordinate(body?.lat, 90),
    parseCoordinate(body?.lng, 180),
  );

  const { data: created, error: insertError } = await admin
    .from('requests')
    .upsert(
      pharmacyIds.map((pharmacy_id) => ({
        prescription_id: prescriptionId,
        pharmacy_id,
        distance_km: distances.get(pharmacy_id) ?? null,
      })),
      { onConflict: 'prescription_id,pharmacy_id', ignoreDuplicates: true },
    )
    .select('id, prescription_id, pharmacy_id, status, sent_at, expires_at');
  if (insertError) {
    console.error('send-request insert failed', insertError.message);
    return errorResponse('Could not send the prescription', 500, 'send_failed');
  }

  const { error: statusError } = await admin
    .from('prescriptions')
    .update({ status: 'sent' })
    .eq('id', prescriptionId);
  if (statusError) console.error('send-request status update failed', statusError.message);

  const createdRows = (created ?? []) as RequestRow[];
  scheduleDemoReplies(createdRows.filter((r) => found.get(r.pharmacy_id)?.is_demo === true));

  return json({ requests: createdRows });
});
