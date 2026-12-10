import { describe, expect, it } from 'vitest';
import { findMatchingItem, receiptUpdate } from './matching';

const items = [
  { id: 'a', kind: 'subscription', name: 'Claude Pro' },
  { id: 'b', kind: 'subscription', name: 'Netflix' },
  { id: 'c', kind: 'subscription', name: 'Basic-Fit' },
  { id: 'd', kind: 'document', name: 'Passport' },
  { id: 'e', kind: 'contract', name: 'Spotify' },
];

describe('findMatchingItem', () => {
  it('matches the same name, ignoring case and punctuation', () => {
    expect(
      findMatchingItem(items, { kind: 'subscription', name: 'claude pro' }),
    ).toMatchObject({ id: 'a' });
    expect(
      findMatchingItem(items, { kind: 'subscription', name: 'Basic Fit' }),
    ).toMatchObject({ id: 'c' });
  });

  it('ignores accents', () => {
    expect(
      findMatchingItem([{ id: 'x', kind: 'subscription', name: 'Café Noir' }], {
        kind: 'subscription',
        name: 'cafe noir',
      }),
    ).toMatchObject({ id: 'x' });
  });

  it('matches when one name contains the other', () => {
    expect(
      findMatchingItem(items, {
        kind: 'subscription',
        name: 'Netflix Standard',
      }),
    ).toMatchObject({ id: 'b' });
  });

  it('ignores words like subscription and membership', () => {
    expect(
      findMatchingItem(items, {
        kind: 'subscription',
        name: 'Basic-Fit membership',
      }),
    ).toMatchObject({ id: 'c' });
  });

  it('needs the same kind', () => {
    expect(
      findMatchingItem(items, { kind: 'subscription', name: 'Spotify' }),
    ).toBeNull();
  });

  it('does not match different plans or short fragments', () => {
    expect(
      findMatchingItem(items, { kind: 'subscription', name: 'Claude Max' }),
    ).toBeNull();
    expect(
      findMatchingItem([{ id: 'x', kind: 'subscription', name: 'Pro' }], {
        kind: 'subscription',
        name: 'Claude Pro',
      }),
    ).toBeNull();
  });

  it('prefers the exact name and gives up on a tie', () => {
    const two = [
      { id: '1', kind: 'subscription', name: 'Disney Plus' },
      { id: '2', kind: 'subscription', name: 'Disney' },
    ];
    expect(
      findMatchingItem(two, { kind: 'subscription', name: 'Disney' }),
    ).toMatchObject({ id: '2' });
    const tie = [
      { id: '1', kind: 'subscription', name: 'Netflix' },
      { id: '2', kind: 'subscription', name: 'netflix' },
    ];
    expect(
      findMatchingItem(tie, { kind: 'subscription', name: 'Netflix' }),
    ).toBeNull();
  });

  it('returns null without a name', () => {
    expect(findMatchingItem(items, null)).toBeNull();
    expect(
      findMatchingItem(items, { kind: 'subscription', name: '' }),
    ).toBeNull();
  });
});

describe('receiptUpdate', () => {
  const item = { keyDate: '2026-12-17', amount: 18.15, currency: 'EUR' };

  it('moves the date forward and reports a price rise', () => {
    expect(
      receiptUpdate(item, {
        keyDate: '2027-01-17',
        amount: '21.78',
        currency: 'EUR',
      }),
    ).toEqual({
      keyDate: '2027-01-17',
      amount: 21.78,
      currency: 'EUR',
      olderReceipt: false,
      price: { from: 18.15, to: 21.78, currency: 'EUR' },
    });
  });

  it('never moves the date back for an old receipt', () => {
    const update = receiptUpdate(item, {
      keyDate: '2026-11-17',
      amount: '18.15',
      currency: 'EUR',
    });
    expect(update.keyDate).toBe('2026-12-17');
    expect(update.olderReceipt).toBe(true);
    expect(update.price).toBeNull();
  });

  it('reports no change for the same amount or another currency', () => {
    expect(
      receiptUpdate(item, {
        keyDate: '2027-01-17',
        amount: '18.150',
        currency: 'EUR',
      }).price,
    ).toBeNull();
    expect(
      receiptUpdate(item, {
        keyDate: '2027-01-17',
        amount: '20',
        currency: 'USD',
      }).price,
    ).toBeNull();
  });

  it('keeps what the item has when the receipt lacks it', () => {
    expect(receiptUpdate(item, {})).toEqual({
      ...item,
      olderReceipt: false,
      price: null,
    });
    expect(
      receiptUpdate(
        { ...item, amount: null },
        { amount: '9.99', currency: 'EUR' },
      ),
    ).toMatchObject({ amount: 9.99, price: null });
  });
});
