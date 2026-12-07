const { test, expect } = require('@playwright/test')
const { ACCOUNTS, expectToast, login, panel } = require('./helpers')

const classRow = (page, panelTitle, classTitle) =>
  panel(page, panelTitle)
    .locator('div.border-b')
    .filter({ has: page.getByText(classTitle, { exact: true }) })

// Zajęcia w trakcie mają listę rozwiniętą od razu, pozostałe trzeba otworzyć.
// Czekamy na licznik, inaczej liczenie statusów łapie stan sprzed załadowania listy.
const showParticipants = async (row) => {
  const button = row.getByRole('button', { name: 'Uczestnicy' })
  if (await button.isVisible()) await button.click()
  await expect(row.getByText(/Oznaczono \d+ z \d+/)).toBeVisible()
}

test('obecność na zajęciach w trakcie (tomasz, "Spinning (trwa)")', async ({ page }) => {
  await login(page, ACCOUNTS.trainer)
  const row = classRow(page, 'Trwają teraz', 'Spinning (trwa)')
  await showParticipants(row)
  const attended = row.locator('.status', { hasText: /^Obecność$/ })
  const before = await attended.count()

  await row.getByRole('button', { name: 'Obecny', exact: true }).first().click()

  await expectToast(page, /Obecność zapisana: /, 'success')
  await expect(attended).toHaveCount(before + 1)

  // reszta jednym przyciskiem, po potwierdzeniu
  await row.getByRole('button', { name: 'Wszyscy obecni' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Wszyscy obecni' }).click()
  await expect(row.locator('.status', { hasText: /^Do oznaczenia$/ })).toHaveCount(0)
  const total = await row.locator('.list-row').count()
  await expect(row.getByText(`Oznaczono ${total} z ${total}`)).toBeVisible()
})

test('nieobecność na minionych zajęciach (anna, "Joga poranna")', async ({ page }) => {
  await login(page, ACCOUNTS.secondTrainer)
  const row = classRow(page, 'Minione zajęcia', 'Joga poranna')
  await showParticipants(row)
  const absent = row.locator('.status', { hasText: /^Nieobecność$/ })
  const before = await absent.count()

  await row.getByRole('button', { name: 'Nieobecny', exact: true }).first().click()

  await expectToast(page, /Nieobecność zapisana: /, 'success')
  await expect(absent).toHaveCount(before + 1)
  await expect(row).toContainText(/obecnych \d+ z \d+/)
})
