import assert from 'node:assert/strict';
import test from 'node:test';

import { parseStoredDemoIdentity, validateDemoIdentityInput } from './demo-identity';

test('valid identity input is trimmed and normalized', () => {
  assert.deepEqual(
    validateDemoIdentityInput({
      name: '  Kyna Quek  ',
      email: '  KYNA@Example.COM ',
      role: 'executive',
    }),
    {
      ok: true,
      identity: { name: 'Kyna Quek', email: 'kyna@example.com', role: 'executive' },
      errors: {},
    },
  );
});

test('invalid identity input returns field errors', () => {
  assert.deepEqual(
    validateDemoIdentityInput({ name: ' ', email: 'kyna@localhost', role: 'employee' }),
    {
      ok: false,
      errors: { name: 'Enter your name.', email: 'Enter a valid work email.' },
    },
  );
});

test('stored identity parsing rejects malformed data and normalizes role', () => {
  assert.equal(parseStoredDemoIdentity('{broken'), null);
  assert.equal(
    parseStoredDemoIdentity(
      JSON.stringify({ name: '', email: 'a@b.com', role: 'employee' }),
    ),
    null,
  );
  assert.deepEqual(
    parseStoredDemoIdentity(
      JSON.stringify({ name: 'Alex', email: 'ALEX@EXAMPLE.COM', role: 'admin' }),
    ),
    { name: 'Alex', email: 'alex@example.com', role: 'employee' },
  );
});
