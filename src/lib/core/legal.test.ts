import { describe, expect, it } from 'vitest';
import { invoiceFooter, seller, VAT_EXEMPTION_NOTICE } from './legal';

describe('invoiceFooter', () => {
  const footer = invoiceFooter();

  it('names the seller, the enterprise number and why there is no VAT', () => {
    expect(footer).toContain(seller.name);
    expect(footer).toContain(seller.address);
    expect(footer).toContain(seller.enterpriseNumber);
    expect(footer).toContain(VAT_EXEMPTION_NOTICE);
  });

  it('confirms the waived right of withdrawal', () => {
    expect(footer).toMatch(/14-day right of withdrawal/);
  });

  it('fits Stripe’s invoice footer limit', () => {
    expect(footer.length).toBeLessThan(5000);
  });
});
