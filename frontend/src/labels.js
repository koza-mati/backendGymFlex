// Formatowanie i polskie etykiety wspólne dla wszystkich widoków.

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

// Te same reguły co w PaymentService – przy zmianie trzeba poprawić oba miejsca.
export const PAYMENT_TRANSITIONS = {
  PENDING: ['PAID', 'FAILED'],
  FAILED: ['PAID'],
  PAID: ['REFUNDED'],
  REFUNDED: [],
}

export const STAFF_ROLE_OPTIONS = [
  ['TRAINER', 'Trener'],
  ['ADMIN', 'Administrator'],
]

const fromOptions = (options) => Object.fromEntries(options)
const lookup = (labels) => (value) => labels[value] ?? value

// Jeden komponent Status pokazuje zarówno statusy rezerwacji, jak i płatności.
const STATUS_LABELS = {
  CONFIRMED: 'Potwierdzona',
  CANCELLED: 'Anulowana',
  ATTENDED: 'Obecność',
  NO_SHOW: 'Nieobecność',
  PENDING: 'Oczekuje',
  ...fromOptions(PAYMENT_STATUS_OPTIONS),
}
export const statusLabel = lookup(STATUS_LABELS)

export const paymentMethodLabel = lookup(fromOptions(PAYMENT_METHOD_OPTIONS))

export const roleLabel = lookup({ CLIENT: 'Klient', ...fromOptions(STAFF_ROLE_OPTIONS) })

export const auditActionLabel = lookup({
  MEMBERSHIP_PURCHASED: 'Zakup karnetu',
  RESERVATION_CREATED: 'Zapis na zajęcia',
  RESERVATION_CANCELLED: 'Wypisanie z zajęć',
  ATTENDANCE_MARKED: 'Oznaczenie obecności',
  PAYMENT_STATUS_CHANGED: 'Zmiana statusu płatności',
  USER_DEACTIVATED: 'Dezaktywacja konta',
  CLASS_CANCELLED: 'Odwołanie zajęć',
})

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

// Daty przychodzą jako YYYY-MM-DD, więc można je porównywać jak zwykłe napisy.
export const membershipState = (membership) => {
  const today = todayIso()
  if (membership.endDate < today) return { label: 'Wygasł', className: 'status-neutral' }
  if (membership.paymentStatus !== 'PAID') return { label: 'Nieopłacony', className: 'status-red' }
  if (membership.startDate > today) return { label: 'Zaplanowany', className: 'status-amber' }
  return { label: 'Aktywny', className: 'status-green' }
}
