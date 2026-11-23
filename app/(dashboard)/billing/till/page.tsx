import { redirect } from 'next/navigation'

/**
 * There is no till any more: payments and refunds are taken without opening
 * one. A bookmark or an old link to the Till screen goes to Billing rather
 * than to "not found".
 */
export default function TillPage() {
  redirect('/billing')
}
