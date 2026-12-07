// Pomiar wymagań niefunkcjonalnych na działającej aplikacji, przez zwykłe REST API:
//   WNF.05 – zapis na zajęcia w < 300 ms przy 50 równoległych zapytaniach (oceniamy p95),
//   WNF.06 – równoczesne zapisy nie przekraczają limitu miejsc,
//   WNF.09 – raport obłożenia w < 2 s dla 500 zajęć.
// Skrypt zakłada 50 klientów z karnetami i 500 zajęć, więc puszczaj go tylko na osobnej bazie
// z danymi demo (tak jak testy e2e, README → „Testy wydajności”). Bez zależności – wystarczy Node 20+.

const { ADMIN, BASE, call, createClass, createClient, inBatches, ok, stamp } = require('./api')

const CLIENTS = 50
const CAPACITY = 10
const CLASSES = 500
const REPEATS = 5
const RESERVATION_LIMIT_MS = 300
const REPORT_LIMIT_MS = 2000

const stats = (values) => {
  const sorted = [...values].sort((a, b) => a - b)
  const avg = sorted.reduce((sum, value) => sum + value, 0) / sorted.length
  const p95 = sorted[Math.ceil(sorted.length * 0.95) - 1]
  return { avg, p95, max: sorted[sorted.length - 1], min: sorted[0] }
}
const fmt = (ms) => `${Math.round(ms)} ms`

async function main() {
  console.log(`GymFlex – pomiar wydajności na ${BASE}\n`)
  const adminToken = (await ok('POST', '/api/auth/login', { body: ADMIN })).token
  const trainers = await ok('GET', '/api/users/trainers', { token: adminToken })
  const types = await ok('GET', '/api/membership-types')
  if (!trainers.length || !types.length)
    throw new Error('Brak trenerów albo typów karnetów – czy to baza z danymi demo?')

  // --- WNF.05 / WNF.06: 50 równoległych zapisów na zajęcia z limitem 10 miejsc
  process.stdout.write(`Zakładanie ${CLIENTS + 1} klientów z opłaconym karnetem… `)
  const tokens = await inBatches(CLIENTS + 1, 10, (index) => createClient(index, types[0].id))
  console.log('gotowe')

  // rozgrzewka: pierwszy zapis po starcie JVM jest zawsze wolniejszy, więc nie wchodzi do pomiaru
  const warmupClass = await createClass(adminToken, trainers[0].id, `Perf rozgrzewka ${stamp}`, 1, 46)
  await ok('POST', '/api/reservations', { token: tokens[CLIENTS], body: { fitnessClassId: warmupClass.id } })

  const fitnessClass = await createClass(adminToken, trainers[0].id, `Perf zapisy ${stamp}`, CAPACITY, 48)
  console.log(`Wysyłanie ${CLIENTS} zapisów naraz na zajęcia z limitem ${CAPACITY} miejsc…`)
  const attempts = await Promise.all(
    tokens
      .slice(0, CLIENTS)
      .map((token) => call('POST', '/api/reservations', { token, body: { fitnessClassId: fitnessClass.id } })),
  )
  const created = attempts.filter((attempt) => attempt.status === 201).length
  const conflicts = attempts.filter((attempt) => attempt.status === 409).length
  const other = attempts.filter((attempt) => attempt.status !== 201 && attempt.status !== 409)
  const booked = (await ok('GET', '/api/classes')).find((item) => item.id === fitnessClass.id)?.booked
  const reservationTimes = stats(attempts.map((attempt) => attempt.ms))

  // --- WNF.09: raport obłożenia przy 500 zajęciach
  process.stdout.write(`Dodawanie ${CLASSES} zajęć… `)
  await inBatches(CLASSES, 25, (index) =>
    createClass(
      adminToken,
      trainers[index % trainers.length].id,
      `Perf raport ${index + 1}`,
      10 + (index % 11),
      72 + index * 2,
    ),
  )
  console.log('gotowe')
  await call('GET', '/api/classes/occupancy?sort=occupancy', { token: adminToken }) // rozgrzewka
  const reports = []
  for (let run = 0; run < REPEATS; run++) {
    reports.push(await call('GET', '/api/classes/occupancy?sort=occupancy', { token: adminToken }))
  }
  const reportRows = Array.isArray(reports[0].data) ? reports[0].data.length : 0
  const reportTimes = stats(reports.map((report) => report.ms))

  const results = [
    {
      requirement: 'WNF.05 czas zapisu (50 naraz)',
      limit: `p95 < ${RESERVATION_LIMIT_MS} ms`,
      result: `śr. ${fmt(reservationTimes.avg)}, p95 ${fmt(reservationTimes.p95)}, max ${fmt(reservationTimes.max)}`,
      passed: reservationTimes.p95 < RESERVATION_LIMIT_MS,
    },
    {
      requirement: 'WNF.06 limit miejsc przy równoczesnych zapisach',
      limit: `dokładnie ${CAPACITY} zapisanych, ${CLIENTS - CAPACITY} × 409`,
      result: `zapisanych ${created} (w bazie ${booked}), 409: ${conflicts}, inne: ${other.length}`,
      passed: created === CAPACITY && booked === CAPACITY && conflicts === CLIENTS - CAPACITY && !other.length,
    },
    {
      requirement: `WNF.09 raport obłożenia (${reportRows} zajęć)`,
      limit: `< ${REPORT_LIMIT_MS} ms`,
      result: `śr. ${fmt(reportTimes.avg)}, max ${fmt(reportTimes.max)} (${REPEATS} powtórzeń)`,
      passed: reportTimes.max < REPORT_LIMIT_MS && reportRows >= CLASSES,
    },
  ]

  console.log()
  console.table(
    results.map((row) => ({
      Wymaganie: row.requirement,
      Próg: row.limit,
      Wynik: row.result,
      Spełnione: row.passed ? 'tak' : 'NIE',
    })),
  )
  if (other.length) console.log('Nieoczekiwane odpowiedzi przy zapisie:', other.map((o) => o.status).join(', '))
  process.exitCode = results.every((row) => row.passed) ? 0 : 1
}

main().catch((error) => {
  console.error(`Błąd: ${error.message}`)
  process.exitCode = 2
})
