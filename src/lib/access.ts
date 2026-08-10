export type DemoRole = 'employee' | 'executive';

export interface RoleCapabilities {
  canCapture: boolean;
  canEdit: boolean;
  canViewLibrarians: boolean;
  canDecidePending: boolean;
  canRunReview: boolean;
}

export const ROLE_STORAGE_KEY = 'brainsquared:demo-role:v1';

const ROLE_CAPABILITIES: Readonly<Record<DemoRole, Readonly<RoleCapabilities>>> = {
  employee: {
    canCapture: true,
    canEdit: false,
    canViewLibrarians: false,
    canDecidePending: false,
    canRunReview: false,
  },
  executive: {
    canCapture: true,
    canEdit: true,
    canViewLibrarians: true,
    canDecidePending: true,
    canRunReview: true,
  },
};

export function normalizeDemoRole(value: unknown): DemoRole {
  return value === 'executive' ? 'executive' : 'employee';
}

export function getRoleCapabilities(role: DemoRole): RoleCapabilities {
  return { ...ROLE_CAPABILITIES[role] };
}

export function canAccessView(role: DemoRole, view: string): boolean {
  return view !== 'librarians' || ROLE_CAPABILITIES[role].canViewLibrarians;
}
