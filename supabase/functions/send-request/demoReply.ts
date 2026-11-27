import { createReply, ReplyError, type ReplyLine } from '../_shared/reply.ts';
import { adminClient } from '../_shared/supabaseAdmin.ts';

// Supabase's edge runtime keeps the worker alive for promises passed to waitUntil after the
// response has been sent.
declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void } | undefined;

const REPLY_DELAY_MS = 15_000;
const FALLBACK_UNIT_PRICE = 20;
const DEMO_NOTE = 'Verified. All medicines available.';
const COUNTABLE_FORMS = new Set(['tablet', 'capsule']);

interface DemoRequest {
  id: string;
  prescription_id: string;
}

interface ItemRow {
  id: string;
  medicine_name: string;
  strength: string | null;
  form: string | null;
  morning: number;
  noon: number;
  night: number;
  duration_days: number | null;
  total_qty: number | null;
  as_needed: boolean;
}

function quantity(item: ItemRow): number {
  if (item.total_qty && item.total_qty > 0) return item.total_qty;
  const perDay = Number(item.morning) + Number(item.noon) + Number(item.night);
  const countable = !item.form || COUNTABLE_FORMS.has(item.form);
  if (!item.as_needed && countable && item.duration_days && perDay > 0) {
    return Math.ceil(perDay * item.duration_days);
  }
  return 1;
}

function normalise(value: string | null): string {
  return (value ?? '').toLowerCase().replace(/\s+/g, '');
}

async function unitPrice(item: ItemRow): Promise<number> {
  const pattern = item.medicine_name.trim().replace(/[%_\\]/g, '\\$&');
  const { data } = await adminClient()
    .from('medicines')
    .select('strength, demo_price')
    .ilike('name', pattern);
  const rows = (data ?? []) as { strength: string; demo_price: number }[];
  if (rows.length === 0) return FALLBACK_UNIT_PRICE;
  const exact = rows.find((m) => item.strength && normalise(m.strength) === normalise(item.strength));
  return Number((exact ?? rows[0]).demo_price) || FALLBACK_UNIT_PRICE;
}

async function replyAsDemoPharmacy(request: DemoRequest) {
  const admin = adminClient();
  const { data: existing } = await admin
    .from('quotes')
    .select('id')
    .eq('request_id', request.id)
    .maybeSingle();
  if (existing) return;

  const { data: items } = await admin
    .from('prescription_items')
    .select('id, medicine_name, strength, form, morning, noon, night, duration_days, total_qty, as_needed')
    .eq('prescription_id', request.prescription_id);

  const lines: ReplyLine[] = await Promise.all(
    ((items ?? []) as ItemRow[]).map(async (item) => ({
      item_id: item.id,
      availability: 'in_stock' as const,
      price: Math.round((await unitPrice(item)) * quantity(item) * 100) / 100,
      substitute_name: null,
      corrections: null,
    })),
  );

  try {
    await createReply({ requestId: request.id, verdict: 'verified', note: DEMO_NOTE, lines });
  } catch (error) {
    if (error instanceof ReplyError && error.code === 'already_replied') return;
    throw error;
  }
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Returns false when the runtime can't keep work alive after the response.
export function scheduleDemoReplies(requests: DemoRequest[]): boolean {
  if (requests.length === 0) return true;

  const task = (async () => {
    await sleep(REPLY_DELAY_MS);
    for (const request of requests) {
      try {
        await replyAsDemoPharmacy(request);
      } catch (error) {
        console.error('demo reply failed', error instanceof Error ? error.message : 'unknown');
      }
    }
  })();

  if (typeof EdgeRuntime !== 'undefined' && EdgeRuntime?.waitUntil) {
    EdgeRuntime.waitUntil(task);
    return true;
  }
  console.warn('EdgeRuntime.waitUntil is not available; demo replies may be cut short');
  return false;
}
