/**
 * How an audit entry reads on screen.
 *
 * The trail records `login.failed.password` and `settings.security.updated`,
 * which are good names for a database column and poor ones for a manager
 * scanning a page. Worse, the audit screen's own filter offered CREATE, UPDATE,
 * DELETE and LOGIN — four values that match no action this application has ever
 * written, so every one of them returned an empty list.
 *
 * So: one place that says what each action is called and which group it belongs
 * to, used by the badge and by the filter, so the two cannot disagree about
 * what exists.
 */
import { AUDIT_ACTIONS } from '@/lib/audit'

export const AUDIT_LABELS: Record<string, string> = {
  [AUDIT_ACTIONS.LOGIN_SUCCESS]: 'Signed in',
  [AUDIT_ACTIONS.LOGIN_FAILED_PASSWORD]: 'Wrong password',
  [AUDIT_ACTIONS.LOGIN_FAILED_USER_INACTIVE]: 'Deactivated account tried',
  [AUDIT_ACTIONS.LOGIN_FAILED_CLINIC_INACTIVE]: 'Deactivated clinic tried',
  [AUDIT_ACTIONS.LOGIN_BLOCKED_LOCKOUT]: 'Locked out',
  [AUDIT_ACTIONS.LOGIN_BLOCKED_IP]: 'Refused by address',
  [AUDIT_ACTIONS.PASSWORD_CHANGED]: 'Password changed',

  [AUDIT_ACTIONS.PATIENT_RECORD_VIEWED]: 'Patient record opened',
  [AUDIT_ACTIONS.CLINICAL_RECORD_VIEWED]: 'Clinical record opened',
  [AUDIT_ACTIONS.ACCESS_DENIED]: 'Refused — not permitted',

  [AUDIT_ACTIONS.DISCOUNT_APPROVED]: 'Discount approved',
  [AUDIT_ACTIONS.DISCOUNT_REJECTED]: 'Discount refused',
  [AUDIT_ACTIONS.DISCOUNT_SELF_APPROVED]: 'Own discount approved (sole approver)',
  [AUDIT_ACTIONS.REFUND_ISSUED]: 'Refund issued',
  [AUDIT_ACTIONS.TILL_OPENED]: 'Till opened',
  [AUDIT_ACTIONS.TILL_CLOSED]: 'Till closed',

  [AUDIT_ACTIONS.GUARANTOR_CHANGED]: 'Account payer changed',
  [AUDIT_ACTIONS.RECALL_CONTACTED]: 'Recall list worked',
  [AUDIT_ACTIONS.ATTENDANCE_MARKED]: 'Attendance marked',
  [AUDIT_ACTIONS.VISITOR_CONVERTED]: 'Walk-in registered',
  [AUDIT_ACTIONS.VISITOR_DISCARDED]: 'Walk-in discarded',
  [AUDIT_ACTIONS.VISITOR_CREATED]: 'Walk-in added',
  [AUDIT_ACTIONS.PUBLIC_BOOKING_CREATED]: 'Booked online',
  [AUDIT_ACTIONS.PATIENTS_MERGED]: 'Patient records merged',
  [AUDIT_ACTIONS.PASSWORD_RESET_REQUESTED]: 'Password reset requested',
  [AUDIT_ACTIONS.PASSWORD_RESET_COMPLETED]: 'Password reset completed',

  [AUDIT_ACTIONS.LAB_ORDER_STATUS_CHANGED]: 'Lab case moved',
  [AUDIT_ACTIONS.LAB_ORDER_CREATED]: 'Lab case raised',
  [AUDIT_ACTIONS.LAB_VENDOR_CREATED]: 'Lab added',
  [AUDIT_ACTIONS.LAB_VENDOR_UPDATED]: 'Lab changed',
  [AUDIT_ACTIONS.PURCHASE_ORDER_DRAFTED]: 'Purchase order drafted',
  [AUDIT_ACTIONS.GOODS_RECEIVED]: 'Goods received',
  [AUDIT_ACTIONS.PURCHASE_ORDER_PLACED]: 'Purchase order placed',
  [AUDIT_ACTIONS.PURCHASE_ORDER_CANCELLED]: 'Purchase order cancelled',

  [AUDIT_ACTIONS.PORTAL_ACCESS_GRANTED]: 'Portal access given',
  [AUDIT_ACTIONS.PORTAL_ACCESS_REVOKED]: 'Portal access withdrawn',
  [AUDIT_ACTIONS.PORTAL_PASSWORD_REISSUED]: 'Portal password reissued',
  [AUDIT_ACTIONS.PORTAL_LOGIN_SUCCESS]: 'Patient signed in',
  [AUDIT_ACTIONS.PORTAL_LOGIN_FAILED]: 'Patient sign-in failed',
  [AUDIT_ACTIONS.PORTAL_PASSWORD_CHANGED]: 'Patient changed their password',

  [AUDIT_ACTIONS.INVOICE_CREATED]: 'Invoice raised',
  [AUDIT_ACTIONS.INVOICE_UPDATED]: 'Invoice changed',
  [AUDIT_ACTIONS.INVOICE_CANCELLED]: 'Invoice cancelled',
  [AUDIT_ACTIONS.INVOICE_DELETED]: 'Invoice deleted',
  [AUDIT_ACTIONS.PAYMENT_RECORDED]: 'Payment taken',

  [AUDIT_ACTIONS.TREATMENT_SIGNED]: 'Treatment signed',
  [AUDIT_ACTIONS.CLINICAL_NOTE_SIGNED]: 'Clinical note signed',
  [AUDIT_ACTIONS.PRESCRIPTION_CREATED]: 'Prescription written',
  [AUDIT_ACTIONS.PRESCRIPTION_DELETED]: 'Prescription deleted',
  [AUDIT_ACTIONS.PRESCRIPTION_UPDATED]: 'Prescription changed',
  [AUDIT_ACTIONS.TREATMENT_DELETED]: 'Treatment deleted',
  [AUDIT_ACTIONS.TREATMENT_STATUS_OVERRIDDEN]: 'Signed treatment overridden',
  [AUDIT_ACTIONS.TREATMENT_DOCTOR_CHANGED]: 'Treatment dentist changed',
  [AUDIT_ACTIONS.FORM_SUBMITTED]: 'Form filled in',

  [AUDIT_ACTIONS.PATIENT_DEACTIVATED]: 'Patient deactivated',
  [AUDIT_ACTIONS.PATIENT_REACTIVATED]: 'Patient reactivated',
  [AUDIT_ACTIONS.APPOINTMENT_CANCELLED]: 'Appointment cancelled',
  [AUDIT_ACTIONS.APPOINTMENT_DELETED]: 'Appointment deleted',

  [AUDIT_ACTIONS.STAFF_CREATED]: 'Staff member added',
  [AUDIT_ACTIONS.STAFF_UPDATED]: 'Staff member changed',
  [AUDIT_ACTIONS.STAFF_DEACTIVATED]: 'Staff member deactivated',
  [AUDIT_ACTIONS.STAFF_REACTIVATED]: 'Staff member reactivated',
  [AUDIT_ACTIONS.STAFF_INVITED]: 'Staff member invited',
  [AUDIT_ACTIONS.STAFF_INVITE_CANCELLED]: 'Invitation cancelled',

  [AUDIT_ACTIONS.PROCEDURE_CREATED]: 'Procedure added',
  [AUDIT_ACTIONS.PROCEDURE_DEACTIVATED]: 'Procedure withdrawn',
  [AUDIT_ACTIONS.MEDICATION_CREATED]: 'Medication added',
  [AUDIT_ACTIONS.MEDICATION_UPDATED]: 'Medication changed',
  [AUDIT_ACTIONS.MEDICATION_DEACTIVATED]: 'Medication withdrawn',
  [AUDIT_ACTIONS.FORM_TEMPLATE_CREATED]: 'Form template added',
  [AUDIT_ACTIONS.FORM_TEMPLATE_UPDATED]: 'Form template changed',
  [AUDIT_ACTIONS.FORM_TEMPLATE_DELETED]: 'Form template deleted',
  [AUDIT_ACTIONS.INVENTORY_ITEM_CREATED]: 'Stock item added',
  [AUDIT_ACTIONS.INVENTORY_ITEM_UPDATED]: 'Stock item changed',
  [AUDIT_ACTIONS.INVENTORY_ITEM_DELETED]: 'Stock item deleted',
  [AUDIT_ACTIONS.SUPPLIER_CREATED]: 'Supplier added',
  [AUDIT_ACTIONS.SUPPLIER_UPDATED]: 'Supplier changed',
  [AUDIT_ACTIONS.SUPPLIER_DELETED]: 'Supplier deleted',
  [AUDIT_ACTIONS.STOCK_ADJUSTED]: 'Stock moved',

  [AUDIT_ACTIONS.SETTINGS_UPDATED]: 'Settings changed',
  [AUDIT_ACTIONS.CLINIC_UPDATED]: 'Clinic details changed',
  [AUDIT_ACTIONS.SECURITY_UPDATED]: 'Security settings changed',
  [AUDIT_ACTIONS.COMMUNICATIONS_UPDATED]: 'Messaging settings changed',
  [AUDIT_ACTIONS.PAYMENT_GATEWAY_UPDATED]: 'Payment settings changed',
}

