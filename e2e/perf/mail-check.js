// WNF.10: po odwołaniu zajęć klienci z rezerwacją CONFIRMED dostają e-mail w ciągu 5 minut (WF.15).
// Potrzebny jest Mailpit: SMTP na localhost:1025 (domyślny serwer poczty aplikacji), API i podgląd
// na http://localhost:8025. Skrypt zakłada własnych klientów i zajęcia – tylko na osobnej bazie z danymi demo.

const { ADMIN, createClass, createClient, ok, stamp } = require('./api')

const MAILPIT = (process.env.MAILPIT_URL || 'http://localhost:8025').replace(/\/$/, '')
const PARTICIPANTS = 3
const LIMIT_MS = 5 * 60 * 1000

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function mailpitMessages() {
  const response = await fetch(`${MAILPIT}/api/v1/messages?limit=500`)
  if (!response.ok) throw new Error(`Mailpit odpowiedział ${response.status}`)
  return (await response.json()).messages ?? []
}

async function main() {
  await mailpitMessages().catch(() => {
    throw new Error(`Mailpit nie odpowiada pod ${MAILPIT} – uruchom go przed skryptem (README → „Testy wydajności”).`)
  })
  const adminToken = (await ok('POST', '/api/auth/login', { body: ADMIN })).token
  const [trainer] = await ok('GET', '/api/users/trainers', { token: adminToken })
  const [type] = await ok('GET', '/api/membership-types')

  const title = `Mail ${stamp}`
  const fitnessClass = await createClass(adminToken, trainer.id, title, 10, 50)
  const emails = []
  for (let index = 0; index < PARTICIPANTS; index++) {
    const token = await createClient(index, type.id)
    await ok('POST', '/api/reservations', { token, body: { fitnessClassId: fitnessClass.id } })
    emails.push(`perf.${stamp}.${index}@gymflex.local`)
  }

  console.log(`Odwoływanie zajęć „${title}” z ${PARTICIPANTS} zapisanymi klientami…`)
  const started = Date.now()
  await ok('POST', `/api/classes/${fitnessClass.id}/cancel`, { token: adminToken })

  const subject = `Odwołanie zajęć: ${title}`
  let received = []
  while (Date.now() - started < LIMIT_MS) {
    received = (await mailpitMessages()).filter((message) => message.Subject === subject)
    if (received.length >= PARTICIPANTS) break
    await sleep(500)
  }
  const elapsed = Date.now() - started
  const recipients = new Set(received.flatMap((message) => message.To.map((to) => to.Address)))
  const allDelivered = emails.every((email) => recipients.has(email))

  console.log()
  console.table([
    {
      Wymaganie: 'WNF.10 e-mail po odwołaniu zajęć',
      Próg: '< 5 min, do każdego zapisanego',
      Wynik: `${received.length}/${PARTICIPANTS} maili po ${(elapsed / 1000).toFixed(1)} s`,
      Spełnione: allDelivered && elapsed < LIMIT_MS ? 'tak' : 'NIE',
    },
  ])
  console.log(`Podgląd skrzynki: ${MAILPIT}`)
  process.exitCode = allDelivered && elapsed < LIMIT_MS ? 0 : 1
}

main().catch((error) => {
  console.error(`Błąd: ${error.message}`)
  process.exitCode = 2
})
