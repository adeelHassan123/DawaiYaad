export interface Bilingual {
  en: string;
  ur: string;
}

export const alarmActions = {
  taken: { en: 'Already took it', ur: 'دوائی لے لی' },
  snooze: { en: 'Take in 5 minutes', ur: '5 منٹ میں لوں گا' },
  turnOff: { en: 'Turn off alarm', ur: 'الارم بند کریں' },
} satisfies Record<string, Bilingual>;

export type DayPart = 'morning' | 'afternoon' | 'evening' | 'night';

// One line per time of day, matching the bundled voice clips.
export const spokenLines: Record<DayPart, Bilingual> = {
  morning: {
    en: 'Good morning. It is time for your morning medicine.',
    ur: 'صبح بخیر۔ آپ کی صبح کی دوائی کا وقت ہو گیا ہے۔',
  },
  afternoon: {
    en: 'It is time for your afternoon medicine.',
    ur: 'دوپہر کی دوائی کا وقت ہو گیا ہے۔ براہِ کرم اپنی دوائی لے لیں۔',
  },
  evening: {
    en: 'It is time for your evening medicine.',
    ur: 'شام کی دوائی کا وقت ہو گیا ہے۔ براہِ کرم اپنی دوائی لے لیں۔',
  },
  night: {
    en: 'It is time for your night medicine before you sleep.',
    ur: 'رات کی دوائی کا وقت ہو گیا ہے۔ سونے سے پہلے اپنی دوائی لے لیں۔',
  },
};

export function dayPartFor(hour: number): DayPart {
  if (hour >= 4 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 20) return 'evening';
  return 'night';
}
