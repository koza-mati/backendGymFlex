// Display helpers and labels shared by all pages.

export const fmtDate = (value) =>
  new Intl.DateTimeFormat('pl-PL', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
export const fmtDayChip = (value) =>
  new Intl.DateTimeFormat('pl-PL', { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(value))
export const fmtTime = (value) => new Intl.DateTimeFormat('pl-PL', { timeStyle: 'short' }).format(new Date(value))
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
  ['passes', 'Karnety'],
  ['users', 'Konta'],
  ['payments', 'Płatności'],
  ['logs', 'Dziennik'],
]
