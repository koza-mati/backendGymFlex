const { test, expect } = require('@playwright/test')
const { ACCOUNTS, banner, classCard, expectToast, login, panel } = require('./helpers')

const roles = [
  { name: 'klient', account: ACCOUNTS.client, navItem: 'Moje konto', heading: 'Nadchodzące zajęcia' },
  { name: 'trener', account: ACCOUNTS.trainer, navItem: 'Panel trenera', heading: 'Twoje zajęcia' },
  { name: 'administrator', account: ACCOUNTS.admin, navItem: 'Panel admina', heading: 'Panel administratora' },
]

for (const role of roles) {
  test(`logowanie i wylogowanie: ${role.name}`, async ({ page }) => {
    await login(page, role.account)

    await expect(banner(page).getByRole('button', { name: role.navItem })).toBeVisible()
    await expect(page.getByRole('heading', { name: role.heading, exact: true })).toBeVisible()

    await banner(page).getByRole('button', { name: 'Wyloguj' }).click()
    await expectToast(page, 'Wylogowano.')
    await expect(banner(page).getByRole('button', { name: 'Zaloguj' })).toBeVisible()
    await expect(banner(page).getByRole('button', { name: role.navItem })).toHaveCount(0)
  })
}

test('błędne hasło pokazuje komunikat i nie loguje', async ({ page }) => {
  await page.goto('/')
  await banner(page).getByRole('button', { name: 'Zaloguj' }).click()
  await page.getByLabel('Adres e-mail').fill(ACCOUNTS.client.email)
  await page.getByLabel('Hasło').fill('zle-haslo')
  await page.getByLabel('Hasło').press('Enter')

  await expect(page.locator('[data-toast="error"]')).toBeVisible()
  await expect(banner(page).getByRole('button', { name: 'Zaloguj' })).toBeVisible()
})

test('gość klika „Zapisz się”, loguje się i wraca zapisany na te zajęcia', async ({ page }) => {
  await page.goto('/')
  await classCard(page, 'Zumba')
    .getByRole('button', { name: /Zapisz się/ })
    .click()
  await expect(page.getByText(/Po zalogowaniu zapiszemy Cię na zajęcia/)).toContainText('Zumba')

  await page.getByLabel('Adres e-mail').fill(ACCOUNTS.client.email)
  await page.getByLabel('Hasło').fill(ACCOUNTS.client.password)
  await page.getByLabel('Hasło').press('Enter')

  await expectToast(page, 'Zapisano na zajęcia.', 'success')
  await expect(classCard(page, 'Zumba').getByText('Jesteś zapisany')).toBeVisible()
})

// kasia jest zapisana na „Spinning (trwa)” z danych demo; test musi iść przed trainer.spec, który oznacza obecność
test('trwające zajęcia klienta są w „Nadchodzących” z etykietą „Trwa”', async ({ page }) => {
  await login(page, ACCOUNTS.client)
  await banner(page).getByRole('button', { name: 'Moje konto' }).click()
  const row = panel(page, 'Moje rezerwacje').locator('.list-row').filter({ hasText: 'Spinning (trwa)' })
  await expect(row.getByText('Trwa', { exact: true })).toBeVisible()
  await expect(row.getByRole('button', { name: 'Wypisz' })).toHaveCount(0)
})
