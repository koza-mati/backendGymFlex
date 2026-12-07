// Wspólne funkcje skryptów w e2e/perf: wywołania REST API GymFlex i zakładanie danych testowych.
// Skrypty zakładają dużo danych, więc są przeznaczone tylko dla osobnej bazy z danymi demo.

const { performance } = require('node:perf_hooks')

const BASE = (process.env.PERF_BASE_URL || 'http://localhost:8082').replace(/\/$/, '')
const ADMIN = {
  email: process.env.PERF_ADMIN_EMAIL || 'admin@gymflex.local',
  password: process.env.PERF_ADMIN_PASSWORD || 'Admin123!',
}

// zabezpieczenie przed zaśmieceniem głównej bazy (aplikacja deweloperska chodzi na 8081)
if (/:8081$/.test(BASE) && !process.env.PERF_ALLOW_MAIN) {
  console.error(`Odmawiam: ${BASE} to zwykle główna instancja na gymflex_db. Uruchom aplikację na osobnej bazie.`)
  process.exit(2)
}

// znacznik przebiegu, żeby adresy e-mail i nazwy zajęć nie kolidowały między uruchomieniami
const stamp = Date.now()

async function call(method, path, { token, body } = {}) {
  const started = performance.now()
  const response = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await response.text()
  const ms = performance.now() - started
  // czas samej transakcji po stronie serwera; backend wysyła go tylko przy zapisie i w profilu local/perf
  const header = response.headers.get('x-transaction-time-ms')
  const serverMs = header === null ? null : Number(header)
  let data = text
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    // zostaje tekst
  }
  return { status: response.status, data, ms, serverMs }
}

async function ok(method, path, options) {
  const result = await call(method, path, options)
  if (result.status >= 300) {
    throw new Error(`${method} ${path} → ${result.status}: ${result.data?.message ?? JSON.stringify(result.data)}`)
  }
  return result.data
}

// po kilka żądań naraz, żeby przygotowanie danych nie zajmowało wieków, ale też nie zatkało serwera
async function inBatches(count, size, task) {
  const results = []
  for (let start = 0; start < count; start += size) {
    const batch = Array.from({ length: Math.min(size, count - start) }, (_, index) => task(start + index))
    results.push(...(await Promise.all(batch)))
  }
  return results
}

// LocalDateTime w backendzie: bez strefy, czas lokalny
const localIso = (date) => {
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:00`
}
const hoursFromNow = (hours) => {
  const date = new Date()
  date.setMinutes(0, 0, 0)
  date.setHours(date.getHours() + hours)
  return date
}

async function createClass(adminToken, trainerId, title, capacity, startHour) {
  return ok('POST', '/api/classes', {
    token: adminToken,
    body: {
      title,
      maxCapacity: capacity,
      trainerId,
      startTime: localIso(hoursFromNow(startHour)),
      endTime: localIso(hoursFromNow(startHour + 1)),
    },
  })
}

async function createClient(index, membershipTypeId) {
  const registered = await ok('POST', '/api/auth/register', {
    body: {
      firstName: 'Perf',
      lastName: `Klient${index}`,
      email: `perf.${stamp}.${index}@gymflex.local`,
      password: 'Klient123!',
    },
  })
  await ok('POST', '/api/memberships/purchase', {
    token: registered.token,
    body: { membershipTypeId, paymentMethod: 'CARD' },
  })
  return registered.token
}

module.exports = { BASE, ADMIN, stamp, call, ok, inBatches, localIso, hoursFromNow, createClass, createClient }
