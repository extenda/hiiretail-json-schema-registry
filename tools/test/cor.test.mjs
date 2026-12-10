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

const schemaAt = (rel) =>
  JSON.parse(fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8'));

const compile = (schema) =>
  addFormats(new Ajv2020({ strict: true, allErrors: true })).compile(schema);

// The committed file declares its identifier as `id`, which strict Ajv rejects.
const { id, ...storeFulfillmentsBody } = schemaAt(
  'external-events/cor/cor.public.event.store-fulfillments-updates.v2.json',
);
const storeFulfillmentsUpdates = { $id: id, ...storeFulfillmentsBody };

describe('cor.public.event.store-fulfillments-updates.v2', () => {
  const validate = compile(storeFulfillmentsUpdates);

  const fulfillment = {
    fulfillmentId: 'ff-1',
    fulfillmentMethod: 'HOME_DELIVERY_FROM_STORE',
    status: { status: 'CREATED' },
    lineItems: [],
  };

  const message = (extra = {}) => ({
    fulfillments: [{ ...fulfillment, ...extra }],
  });

  test('a fulfillment with isTmsShipment true validates', () => {
    assert.equal(
      validate(message({ isTmsShipment: true })),
      true,
      JSON.stringify(validate.errors),
    );
  });

  test('a fulfillment with isTmsShipment false validates', () => {
    assert.equal(
      validate(message({ isTmsShipment: false })),
      true,
      JSON.stringify(validate.errors),
    );
  });

  // Messages published before HII-14849 carry no key.
  test('a fulfillment without isTmsShipment validates', () => {
    assert.equal(validate(message()), true, JSON.stringify(validate.errors));
  });

  // additionalProperties: false rejects any unknown key, so rejection alone
  // proves nothing: the error must be a type error on isTmsShipment itself.
  test('a string isTmsShipment is rejected as a type error on the property', () => {
    assert.equal(validate(message({ isTmsShipment: 'true' })), false);
    assert.ok(
      validate.errors.some(
        (e) =>
          e.keyword === 'type' &&
          e.instancePath.endsWith('/isTmsShipment') &&
          e.params.type === 'boolean',
      ),
      JSON.stringify(validate.errors),
    );
  });
});

const { id: customerOrderUpdatesId, ...customerOrderUpdatesBody } = schemaAt(
  'external-events/cor/cor.public.event.customer-order-updates.v2.json',
);
const customerOrderUpdates = {
  $id: customerOrderUpdatesId,
  ...customerOrderUpdatesBody,
};

describe('cor.public.event.customer-order-updates.v2', () => {
  const validate = compile(customerOrderUpdates);

  const message = (extra = {}) => ({
    customerOrder: {
      customerOrderId: 'co-1',
      status: { status: 'IN_PROGRESS', changedDateTime: '2026-11-13T08:00:00.000Z' },
      currencyId: 'SEK',
      items: [],
      fulfillments: [],
      ...extra,
    },
  });

  test('an order with createdDateTime validates', () => {
    assert.equal(
      validate(message({ createdDateTime: '2026-11-12T09:15:30.123Z' })),
      true,
      JSON.stringify(validate.errors),
    );
  });

  // Messages published before the producer emits the field carry no key.
  test('an order without createdDateTime validates', () => {
    assert.equal(validate(message()), true, JSON.stringify(validate.errors));
  });

  // additionalProperties: false rejects any unknown key, so rejection alone
  // proves nothing: the error must be a format error on createdDateTime itself.
  test('a createdDateTime that is not a date-time is rejected on the property', () => {
    assert.equal(validate(message({ createdDateTime: '12 Nov 2026' })), false);
    assert.ok(
      validate.errors.some(
        (e) =>
          e.keyword === 'format' &&
          e.instancePath.endsWith('/createdDateTime') &&
          e.params.format === 'date-time',
      ),
      JSON.stringify(validate.errors),
    );
  });
});
