import type { Enums, Tables } from './database';

export type UserRole = Enums<'user_role'>;
export type PharmacyStatus = Enums<'pharmacy_status'>;
export type DocType = Enums<'doc_type'>;
export type RxStatus = Enums<'rx_status'>;
export type RequestStatus = Enums<'request_status'>;
export type QuoteVerdict = Enums<'quote_verdict'>;
export type ReservationStatus = Enums<'reservation_status'>;
export type DoseStatus = Enums<'dose_status'>;
export type MealTiming = Enums<'meal_timing'>;

export type Profile = Tables<'profiles'>;
export type Pharmacy = Tables<'pharmacies'>;
export type PharmacyDocument = Tables<'pharmacy_documents'>;
export type Medicine = Tables<'medicines'>;
export type Prescription = Tables<'prescriptions'>;
export type PrescriptionItem = Tables<'prescription_items'>;
export type PharmacyRequest = Tables<'requests'>;
export type Quote = Tables<'quotes'>;
export type Reservation = Tables<'reservations'>;
export type Alarm = Tables<'alarms'>;
export type DoseLog = Tables<'dose_logs'>;

export type Availability = 'in_stock' | 'same_salt' | 'out';

export type CorrectableField =
  | 'medicine_name'
  | 'strength'
  | 'morning'
  | 'noon'
  | 'night'
  | 'duration_days'
  | 'total_qty';

export type Corrections = Partial<
  Record<CorrectableField, { from: string | number | null; to: string | number | null }>
>;

// Shape of each entry in quotes.lines (jsonb).
export interface QuoteLine {
  item_id: string;
  availability: Availability;
  price: number | null;
  substitute_name: string | null;
  corrections: Corrections | null;
}

export type DoseSlot = 'morning' | 'noon' | 'night';
