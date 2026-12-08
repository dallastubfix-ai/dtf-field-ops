import { format, addDays, parseISO, isValid } from 'date-fns'

// Payment terms are stored on the invoice as 'due_on_completion' or 'net_30'.
// NULL means "no terms": every invoice made before this feature is NULL and
// must keep printing exactly as before, so anything that is not exactly one of
// the two values (null, undefined, bad data) becomes null and prints nothing.
// New invoices get DEFAULT_PAYMENT_TERMS from the app, never from the database.
export const PAYMENT_TERMS = ['due_on_completion', 'net_30']
export const DEFAULT_PAYMENT_TERMS = 'due_on_completion'
export const PAYMENT_TERMS_LABELS = { due_on_completion: 'Due on completion', net_30: 'Net 30' }
export const NET_DAYS = 30
export const PAYMENT_TERMS_PREFIX = 'PAYMENT TERMS:'

export function normalize(value) {
  return value === 'due_on_completion' || value === 'net_30' ? value : null
}

const INTEREST = 'accrues simple interest at 1.5% per month (18% per year), or the maximum rate allowed by Texas law if lower, until paid.'

// Service date is a calendar date ('yyyy-MM-dd'), not an instant. parseISO reads
// it as a LOCAL date and addDays moves whole calendar days, so no time zone or
// daylight-saving change can shift it (same approach as warrantyExpiry).
// Returns the 'yyyy-MM-dd' key, or null when missing or invalid.
export function serviceDateKey(serviceDate) {
  const text = String(serviceDate ?? '').slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return null
  const d = parseISO(text)
  return isValid(d) && format(d, 'yyyy-MM-dd') === text ? text : null
}

// Net 30 due date: service date + 30 calendar days, as 'yyyy-MM-dd' ('' when no valid date).
export function netDueDate(serviceDate) {
  const key = serviceDateKey(serviceDate)
  if (!key) return ''
  return format(addDays(parseISO(key), NET_DAYS), 'yyyy-MM-dd')
}

// 'yyyy-MM-dd' -> 'MM/DD/YYYY' ('' when invalid).
export function formatMDY(dateKey) {
  const key = serviceDateKey(dateKey)
  if (!key) return ''
  const [y, m, d] = key.split('-')
  return `${m}/${d}/${y}`
}

// The terms text after the "PAYMENT TERMS:" prefix, or null when there are no terms.
// quote: Print as Quote leaves out the Net 30 due date (the service date may still change).
// Without a valid service date the Net 30 due date is left out too.
export function paymentTermsBody(terms, { serviceDate = null, quote = false } = {}) {
  const t = normalize(terms)
  if (t === 'due_on_completion') {
    return `Payment is due upon completion of work. Any balance unpaid 30 days after the service date ${INTEREST}`
  }
  if (t === 'net_30') {
    const due = quote ? '' : formatMDY(netDueDate(serviceDate))
    const dueText = due ? ` (due by ${due})` : ''
    return `Net 30. Payment is due within 30 days of the service date${dueText}. Any balance unpaid after the due date ${INTEREST}`
  }
  return null
}

// Full terms text including the prefix, or null when there are no terms.
export function paymentTermsText(terms, options) {
  const body = paymentTermsBody(terms, options)
  return body ? `${PAYMENT_TERMS_PREFIX} ${body}` : null
}
