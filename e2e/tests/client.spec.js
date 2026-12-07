const { test, expect } = require('@playwright/test')
const { banner, classCard, closeToasts, expectToast, freeSpots, panel } = require('./helpers')

// Jeden nowy klient przechodzi całą ścieżkę: bez karnetu -> zakup -> zapis -> wypis.
test.describe.configure({ mode: 'serial' })

const email = `e2e.${Date.now()}@gymflex.local`
let page

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage()
})

test.afterAll(async () => {
  await page.close()
})

const goToSchedule = async () => {
  await banner(page).getByRole('button', { name: 'Grafik' }).click()
  await expect(classCard(page, 'Crossfit')).toBeVisible()
}

test('rejestracja nowego klienta', async () => {
  await page.goto('/')
  await banner(page).getByRole('button', { name: 'Zaloguj' }).click()
  await page.getByRole('button', { name: 'Zarejestruj się' }).click()
  await page.getByLabel('Imię').fill('Test')
  await page.getByLabel('Nazwisko').fill('Playwright')
  await page.getByLabel('Adres e-mail').fill(email)
  await page.getByLabel('Hasło').fill('Klient123!')
  await page.getByLabel('Hasło').press('Enter')

  await expectToast(page, 'Konto utworzone.', 'success')
  await expect(banner(page).getByText('Test Playwright')).toBeVisible()
  await closeToasts(page)
})

test('zapis bez karnetu jest odrzucony', async () => {
  await goToSchedule()
  await classCard(page, 'Crossfit')
    .getByRole('button', { name: /Zapisz się/ })
    .click()

  await expectToast(page, /karnet/i, 'error')
  await expect(classCard(page, 'Crossfit').getByRole('button', { name: /Zapisz się/ })).toBeVisible()
  await closeToasts(page)
})

test('zakup karnetu', async () => {
  const pass = page.locator('article').filter({ has: page.getByRole('heading', { name: 'Miesięczny', exact: true }) })
  await pass.getByRole('button', { name: /Kup karnet/ }).click()

  // przed zakupem podsumowanie; nowy klient nie ma karnetu, więc ten zaczyna się od razu
  const summary = page.getByRole('alertdialog')
  await expect(summary).toContainText('Miesięczny')
  await expect(summary).toContainText('Karnet zacznie działać od razu po zakupie.')
  await summary.getByRole('button', { name: 'Potwierdź' }).click()
  await expectToast(page, 'Karnet kupiony.', 'success')
  await closeToasts(page)

  await banner(page).getByRole('button', { name: 'Moje konto' }).click()
  const memberships = panel(page, 'Moje karnety')
  await expect(memberships.getByText('Miesięczny')).toBeVisible()
  await expect(memberships.getByText('Opłacona')).toBeVisible()
})

test('zapis na zajęcia zmniejsza liczbę wolnych miejsc', async () => {
  await goToSchedule()
  const card = classCard(page, 'Crossfit')
  const before = await freeSpots(card)

  await card.getByRole('button', { name: /Zapisz się/ }).click()

  await expectToast(page, 'Zapisano na zajęcia.', 'success')
  await expect(card.getByText('Jesteś zapisany')).toBeVisible()
  await expect(card.getByText(`Wolne ${before - 1}/`)).toBeVisible()
  await closeToasts(page)
})

test('pełne zajęcia: brak przycisku zapisu, API zwraca 409', async () => {
  const card = classCard(page, 'Pilates')
  await expect(card.getByText('Brak wolnych miejsc')).toBeVisible()
  await expect(card.getByRole('button')).toHaveCount(0)

  // limit pilnuje też backend, nie tylko brak przycisku
  const classes = await (await page.request.get('/api/classes')).json()
  const pilates = classes.find((item) => item.title === 'Pilates')
  const token = await page.evaluate(() => localStorage.getItem('gymflex-token'))
  const response = await page.request.post('/api/reservations', {
    data: { fitnessClassId: pilates.id },
    headers: { Authorization: `Bearer ${token}` },
  })
  expect(response.status()).toBe(409)
  expect((await response.json()).message).toContain('Brak wolnych miejsc')
})

test('wypis z zajęć', async () => {
  await banner(page).getByRole('button', { name: 'Moje konto' }).click()
  const reservation = panel(page, 'Moje rezerwacje').locator('.list-row').filter({ hasText: 'Crossfit' })
  await reservation.getByRole('button', { name: 'Wypisz' }).click()

  await expectToast(page, 'Wypisano z zajęć.', 'success')
  await expect(reservation.getByText('Anulowana')).toBeVisible()
  await closeToasts(page)

  await goToSchedule()
  await expect(classCard(page, 'Crossfit').getByRole('button', { name: /Zapisz się/ })).toBeVisible()
})
