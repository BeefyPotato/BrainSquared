import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { DemoLogin } from '../components/DemoLogin';

test('demo login exposes labelled identity fields, role choices, and local-demo disclosure', () => {
  const html = renderToStaticMarkup(
    createElement(DemoLogin, {
      initialRole: 'employee',
      onSubmit: () => undefined,
    }),
  );

  assert.match(html, /<form/);
  assert.match(html, /name="name"/);
  assert.match(html, /name="email"/);
  assert.match(html, /type="radio"[^>]*value="employee"/);
  assert.match(html, /type="radio"[^>]*value="executive"/);
  assert.match(html, /Local demo/);
  assert.match(html, /No password or real account is created/);
});
