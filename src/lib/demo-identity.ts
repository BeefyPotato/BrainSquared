import { normalizeDemoRole, type DemoRole } from './access';

export const DEMO_IDENTITY_STORAGE_KEY = 'brainsquared:demo-identity:v1';

export interface DemoIdentity {
  name: string;
  email: string;
  role: DemoRole;
}

export interface DemoIdentityInput {
  name: unknown;
  email: unknown;
  role: unknown;
}

export type DemoIdentityErrors = Partial<Record<'name' | 'email', string>>;

export type DemoIdentityValidation =
  | { ok: true; identity: DemoIdentity; errors: DemoIdentityErrors }
  | { ok: false; errors: DemoIdentityErrors };

const SIMPLE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateDemoIdentityInput(
  input: DemoIdentityInput,
): DemoIdentityValidation {
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  const errors: DemoIdentityErrors = {};

  if (!name) {
    errors.name = 'Enter your name.';
  }

  if (!SIMPLE_EMAIL.test(email)) {
    errors.email = 'Enter a valid work email.';
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    identity: {
      name,
      email,
      role: normalizeDemoRole(input.role),
    },
    errors,
  };
}

export function parseStoredDemoIdentity(raw: string | null): DemoIdentity | null {
  if (!raw) return null;

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;

    const record = parsed as Record<string, unknown>;
    const result = validateDemoIdentityInput({
      name: record.name,
      email: record.email,
      role: record.role,
    });

    return result.ok ? result.identity : null;
  } catch {
    return null;
  }
}
