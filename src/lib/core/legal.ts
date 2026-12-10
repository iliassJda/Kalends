import { site } from './site';

/**
 * Who runs Kalends: a Belgian sole proprietorship (eenmanszaak). Shown in
 * the legal notice, terms and privacy policy, and on Stripe invoices.
 */
export const seller = {
  name: 'Iliass Jdaoudi',
  tradingAs: site.name,
  address: 'Wolfsgracht 10, 9470 Denderleeuw, Belgium',
  enterpriseNumber: 'BE 1045.679.893',
  email: 'iliass.jdaoudi@gmail.com',
} as const;

/**
 * The business uses the Belgian small-business VAT exemption scheme, so no
 * VAT is charged and every invoice must say why.
 */
export const VAT_EXEMPTION_NOTICE =
  'Bijzondere vrijstellingsregeling kleine ondernemingen. No VAT is charged (small-business VAT exemption scheme).';

/** What someone agrees to when they start Plus straight away. */
export const WITHDRAWAL_WAIVER =
  'I ask for Plus to start straight away, and I understand that this means I lose my 14-day right of withdrawal.';

/** Printed on every Stripe invoice and receipt, which are sent by email. */
export function invoiceFooter(): string {
  return [
    `${seller.name}, trading as ${seller.tradingAs} · ${seller.address}`,
    `Enterprise number ${seller.enterpriseNumber} · ${seller.email}`,
    VAT_EXEMPTION_NOTICE,
    `You asked for ${site.name} Plus to start straight away and agreed that you lose the 14-day right of withdrawal. You can cancel any time; Plus then runs until the end of the period you paid for.`,
  ].join('\n');
}