/**
 * The filter's groups.
 *
 * Grouped by the question somebody is asking of the trail rather than by the
 * module the action came from: "who has been signing in", "who has been reading
 * records", "who changed the money". An entry may belong to one group only, so
 * the counts add up.
 */
export const AUDIT_GROUPS: { key: string; label: string; actions: string[] }[] = [
  {
    key: 'sign-in',
    label: 'Signing in',
    actions: [
      AUDIT_ACTIONS.LOGIN_SUCCESS,
      AUDIT_ACTIONS.LOGIN_FAILED_PASSWORD,
      AUDIT_ACTIONS.LOGIN_FAILED_USER_INACTIVE,
      AUDIT_ACTIONS.LOGIN_FAILED_CLINIC_INACTIVE,
      AUDIT_ACTIONS.LOGIN_BLOCKED_LOCKOUT,
      AUDIT_ACTIONS.LOGIN_BLOCKED_IP,
      AUDIT_ACTIONS.PASSWORD_CHANGED,
    ],
  },
  {
    key: 'record-access',
    label: 'Records read',
    actions: [AUDIT_ACTIONS.PATIENT_RECORD_VIEWED, AUDIT_ACTIONS.CLINICAL_RECORD_VIEWED],
  },
  {
    key: 'refused',
    label: 'Refusals',
    actions: [AUDIT_ACTIONS.ACCESS_DENIED],
  },
  {
    key: 'money',
    label: 'Money',
    actions: [
      AUDIT_ACTIONS.INVOICE_CREATED,
      AUDIT_ACTIONS.INVOICE_UPDATED,
      AUDIT_ACTIONS.INVOICE_CANCELLED,
      AUDIT_ACTIONS.INVOICE_DELETED,
      AUDIT_ACTIONS.PAYMENT_RECORDED,
      AUDIT_ACTIONS.DISCOUNT_APPROVED,
      AUDIT_ACTIONS.DISCOUNT_REJECTED,
      AUDIT_ACTIONS.DISCOUNT_SELF_APPROVED,
      AUDIT_ACTIONS.REFUND_ISSUED,
      AUDIT_ACTIONS.TILL_OPENED,
      AUDIT_ACTIONS.TILL_CLOSED,
    ],
  },
  {
    key: 'clinical',
    label: 'Clinical',
    actions: [
      AUDIT_ACTIONS.TREATMENT_SIGNED,
      AUDIT_ACTIONS.CLINICAL_NOTE_SIGNED,
      AUDIT_ACTIONS.PRESCRIPTION_CREATED,
      AUDIT_ACTIONS.PRESCRIPTION_DELETED,
      AUDIT_ACTIONS.PRESCRIPTION_UPDATED,
      AUDIT_ACTIONS.TREATMENT_DELETED,
      AUDIT_ACTIONS.TREATMENT_STATUS_OVERRIDDEN,
      AUDIT_ACTIONS.TREATMENT_DOCTOR_CHANGED,
      AUDIT_ACTIONS.FORM_SUBMITTED,
    ],
  },
  {
    key: 'patients',
    label: 'Patients',
    actions: [
      AUDIT_ACTIONS.VISITOR_CREATED,
      AUDIT_ACTIONS.VISITOR_CONVERTED,
      AUDIT_ACTIONS.VISITOR_DISCARDED,
      AUDIT_ACTIONS.PUBLIC_BOOKING_CREATED,
      AUDIT_ACTIONS.GUARANTOR_CHANGED,
      AUDIT_ACTIONS.RECALL_CONTACTED,
      AUDIT_ACTIONS.PATIENT_DEACTIVATED,
      AUDIT_ACTIONS.PATIENT_REACTIVATED,
      AUDIT_ACTIONS.APPOINTMENT_CANCELLED,
      AUDIT_ACTIONS.APPOINTMENT_DELETED,
    ],
  },
  {
    key: 'staff',
    label: 'Staff',
    actions: [
      AUDIT_ACTIONS.ATTENDANCE_MARKED,
      AUDIT_ACTIONS.STAFF_CREATED,
      AUDIT_ACTIONS.STAFF_UPDATED,
      AUDIT_ACTIONS.STAFF_DEACTIVATED,
      AUDIT_ACTIONS.STAFF_REACTIVATED,
      AUDIT_ACTIONS.STAFF_INVITED,
      AUDIT_ACTIONS.STAFF_INVITE_CANCELLED,
    ],
  },
  {
    key: 'portal',
    label: 'Patient portal',
    actions: [
      AUDIT_ACTIONS.PORTAL_ACCESS_GRANTED,
      AUDIT_ACTIONS.PORTAL_ACCESS_REVOKED,
      AUDIT_ACTIONS.PORTAL_PASSWORD_REISSUED,
      AUDIT_ACTIONS.PORTAL_LOGIN_SUCCESS,
      AUDIT_ACTIONS.PORTAL_LOGIN_FAILED,
      AUDIT_ACTIONS.PORTAL_PASSWORD_CHANGED,
    ],
  },
  {
    key: 'stock',
    label: 'Stock and lab',
    actions: [
      AUDIT_ACTIONS.LAB_ORDER_CREATED,
      AUDIT_ACTIONS.LAB_ORDER_STATUS_CHANGED,
      AUDIT_ACTIONS.LAB_VENDOR_CREATED,
      AUDIT_ACTIONS.LAB_VENDOR_UPDATED,
      AUDIT_ACTIONS.GOODS_RECEIVED,
      AUDIT_ACTIONS.PURCHASE_ORDER_DRAFTED,
      AUDIT_ACTIONS.PURCHASE_ORDER_PLACED,
      AUDIT_ACTIONS.PURCHASE_ORDER_CANCELLED,
      AUDIT_ACTIONS.INVENTORY_ITEM_CREATED,
      AUDIT_ACTIONS.INVENTORY_ITEM_UPDATED,
      AUDIT_ACTIONS.INVENTORY_ITEM_DELETED,
      AUDIT_ACTIONS.SUPPLIER_CREATED,
      AUDIT_ACTIONS.SUPPLIER_UPDATED,
      AUDIT_ACTIONS.SUPPLIER_DELETED,
      AUDIT_ACTIONS.STOCK_ADJUSTED,
    ],
  },
  {
    key: 'configuration',
    label: 'Configuration',
    actions: [
      AUDIT_ACTIONS.SETTINGS_UPDATED,
      AUDIT_ACTIONS.PROCEDURE_CREATED,
      AUDIT_ACTIONS.PROCEDURE_DEACTIVATED,
      AUDIT_ACTIONS.MEDICATION_CREATED,
      AUDIT_ACTIONS.MEDICATION_UPDATED,
      AUDIT_ACTIONS.MEDICATION_DEACTIVATED,
      AUDIT_ACTIONS.FORM_TEMPLATE_CREATED,
      AUDIT_ACTIONS.FORM_TEMPLATE_UPDATED,
      AUDIT_ACTIONS.FORM_TEMPLATE_DELETED,
      AUDIT_ACTIONS.CLINIC_UPDATED,
      AUDIT_ACTIONS.SECURITY_UPDATED,
      AUDIT_ACTIONS.COMMUNICATIONS_UPDATED,
      AUDIT_ACTIONS.PAYMENT_GATEWAY_UPDATED,
    ],
  },
]

