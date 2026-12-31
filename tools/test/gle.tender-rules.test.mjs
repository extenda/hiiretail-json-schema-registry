import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, test } from 'node:test';

import addFormats from 'ajv-formats';
import Ajv2020 from 'ajv/dist/2020.js';

const REPO_ROOT = path.dirname(
  path.dirname(path.dirname(fileURLToPath(import.meta.url))),
);

const schema = JSON.parse(
  fs.readFileSync(
    path.join(REPO_ROOT, 'customer-config/general-ledger-export/gle.tender-rules.v1.json'),
    'utf8',
  ),
);

// The CCC API validates with Ajv 2020-12, strict mode off.
const validate = addFormats(
  new Ajv2020({ strict: false, allErrors: true }),
).compile(schema);

const rule = (id, type, extra = {}) => ({
  id,
  config: { type, accountId: '1910', ...extra },
});

describe('gle.tender-rules.v1 CASHBACK', () => {
  test('is accepted without a value', () => {
    assert.equal(validate([rule('cashback', 'CASHBACK')]), true);
  });

  test('is accepted with a value', () => {
    assert.equal(validate([rule('cashback', 'CASHBACK', { value: 'drawer' })]), true);
  });

  test('is accepted once per list', () => {
    assert.equal(
      validate([rule('first', 'CASHBACK'), rule('second', 'CASHBACK')]),
      false,
    );
  });
});
