// Centralized role constants and permission helpers.
// Mirrors backend/app/core/roles.py — keep these in sync.

export const ROLES = {
  SUPER_ADMIN: 'super_admin',
  ORG_ADMIN: 'org_admin',
  USER: 'user',
  INDIVIDUAL_USER: 'individual_user',
} as const;

export type Role = typeof ROLES[keyof typeof ROLES];

export function isSuperAdmin(role?: string | null): boolean {
  return role === ROLES.SUPER_ADMIN;
}

export function isOrgAdmin(role?: string | null): boolean {
  return role === ROLES.ORG_ADMIN;
}

export function isEmployee(role?: string | null): boolean {
  return role === ROLES.USER;
}

export function isIndividualUser(role?: string | null): boolean {
  return role === ROLES.INDIVIDUAL_USER;
}

// Returns the path the user should land on right after login, based on their role.
export function getHomePathForRole(role?: string | null): string {
  if (isSuperAdmin(role)) return '/organizations';
  if (isOrgAdmin(role)) return '/dashboard';
  if (isEmployee(role)) return '/my-profile';
  return '/dashboard';
}
