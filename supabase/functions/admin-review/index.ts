import { getCaller } from '../_shared/auth.ts';
import { errorResponse, json, preflight } from '../_shared/cors.ts';
import { adminClient } from '../_shared/supabaseAdmin.ts';

type Action = 'approve' | 'request_info' | 'reject';

const NEXT_STATUS: Record<Action, 'approved' | 'info_requested' | 'rejected'> = {
  approve: 'approved',
  request_info: 'info_requested',
  reject: 'rejected',
};

interface ReviewInput {
  pharmacy_id: string;
  action: Action;
  note: string | null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function parseInput(body: unknown): ReviewInput | string {
  if (typeof body !== 'object' || body === null) return 'Request body must be a JSON object';
  const { pharmacy_id, action, note } = body as Record<string, unknown>;

  if (typeof pharmacy_id !== 'string' || !UUID.test(pharmacy_id)) {
    return 'pharmacy_id must be a valid id';
  }
  if (action !== 'approve' && action !== 'request_info' && action !== 'reject') {
    return 'action must be approve, request_info or reject';
  }
  const trimmed = typeof note === 'string' ? note.trim() : '';
  if (action !== 'approve' && !trimmed) {
    return 'A note is required when asking for more information or rejecting';
  }
  return { pharmacy_id, action, note: trimmed || null };
}

Deno.serve(async (req) => {
  const early = preflight(req);
  if (early) return early;
  if (req.method !== 'POST') return errorResponse('Method not allowed', 405);

  const caller = await getCaller(req);
  if (!caller) return errorResponse('Please sign in again', 401);
  if (caller.role !== 'admin') return errorResponse('Only admins can review pharmacies', 403);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return errorResponse('Request body must be valid JSON', 400);
  }
  const input = parseInput(body);
  if (typeof input === 'string') return errorResponse(input, 400);

  const { data, error } = await adminClient()
    .from('pharmacies')
    .update({ status: NEXT_STATUS[input.action], admin_note: input.note })
    .eq('id', input.pharmacy_id)
    .select('*')
    .maybeSingle();

  if (error) {
    console.error('admin-review update failed', error);
    return errorResponse('Could not update the pharmacy', 500);
  }
  if (!data) return errorResponse('Pharmacy not found', 404);

  return json({ pharmacy: data });
});
