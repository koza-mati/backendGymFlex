// Display helpers and labels shared by all pages.

export const fmtDate = (value) =>
  new Intl.DateTimeFormat('pl-PL', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
export const fmtDayChip = (value) =>
  new Intl.DateTimeFormat('pl-PL', { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(value))
export const fmtTime = (value) => new Intl.DateTimeFormat('pl-PL', { timeStyle: 'short' }).format(new Date(value))
export const fmtDay = (value) =>
  new Intl.DateTimeFormat('pl-PL', { dateStyle: 'medium' }).format(new Date(`${value}T00:00:00`))
export const money = (value) => new Intl.NumberFormat('pl-PL', { style: 'currency', currency: 'PLN' }).format(value)

export const PAYMENT_METHOD_OPTIONS = [
  ['CARD', 'Karta'],
  ['CASH', 'Gotówka'],
  ['TRANSFER', 'Przelew'],
]

export const PAYMENT_STATUS_OPTIONS = [
  ['PAID', 'Opłacona'],
  ['FAILED', 'Nieudana'],
  ['REFUNDED', 'Zwrócona'],
]

export const STAFF_ROLE_OPTIONS = [
  ['TRAINER', 'Trener'],
  ['ADMIN', 'Administrator'],
]

export const ADMIN_TABS = [
  ['overview', 'Przegląd'],
  ['classes', 'Grafik'],
  ['passes', 'Typy karnetów'],
  ['memberships', 'Karnety klientów'],
  ['users', 'Konta'],
  ['payments', 'Płatności'],
  ['logs', 'Dziennik'],
]

const todayIso = () => {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

// Membership validity as seen today: dates are ISO strings (YYYY-MM-DD), so they compare lexicographically.
export const membershipState = (membership) => {
  const today = todayIso()
  if (membership.endDate < today) return { label: 'Wygasł', className: 'status-neutral' }
  if (membership.paymentStatus !== 'PAID') return { label: 'Nieopłacony', className: 'status-red' }
  if (membership.startDate > today) return { label: 'Zaplanowany', className: 'status-amber' }
  return { label: 'Aktywny', className: 'status-green' }
}
