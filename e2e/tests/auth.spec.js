const { test, expect } = require('@playwright/test')
const { ACCOUNTS, banner, expectToast, login } = require('./helpers')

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