/**
 * What to call each kind of record the trail names.
 *
 * The entity filter is built from the types the clinic's log actually holds
 * (the route returns them), so a new kind of entry appears there without
 * anyone remembering to add it; this only gives it a readable name. A type
 * missing here is shown as written.
 */
export const AUDIT_ENTITY_LABELS: Record<string, string> = {
  Appointment: 'Appointment',
  Attendance: 'Attendance',
  CashierSession: 'Till session',
  ClinicalNote: 'Clinical note',
  FormSubmission: 'Form',
  FormTemplate: 'Form template',
  Hospital: 'Clinic',
  InventoryItem: 'Stock item',
  Invoice: 'Invoice',
  LabOrder: 'Lab case',
  Medication: 'Medication',
  Patient: 'Patient',
  PatientPortalAccount: 'Portal account',
  Payment: 'Payment',
  Permission: 'Permission',
  Prescription: 'Prescription',
  Procedure: 'Procedure',
  PurchaseOrder: 'Purchase order',
  Recare: 'Recall',
  Setting: 'Settings',
  Staff: 'Staff member',
  Subscription: 'Subscription',
  Treatment: 'Treatment',
  User: 'User account',
  Vendor: 'Supplier or lab',
  Visitor: 'Walk-in',
  // Data imports record the kind of row imported.
  patients: 'Import: patients',
  appointments: 'Import: appointments',
  treatments: 'Import: treatments',
  invoices: 'Import: invoices',
  payments: 'Import: payments',
  inventory: 'Import: inventory',
  staff: 'Import: staff',
}

