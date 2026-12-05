import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateInvoiceTotal, calculateLineTotal, getOutstandingBalance } from '../src/lib/money.js';
test('calculates an invoice line in whole Rupiah', () => {
  assert.equal(calculateLineTotal(2, 12500), 25000);
  assert.equal(calculateLineTotal(1.5, 10000), 15000);
});
test('calculates invoice total from item lines', () => {
  assert.equal(calculateInvoiceTotal([{ quantity: 2, unitPrice: 12500 }, { quantity: 3, unitPrice: 5000 }]), 40000);
});
test('rejects invalid quantities and unsafe monetary values', () => {
  assert.throws(() => calculateLineTotal(0, 5000));
  assert.throws(() => calculateLineTotal(1, -1));
  assert.throws(() => calculateLineTotal(1e10, Number.MAX_SAFE_INTEGER));
  assert.throws(() => calculateInvoiceTotal([]));
});
test('calculates remaining receivable without going below zero', () => {
  assert.equal(getOutstandingBalance(100000, 25000), 75000);
  assert.equal(getOutstandingBalance(100000, 100000), 0);
});
