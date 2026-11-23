import { prisma } from '@/lib/prisma'
import { nextInSeries, trailingNumber } from '@/lib/numbering'
import { ALL_ROLES, can } from '@/lib/rbac'
import type { Prisma, PrismaClient } from '@prisma/client'

type Db = PrismaClient | Prisma.TransactionClient

/**
 * The discount and refund controls (FR-013, FR-014).
 *
 * Both are the same idea: money leaving or not arriving needs a named person
 * behind it and a reason on the record. Before this module the capabilities
 * (`billing:discount`, `billing:refund`) were enforced, but nothing was
 * written down — a discount had no reason and a refund had no authoriser.
 */

// The pure money helpers live in lib/money.ts so the screens can use them
// too; re-exported here so the routes keep one import for the cashier.
export { PAYMENT_METHODS, round2 } from '@/lib/money'

/**
 * Payment statuses that represent money actually received. A failed or pending
 * payment must not be counted as taken.
 */
export const SETTLED_PAYMENT_STATUSES = ['COMPLETED', 'PARTIALLY_REFUNDED', 'REFUNDED'] as const

// ────────────────────────────────────────────────────────────────────────────
// FR-013 — discount approval
// ────────────────────────────────────────────────────────────────────────────

/**
 * Discounts strictly greater than this (in PKR) need a reason and an approver.
 *
 * Stored in `Setting`, so changing it is a settings edit rather than a
 * migration.
 *
 * The default is a starting value, not a considered clinic policy — the number
 * to set is a question for whoever runs the practice. It is deliberately not
 * zero: a threshold of zero sends every goodwill rounding-down of a bill to a
 * manager, and the predictable result is that staff stop using the discount
 * field and adjust the price instead, which records less than before. FR-013
 * asks for a threshold precisely so routine discretion stays routine.
 */
export const DISCOUNT_THRESHOLD_KEY = 'billing.discountApprovalThreshold'
export const DEFAULT_DISCOUNT_THRESHOLD = 1000

export async function getDiscountApprovalThreshold(hospitalId: string): Promise<number> {
  const setting = await prisma.setting.findUnique({
    where: { hospitalId_key: { hospitalId, key: DISCOUNT_THRESHOLD_KEY } },
    select: { value: true },
  })
  const parsed = Number(setting?.value)
  // A missing, blank or malformed setting falls back to the default rather
  // than to "no threshold", which would disable the control silently.
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : DEFAULT_DISCOUNT_THRESHOLD
}

export function discountNeedsApproval(discountAmount: number, threshold: number): boolean {
  return discountAmount > threshold
}

/** Roles that carry `billing:discount`, read from the permission table. */
const DISCOUNT_APPROVER_ROLES = ALL_ROLES.filter((role) => can(role, 'billing:discount'))

/**
 * Is there anyone in the clinic, other than `userId`, who could approve a
 * discount? Active, signed-up accounts only — an invitation nobody accepted
 * cannot approve anything.
 *
 * A discount above the threshold always waits for a second person (finding
 * 10, 16 Oct). The exception is the practice with one approver: an owner who
 * is the only administrator and has no manager would otherwise raise a
 * discount nobody could ever approve. There, and only there, the approval
 * route lets them approve their own, as an explicit step with a note, and it
 * is recorded as a self-approval rather than an ordinary one.
 */
export async function otherDiscountApproverExists(
  db: Db,
  hospitalId: string,
  userId: string
): Promise<boolean> {
  const other = await db.user.findFirst({
    where: {
      hospitalId,
      id: { not: userId },
      isActive: true,
      password: { not: null },
      OR: [
        { role: { in: DISCOUNT_APPROVER_ROLES } },
        { clinicalRole: { in: DISCOUNT_APPROVER_ROLES } },
      ],
    },
    select: { id: true },
  })
  return !!other
}

/**
 * `REF-YYYYMM-0001`.
 *
 * Pass the transaction the refund is written in: the counter row is then
 * rolled back with it, and a refused refund does not leave a gap.
 */
export async function generateRefundNo(hospitalId: string, db: Db = prisma): Promise<string> {
  const now = new Date()
  const prefix = `REF-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}-`

  return nextInSeries(db, {
    hospitalId,
    prefix,
    width: 4,
    currentMax: async () => {
      const last = await db.refund.findFirst({
        where: { hospitalId, refundNo: { startsWith: prefix } },
        orderBy: { refundNo: 'desc' },
        select: { refundNo: true },
      })
      return trailingNumber(last?.refundNo, 4)
    },
  })
}