export function auditEntityLabel(entityType: string): string {
  return AUDIT_ENTITY_LABELS[entityType] ?? entityType
}

/**
 * What to call this action.
 *
 * An unknown action — one written by a version newer than this table, or by
 * something that bypassed `AUDIT_ACTIONS` — falls back to the raw string rather
 * than to "Unknown". The raw string is at least searchable; "Unknown" loses the
 * only information the entry had.
 */
export function auditLabel(action: string): string {
  return AUDIT_LABELS[action] ?? action
}

/** Which group an action belongs to, or null. */
export function auditGroupOf(action: string): string | null {
  return AUDIT_GROUPS.find((group) => group.actions.includes(action))?.key ?? null
}

/**
 * Badge colours, by how the entry should feel on a page being scanned.
 *
 * Refusals and lockouts are amber, not red: they are the system working. Red is
 * for money leaving and records being destroyed.
 */
export function auditTone(action: string): string {
  if (
    action === AUDIT_ACTIONS.REFUND_ISSUED ||
    action === AUDIT_ACTIONS.LOGIN_FAILED_USER_INACTIVE ||
    action === AUDIT_ACTIONS.LOGIN_FAILED_CLINIC_INACTIVE
  ) {
    return 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
  }

  if (
    action === AUDIT_ACTIONS.ACCESS_DENIED ||
    action === AUDIT_ACTIONS.LOGIN_FAILED_PASSWORD ||
    action === AUDIT_ACTIONS.LOGIN_BLOCKED_LOCKOUT ||
    action === AUDIT_ACTIONS.LOGIN_BLOCKED_IP
  ) {
    return 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400'
  }

  if (auditGroupOf(action) === 'record-access') {
    return 'bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-400'
  }

  if (auditGroupOf(action) === 'configuration') {
    return 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400'
  }

  return 'bg-muted text-muted-foreground'
}
