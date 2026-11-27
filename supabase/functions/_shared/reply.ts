import { adminClient } from './supabaseAdmin.ts';

export type Verdict = 'verified' | 'corrected' | 'unreadable';
export type Availability = 'in_stock' | 'same_salt' | 'out';

export const CORRECTABLE_FIELDS = [
  'medicine_name',
  'strength',
  'morning',
  'noon',
  'night',
  'duration_days',
  'total_qty',
] as const;
type CorrectableField = (typeof CORRECTABLE_FIELDS)[number];

export type Corrections = Partial<
  Record<CorrectableField, { from: string | number | null; to: string | number | null }>
>;

export interface ReplyLine {
  item_id: string;
  availability: Availability;
  price: number | null;
  substitute_name: string | null;
  corrections: Corrections | null;
}

export interface ReplyInput {
  requestId: string;
  verdict: Verdict;
  note: string | null;
  lines: unknown;
}

export class ReplyError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status = 400,
  ) {
    super(message);
  }
}

const AVAILABILITY = new Set<Availability>(['in_stock', 'same_salt', 'out']);
const NUMERIC_FIELDS = new Set<CorrectableField>([
  'morning',
  'noon',
  'night',
  'duration_days',
  'total_qty',
]);

function cleanValue(field: CorrectableField, value: unknown): string | number | null {
  if (value === null || value === undefined || value === '') return null;
  if (NUMERIC_FIELDS.has(field)) {
    const n = typeof value === 'number' ? value : Number(value);
    if (!Number.isFinite(n) || n < 0) throw new ReplyError('bad_lines', `Invalid value for ${field}`);
    return n;
  }
  return String(value).trim().slice(0, 120) || null;
}

function parseCorrections(raw: unknown): Corrections | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    throw new ReplyError('bad_lines', 'corrections must be an object');
  }
  const out: Corrections = {};
  for (const field of CORRECTABLE_FIELDS) {
    const entry = (raw as Record<string, unknown>)[field];
    if (entry === undefined) continue;
    if (typeof entry !== 'object' || entry === null) {
      throw new ReplyError('bad_lines', `corrections.${field} must be { from, to }`);
    }
    const { from, to } = entry as { from?: unknown; to?: unknown };
    const cleanFrom = cleanValue(field, from);
    const cleanTo = cleanValue(field, to);
    if (cleanFrom !== cleanTo) out[field] = { from: cleanFrom, to: cleanTo };
  }
  return Object.keys(out).length > 0 ? out : null;
}

function parseLines(raw: unknown, itemIds: Set<string>, verdict: Verdict): ReplyLine[] {
  if (verdict === 'unreadable' && (raw === undefined || raw === null)) return [];
  if (!Array.isArray(raw)) throw new ReplyError('bad_lines', 'lines must be a list');

  const seen = new Set<string>();
  const lines = raw.map((entry): ReplyLine => {
    if (typeof entry !== 'object' || entry === null) {
      throw new ReplyError('bad_lines', 'Each line must be an object');
    }
    const line = entry as Record<string, unknown>;
    const itemId = line.item_id;
    if (typeof itemId !== 'string' || !itemIds.has(itemId) || seen.has(itemId)) {
      throw new ReplyError('bad_lines', 'Each line must match one medicine on the prescription');
    }
    seen.add(itemId);

    const availability = line.availability as Availability;
    if (!AVAILABILITY.has(availability)) {
      throw new ReplyError('bad_lines', 'availability must be in_stock, same_salt or out');
    }

    let price: number | null = null;
    if (line.price !== null && line.price !== undefined && line.price !== '') {
      price = Number(line.price);
      if (!Number.isFinite(price) || price < 0 || price > 1_000_000) {
        throw new ReplyError('bad_lines', 'price must be a positive number');
      }
      price = Math.round(price * 100) / 100;
    }
    if (availability !== 'out' && price === null && verdict !== 'unreadable') {
      throw new ReplyError('bad_lines', 'Add a price for every available medicine');
    }

    const substitute =
      availability === 'same_salt' && typeof line.substitute_name === 'string'
        ? line.substitute_name.trim().slice(0, 120) || null
        : null;

    return {
      item_id: itemId,
      availability,
      price: availability === 'out' ? null : price,
      substitute_name: substitute,
      corrections: parseCorrections(line.corrections),
    };
  });

  if (verdict !== 'unreadable' && seen.size !== itemIds.size) {
    throw new ReplyError('bad_lines', 'Reply to every medicine on the prescription');
  }
  return lines;
}

// Verified beats corrected beats unreadable; a prescription never moves backwards.
async function updatePrescriptionStatus(prescriptionId: string) {
  const admin = adminClient();
  const { data: rx } = await admin
    .from('prescriptions')
    .select('status')
    .eq('id', prescriptionId)
    .maybeSingle();
  if (!rx || !['scanned', 'sent', 'verified', 'corrected', 'unreadable'].includes(rx.status)) return;

  const { data: replies } = await admin
    .from('quotes')
    .select('verdict, requests!inner(prescription_id)')
    .eq('requests.prescription_id', prescriptionId);
  const verdicts = new Set((replies ?? []).map((r: { verdict: Verdict }) => r.verdict));

  let next: string = rx.status;
  if (rx.status === 'verified' || verdicts.has('verified')) next = 'verified';
  else if (rx.status === 'corrected' || verdicts.has('corrected')) next = 'corrected';
  else if (verdicts.size > 0 && [...verdicts].every((v) => v === 'unreadable')) next = 'unreadable';

  if (next !== rx.status) {
    await admin.from('prescriptions').update({ status: next }).eq('id', prescriptionId);
  }
}

export async function createReply(input: ReplyInput) {
  const admin = adminClient();

  const { data: request } = await admin
    .from('requests')
    .select('id, prescription_id, status')
    .eq('id', input.requestId)
    .maybeSingle();
  if (!request) throw new ReplyError('not_found', 'Request not found', 404);
  if (request.status !== 'sent') {
    throw new ReplyError('already_replied', 'This request already has a reply', 409);
  }

  const { data: items, error: itemsError } = await admin
    .from('prescription_items')
    .select('id')
    .eq('prescription_id', request.prescription_id);
  if (itemsError) throw new ReplyError('server_error', 'Could not load the prescription', 500);

  const lines = parseLines(
    input.lines,
    new Set((items ?? []).map((i: { id: string }) => i.id)),
    input.verdict,
  );
  const verdict: Verdict =
    input.verdict !== 'unreadable' && lines.some((l) => l.corrections) ? 'corrected' : input.verdict;
  const total =
    verdict === 'unreadable'
      ? null
      : Math.round(
          lines
            .filter((l) => l.availability !== 'out')
            .reduce((sum, l) => sum + (l.price ?? 0), 0) * 100,
        ) / 100;

  const { data: quote, error: quoteError } = await admin
    .from('quotes')
    .insert({
      request_id: request.id,
      verdict,
      total_price: total,
      note: input.note?.trim() || null,
      lines,
    })
    .select('*')
    .single();
  if (quoteError) {
    if (quoteError.code === '23505') {
      throw new ReplyError('already_replied', 'This request already has a reply', 409);
    }
    console.error('reply insert failed', quoteError.message);
    throw new ReplyError('server_error', 'Could not save the reply', 500);
  }

  await admin.from('requests').update({ status: 'replied' }).eq('id', request.id);
  await updatePrescriptionStatus(request.prescription_id);
  return quote;
}
