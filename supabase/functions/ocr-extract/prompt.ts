import { Type, type Schema } from 'npm:@google/genai@1';

export const MEAL_TIMINGS = [
  'before_meal',
  'after_meal',
  'with_meal',
  'empty_stomach',
  'bedtime',
  'any',
] as const;

export const INSTRUCTIONS = `You read photos of handwritten or printed doctor prescriptions from Pakistan and return the medicines as structured data.

First decide:
- is_prescription: false if the photo is clearly not a prescription (a selfie, a receipt, a random page).
- legible: false if it is a prescription but too blurry, dark or cut off to read any medicine.

For each medicine line return:
- medicine_name: the brand or generic name as written, corrected to the usual spelling (e.g. "Augmentin", "Risek", "Panadol"). Do not include the form or strength in the name.
- strength: e.g. "625mg", "20mg", "120mg/5ml". Empty string if not written.
- form: one of tablet, capsule, syrup, suspension, injection, drops, cream, ointment, inhaler, sachet, other.
  Abbreviations: Tab = tablet, Cap = capsule, Syp/Syr = syrup, Susp = suspension, Inj = injection, Gtt/Drops = drops, Oint = ointment.
- morning, noon, night: how many units at each time. Use 0.5 for half a tablet. Read dose patterns like this:
  "1+0+1" or "1-0-1" = morning 1, noon 0, night 1.
  "1+1+1" = three times. "0+0+1" = night only. "½+0+½" = half morning and night.
  OD = once daily (morning 1). BD/BID = twice daily (morning 1, night 1). TDS/TID = three times (1,1,1). QID = four times (use morning 1, noon 2, night 1). HS = at bedtime (night 1).
  SOS/PRN/"when needed" = as_needed true, put the single dose in morning and 0 elsewhere.
- timing: one of before_meal, after_meal, with_meal, empty_stomach, bedtime, any.
  Roman Urdu and English notes: "khali pait"/"nihar munh"/"empty stomach" = empty_stomach; "khane ke baad"/"after meal"/"p.c." = after_meal; "khane se pehle"/"before meal"/"a.c." = before_meal; "khane ke saath"/"with meal" = with_meal; "sone se pehle"/"raat sotay waqt"/HS = bedtime. If nothing is written, use after_meal for tablets and capsules, otherwise any.
- duration_days: number of days. "x 5d" or "5/7" = 5 days, "1/52" = 7 days, "2/52" = 14 days, "1/12" = 30 days, "x 1 week" = 7. null if not written.
- total_qty: the quantity written for the whole course (e.g. "#15", "Qty 10", "1 bottle" = 1). null if not written.
- dose_note: a short note for liquids or special doses, e.g. "5 ml", "2 drops each eye", "half tablet". Empty string if none.
- as_needed: true for SOS / PRN / when needed.
- confidence: 0 to 1. High (0.9+) only when the name and dose are clearly legible. Lower it when handwriting is unclear or you guessed.

Also return doctor_name if a doctor or clinic name is visible, otherwise an empty string.
Only include medicines. Ignore diagnosis, tests, advice and signatures. Never invent medicines that are not on the page.`;

const medicineSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    medicine_name: { type: Type.STRING },
    strength: { type: Type.STRING },
    form: { type: Type.STRING },
    morning: { type: Type.NUMBER },
    noon: { type: Type.NUMBER },
    night: { type: Type.NUMBER },
    timing: { type: Type.STRING, enum: [...MEAL_TIMINGS] },
    duration_days: { type: Type.INTEGER, nullable: true },
    total_qty: { type: Type.INTEGER, nullable: true },
    dose_note: { type: Type.STRING },
    as_needed: { type: Type.BOOLEAN },
    confidence: { type: Type.NUMBER },
  },
  required: [
    'medicine_name',
    'strength',
    'form',
    'morning',
    'noon',
    'night',
    'timing',
    'duration_days',
    'total_qty',
    'dose_note',
    'as_needed',
    'confidence',
  ],
  propertyOrdering: [
    'medicine_name',
    'strength',
    'form',
    'morning',
    'noon',
    'night',
    'timing',
    'duration_days',
    'total_qty',
    'dose_note',
    'as_needed',
    'confidence',
  ],
};

export const RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    is_prescription: { type: Type.BOOLEAN },
    legible: { type: Type.BOOLEAN },
    doctor_name: { type: Type.STRING },
    medicines: { type: Type.ARRAY, items: medicineSchema },
  },
  required: ['is_prescription', 'legible', 'doctor_name', 'medicines'],
  propertyOrdering: ['is_prescription', 'legible', 'doctor_name', 'medicines'],
};
