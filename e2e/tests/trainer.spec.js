const { test, expect } = require('@playwright/test')
const { ACCOUNTS, expectToast, login, panel } = require('./helpers')

const classRow = (page, panelTitle, classTitle) =>
  panel(page, panelTitle)
    .locator('div.border-b')
    .filter({ has: page.getByText(classTitle, { exact: true }) })

// czekamy na wyrenderowanie listy, inaczej liczenie statusów łapie stan sprzed załadowania
const showParticipants = async (row) => {
  await row.getByRole('button', { name: 'Uczestnicy' }).click()
  await expect(row.getByText(/Zapisanych: \d+/)).toBeVisible()
}

test('obecność na zajęciach w trakcie (tomasz, "Spinning (trwa)")', async ({ page }) => {
  await login(page, ACCOUNTS.trainer)
  const row = classRow(page, 'Nadchodzące zajęcia', 'Spinning (trwa)')
  await showParticipants(row)
  const attended = row.locator('.status', { hasText: /^Obecność$/ })
  const before = await attended.count()

  await row.getByRole('button', { name: 'Obecny', exact: true }).first().click()

  await expectToast(page, /Obecność zapisana: /, 'success')
  await expect(attended).toHaveCount(before + 1)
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
})
