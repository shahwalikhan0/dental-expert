import type { PaymentMethod } from '@prisma/client'

/**
 * Money helpers with nothing that touches the database, so the screens can
 * use them as well as the routes.
 */

/** Every method money can be taken or refunded by. */
export const PAYMENT_METHODS = [
  'CASH',
  'CARD',
  'BANK_TRANSFER',
  'CHEQUE',
  'WALLET',
  'ONLINE',
] as const satisfies readonly PaymentMethod[]

/** Money is compared to the paisa; floating-point drift is not a difference. */
export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100
}
