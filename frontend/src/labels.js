// Formatowanie i polskie etykiety wspólne dla wszystkich widoków.

export const fmtDate = (value) =>
  new Intl.DateTimeFormat('pl-PL', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
export const fmtDayChip = (value) =>
  new Intl.DateTimeFormat('pl-PL', { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(value))
export const fmtTime = (value) => new Intl.DateTimeFormat('pl-PL', { timeStyle: 'short' }).format(new Date(value))
export const fmtDay = (value) =>
  new Intl.DateTimeFormat('pl-PL', { dateStyle: 'medium' }).format(new Date(`${value}T00:00:00`))
export const fmtPct = (value) => `${new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 1 }).format(value)}%`
// polska odmiana po liczbie: plural(1, 'osoba', 'osoby', 'osób') → „1 osoba”, 3 → „3 osoby”, 5 → „5 osób”
export const pluralWord = (count, one, few, many) => {
  const tens = count % 100
  const units = count % 10
  return count === 1 ? one : units >= 2 && units <= 4 && (tens < 12 || tens > 14) ? few : many
}
export const plural = (count, one, few, many) => `${count} ${pluralWord(count, one, few, many)}`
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

// Dzień w czasie lokalnym jako YYYY-MM-DD – do grupowania grafiku i porównywania z datami karnetów.
export const dayIso = (value) => {
  const date = new Date(value)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}
export const todayIso = () => dayIso(new Date())
const tomorrowIso = () => {
  const date = new Date()
  date.setDate(date.getDate() + 1)
  return dayIso(date)
}

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1)
const fmtWeekday = (value, style) =>
  capitalize(
    new Intl.DateTimeFormat('pl-PL', {
      weekday: style,
      day: 'numeric',
      month: style === 'long' ? 'long' : 'short',
    }).format(new Date(value)),
  )

// „Dziś”, „Jutro”, a dalej dzień tygodnia z datą, np. „Środa, 9 grudnia”.
export const dayName = (value, style = 'long') => {
  const day = dayIso(value)
  if (day === todayIso()) return 'Dziś'
  if (day === tomorrowIso()) return 'Jutro'
  return fmtWeekday(value, style)
}
export const fmtLongDay = (value) => fmtWeekday(value, 'long')
export const fmtWhen = (value) => `${dayName(value, 'short')}, ${fmtTime(value)}`

// Daty przychodzą jako YYYY-MM-DD, więc można je porównywać jak zwykłe napisy.
export const membershipState = (membership) => {
  const today = todayIso()
  if (membership.endDate < today) return { label: 'Wygasł', className: 'status-neutral' }
  if (membership.paymentStatus !== 'PAID') return { label: 'Nieopłacony', className: 'status-red' }
  if (membership.startDate > today) return { label: 'Zaplanowany', className: 'status-amber' }
  return { label: 'Aktywny', className: 'status-green' }
}

// Daty karnetów (YYYY-MM-DD) liczone w UTC, żeby zmiana czasu nie przesunęła dnia.
export const addDays = (iso, days) => {
  const date = new Date(`${iso}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}
export const daysBetween = (fromIso, toIso) =>
  Math.round((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / 86400000)
export const daysLabel = (count) => `${count} ${count === 1 ? 'dzień' : 'dni'}`

export const activeMembership = (memberships) =>
  memberships.find((membership) => membership.active && membershipState(membership).label === 'Aktywny')

// Te same reguły co MembershipService.purchaseMembership: nowy karnet zaczyna się dziś albo dzień po końcu
// ostatniego opłaconego karnetu, a kończy po durationDays dniach (włącznie z pierwszym).
export const purchasePeriod = (memberships, durationDays) => {
  const today = todayIso()
  const latestEnd = memberships
    .filter((membership) => membership.active && membership.paymentStatus === 'PAID')
    .map((membership) => membership.endDate)
    .sort()
    .at(-1)
  const start = latestEnd && latestEnd >= today ? addDays(latestEnd, 1) : today
  return { start, end: addDays(start, durationDays - 1) }
}
