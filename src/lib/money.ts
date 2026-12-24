/**
 * Exact integer-fils currency helpers (100 fils = 1 AED).
 * Eliminates floating-point drift in order totals, VAT, and discounts.
 */

export const UAE_VAT_BPS = 500; // 5.00% UAE VAT in basis points

export function aedToFils(aed: number): number {
  return Math.round(aed * 100);
}

export function formatAed(fils: number): string {
  const sign = fils < 0 ? '-' : '';
  const abs = Math.abs(Math.trunc(fils));
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, '0');
  return `${sign}AED ${whole.toLocaleString('en-US')}.${frac}`;
}

export function computeVatFils(subtotalFils: number, discountFils = 0): number {
  const taxable = Math.max(0, subtotalFils - discountFils);
  return Math.round((taxable * UAE_VAT_BPS) / 10_000);
}
