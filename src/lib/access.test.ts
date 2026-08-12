import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ROLE_STORAGE_KEY,
  canAccessView,
  getRoleCapabilities,
  normalizeDemoRole,
} from './access';

test('unknown stored roles fall back to Employee', () => {
  assert.equal(normalizeDemoRole(undefined), 'employee');
  assert.equal(normalizeDemoRole(null), 'employee');
  assert.equal(normalizeDemoRole('admin'), 'employee');
  assert.equal(normalizeDemoRole('executive'), 'executive');
  assert.equal(ROLE_STORAGE_KEY, 'brainsquared:demo-role:v1');
});

test('Employee can contribute but cannot govern company memory', () => {
  assert.deepEqual(getRoleCapabilities('employee'), {
    canCapture: true,
    canEdit: false,
    canViewLibrarians: false,
    canDecidePending: false,
    canRunReview: false,
  });
  assert.equal(canAccessView('employee', 'librarians'), false);
  assert.equal(canAccessView('employee', 'library'), true);
});

test('C-Suite can use every governance capability', () => {
  assert.deepEqual(getRoleCapabilities('executive'), {
    canCapture: true,
    canEdit: true,
    canViewLibrarians: true,
    canDecidePending: true,
    canRunReview: true,
  });
  assert.equal(canAccessView('executive', 'librarians'), true);
});
