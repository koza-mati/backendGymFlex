const { test, expect } = require('@playwright/test')
const { ACCOUNTS, expectToast, closeToasts, login, panel } = require('./helpers')

const openTab = (page, name) => page.locator('.tab-button', { hasText: name }).click()

// wartość pola datetime-local: jutro o podanej godzinie
const tomorrowAt = (hour) => {
  const date = new Date()
  date.setDate(date.getDate() + 1)
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(hour)}:00`
}

test('dodanie i odwołanie zajęć', async ({ page }) => {
  const title = `E2E ${Date.now()}`
  await login(page, ACCOUNTS.admin)
  await openTab(page, 'Grafik')

  await page.getByLabel('Nazwa').fill(title)
  await page.getByLabel('Limit miejsc').fill('8')
  await page.getByLabel('Trener').selectOption({ label: 'Tomasz Nowak' })
  await page.getByLabel('Początek').fill(tomorrowAt(10))
  await page.getByLabel('Koniec').fill(tomorrowAt(11))
  await page.getByRole('button', { name: /Dodaj do grafiku/ }).click()

  await expectToast(page, 'Dodano zajęcia.', 'success')
  await closeToasts(page)
  const row = panel(page, 'Grafik i zarządzanie').locator('.list-row').filter({ hasText: title })
  await expect(row).toContainText('zapisanych 0/8')

  await row.getByRole('button', { name: 'Odwołaj' }).click()
  const dialog = page.getByRole('alertdialog')
  await expect(dialog).toContainText(title)
  await dialog.getByRole('button', { name: 'Odwołaj zajęcia' }).click()

  await expectToast(page, 'Zajęcia odwołane.', 'success')
  await expect(row).toHaveCount(0)
})

test('raport: obłożenie zajęć i najaktywniejsi klienci', async ({ page }) => {
  await login(page, ACCOUNTS.admin)

  const occupancy = panel(page, 'Obłożenie nadchodzących zajęć')
  await expect(occupancy.locator('tbody tr').first()).toBeVisible()
  await expect(occupancy.locator('tbody tr').filter({ hasText: 'Pilates' })).toContainText('100%')
  await expect(occupancy.locator('tbody tr').filter({ hasText: 'Crossfit' })).toContainText(/\d+,\d%/)
  await expect(page.getByText('ŚREDNIE OBŁOŻENIE', { exact: true })).toBeVisible()

  const active = panel(page, 'Najaktywniejsi klienci · ostatnie 30 dni')
  await expect(active.locator('tbody tr').first()).toBeVisible()
  expect(await active.locator('tbody tr').count()).toBeGreaterThanOrEqual(3)
  await expect(active).not.toContainText('jan@gymflex.local')
})
