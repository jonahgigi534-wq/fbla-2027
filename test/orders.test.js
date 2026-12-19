/**
 * Tests for the order status machine.
 *
 * The window in which an order can still be changed is the rule these protect.
 * Canceling is fine while the ticket is in the queue and not fine once the kitchen
 * has started, because by then the ingredients are gone whatever anyone decides.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CANCELED,
  ORDER_STATUSES,
  canCancel,
  canModify,
  customerOrders,
  describeOrderStatus,
  nextStatus,
} from '../src/js/domain/orders.js';

test('a customer sees the orders placed here and their own history, newest first', () => {
  const orders = [
    { orderNumber: 4 },
    { orderNumber: 3, isSeeded: true, isDemoCustomer: false },
    { orderNumber: 2, isSeeded: true, isDemoCustomer: true },
  ];
  assert.deepEqual(
    customerOrders(orders).map((order) => order.orderNumber),
    [4, 2]
  );
  assert.deepEqual(customerOrders([]), []);
});

test('statuses run in a fixed sequence', () => {
  assert.deepEqual(ORDER_STATUSES, ['Received', 'Baking', 'Ready', 'Complete']);
});

test('each stage knows the one after it', () => {
  assert.equal(nextStatus('Received'), 'Baking');
  assert.equal(nextStatus('Baking'), 'Ready');
  assert.equal(nextStatus('Ready'), 'Complete');
});

test('the last stage has nowhere further to go', () => {
  assert.equal(nextStatus('Complete'), null);
});

test('a canceled order has no next stage', () => {
  assert.equal(nextStatus(CANCELED), null);
});

test('an order can be canceled and changed only while it is Received', () => {
  assert.equal(canCancel({ status: 'Received' }), true);
  assert.equal(canModify({ status: 'Received' }), true);
  for (const status of ['Baking', 'Ready', 'Complete', CANCELED]) {
    assert.equal(canCancel({ status }), false, `${status} should not be cancelable`);
    assert.equal(canModify({ status }), false, `${status} should not be editable`);
  }
});

test('every status has a sentence a customer can read', () => {
  for (const status of [...ORDER_STATUSES, CANCELED]) {
    const text = describeOrderStatus({ status });
    assert.ok(text.length > 0);
    assert.notEqual(text, 'Status unknown.');
  }
});

test('an unknown status does not crash the screen', () => {
  assert.equal(describeOrderStatus({ status: 'Teleported' }), 'Status unknown.');
});
