import { useEffectiveRole } from '@/stores/authStore';
import type { UserRole } from '@/types/models';

import { rolePalettes, shared, type RoleKey, type RolePalette } from './colors';

export function roleKeyFor(role: UserRole | null | undefined): RoleKey {
  return role === 'pharmacy' ? 'pharmacy' : 'patient';
}

export interface RoleTheme extends RolePalette {
  role: RoleKey;
  colors: typeof shared;
}

export function useRoleTheme(override?: RoleKey): RoleTheme {
  const role = useEffectiveRole();
  const key = override ?? roleKeyFor(role);
  return { role: key, colors: shared, ...rolePalettes[key] };
}
