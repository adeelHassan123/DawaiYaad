export const shared = {
  surface: '#FFFFFF',
  text: '#15201B',
  textSecondary: '#4F5A54',
  textMuted: '#7A847E',
  border: '#E3E6E1',
  successBg: '#E2F1E9',
  successText: '#155A41',
  warningBg: '#FBF0E1',
  warningText: '#7A4510',
  dangerBg: '#FBEAE3',
  danger: '#9A3412',
  price: '#8A4B0C',
  overlay: 'rgba(21, 32, 27, 0.45)',
  white: '#FFFFFF',
} as const;

export type RoleKey = 'patient' | 'pharmacy';

export interface RolePalette {
  accent: string;
  accentPressed: string;
  accentSoft: string;
  background: string;
}

export const rolePalettes: Record<RoleKey, RolePalette> = {
  patient: {
    accent: '#1E6B50',
    accentPressed: '#175440',
    accentSoft: '#E2F1E9',
    background: '#F5F6F3',
  },
  pharmacy: {
    accent: '#1F5A85',
    accentPressed: '#18476A',
    accentSoft: '#E3EDF5',
    background: '#F4F6F8',
  },
};
