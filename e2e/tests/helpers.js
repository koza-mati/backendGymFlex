const { expect } = require('@playwright/test')

const ACCOUNTS = {
  client: { email: 'kasia@gymflex.local', password: 'Klient123!' },
  trainer: { email: 'tomasz@gymflex.local', password: 'Trener123!' },
  secondTrainer: { email: 'anna@gymflex.local', password: 'Trener123!' },
  admin: { email: 'admin@gymflex.local', password: 'Admin123!' },
}

const banner = (page) => page.getByRole('banner')

const toast = (page, text, type) =>
  page.locator(type ? `[data-toast="${type}"]` : '[data-toast]').filter({ hasText: text })

async function expectToast(page, text, type) {
  await expect(toast(page, text, type).first()).toBeVisible()
}

async function closeToasts(page) {
  for (const button of await page.locator('.toast-close').all()) await button.click().catch(() => {})
}

async function login(page, { email, password }) {
  await page.goto('/')
  await banner(page).getByRole('button', { name: 'Zaloguj' }).click()
  await page.getByLabel('Adres e-mail').fill(email)
  await page.getByLabel('Hasło').fill(password)
  await page.getByLabel('Hasło').press('Enter')
  await expectToast(page, 'Zalogowano.', 'success')
  await closeToasts(page)
}

// Class card in the public schedule
const classCard = (page, title) =>
  page
    .locator('#classes article')
    .filter({ has: page.getByRole('heading', { name: title, exact: true }) })
    .first()

// Panel: <section> with an h2 title (components/Panel.jsx)
const panel = (page, title) =>
  page
    .locator('section')
    .filter({ has: page.getByRole('heading', { level: 2, name: title, exact: true }) })
    .last()

const freeSpots = async (card) => {
  const match = (await card.innerText()).match(/Wolne\s+(\d+)\/(\d+)/)
  return match ? Number(match[1]) : 0
}

module.exports = { ACCOUNTS, banner, toast, expectToast, closeToasts, login, classCard, panel, freeSpots }
