import { describe, expect, it } from 'vitest';
import { describeRise, priceRises } from './prices';

const monthly = {
  id: 'a',
  amount: 21.78,
  currency: 'EUR',
  recurrence_unit: 'month' as const,
  recurrence_interval: 1,
};
const since = new Date('2026-01-01T00:00:00Z');
const change = (
  old_amount: number,
  new_amount: number,
  changed_at: string,
  item_id = 'a',
  currency = 'EUR',
) => ({ item_id, old_amount, new_amount, currency, changed_at });

describe('priceRises', () => {
  it('finds a rise and what it adds per year', () => {
    const [rise] = priceRises(
      [change(18.15, 21.78, '2026-12-10T10:00:00Z')],
      [monthly],
      since,
    );
    expect(rise).toEqual({
      itemId: 'a',
      from: 18.15,
      to: 21.78,
      currency: 'EUR',
      changedAt: '2026-12-10T10:00:00Z',
      extraYearly: 43.56,
    });
  });

  it('compares the first price in the window with today’s', () => {
    const rises = priceRises(
      [
        change(15, 18.15, '2026-03-01T00:00:00Z'),
        change(18.15, 21.78, '2026-12-01T00:00:00Z'),
      ],
      [monthly],
      since,
    );
    expect(rises[0]).toMatchObject({ from: 15, to: 21.78 });
  });

  it('ignores drops, undone rises and changes before the window', () => {
    expect(
      priceRises([change(25, 21.78, '2026-06-01T00:00:00Z')], [monthly], since),
    ).toEqual([]);
    expect(
      priceRises(
        [
          change(21.78, 25, '2026-03-01T00:00:00Z'),
          change(25, 21.78, '2026-04-01T00:00:00Z'),
        ],
        [monthly],
        since,
      ),
    ).toEqual([]);
    expect(
      priceRises([change(10, 21.78, '2025-06-01T00:00:00Z')], [monthly], since),
    ).toEqual([]);
  });

  it('ignores history in another currency than the item has now', () => {
    expect(
      priceRises(
        [change(10, 12, '2026-06-01T00:00:00Z', 'a', 'USD')],
        [monthly],
        since,
      ),
    ).toEqual([]);
  });

  it('has no yearly figure for one-off items', () => {
    const [rise] = priceRises(
      [change(100, 120, '2026-06-01T00:00:00Z')],
      [
        {
          ...monthly,
          amount: 120,
          recurrence_unit: null,
          recurrence_interval: null,
        },
      ],
      since,
    );
    expect(rise.extraYearly).toBeNull();
  });
});

describe('describeRise', () => {
  const rise = {
    itemId: 'a',
    from: 18.15,
    to: 21.78,
    currency: 'EUR',
    changedAt: '',
    extraYearly: 43.56,
  };

  it('says the step and the yearly extra', () => {
    expect(describeRise(rise, monthly)).toBe(
      'Up €3.63 a month, €43.56 more a year',
    );
  });

  it('skips the yearly extra when it says the same', () => {
    expect(
      describeRise(
        { ...rise, from: 100, to: 120, extraYearly: 20 },
        { recurrence_unit: 'year', recurrence_interval: 1 },
      ),
    ).toBe('Up €20.00 a year');
    expect(
      describeRise(
        { ...rise, from: 100, to: 120, extraYearly: null },
        { recurrence_unit: null, recurrence_interval: null },
      ),
    ).toBe('Up €20.00');
  });

  it('handles other repeats', () => {
    expect(
      describeRise(
        { ...rise, from: 30, to: 36, extraYearly: 24 },
        { recurrence_unit: 'month', recurrence_interval: 3 },
      ),
    ).toBe('Up €6.00 every 3 months, €24.00 more a year');
  });
});
