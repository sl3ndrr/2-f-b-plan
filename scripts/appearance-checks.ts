import assert from 'node:assert/strict';
import type { Browser } from 'playwright';
import { checkContrast } from './browser-checks.ts';
import { loadData } from './data-loader.ts';

export async function checkAppearance(browser: Browser, url: string) {
  const page = await browser.newPage({ colorScheme: 'dark', locale: 'de-DE' });
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.setDefaultTimeout(5000);
  try {
    await page.goto(url);
    const click = (selector: string) => page.locator(selector).click();
    for (const width of [1920, 390]) {
      await page.setViewportSize({ width, height: 844 });
      for (const tab of ['#scheduleLink', '#studyLink']) {
        await click(tab);
        await page.locator(tab + '[aria-current]').waitFor();
        await click('#tools summary');
        await page.locator('.tools-panel').evaluate(async (panel) => {
          await Promise.all(panel.getAnimations().map((anim) => anim.finished));
        });
        // A visible menu can still be covered by the view transition, filter or timeline.
        assert.ok(
          await page.locator('.tools-panel button').evaluateAll(
            (buttons) =>
              buttons.length === 5 &&
              buttons.every((button) => {
                const rect = button.getBoundingClientRect();
                return [0.15, 0.5, 0.85].every(
                  (t) =>
                    document.elementFromPoint(rect.x + t * rect.width, rect.y + rect.height / 2) ===
                    button,
                );
              }),
          ),
        );
        await page.keyboard.press('Escape');
      }
    }

    const accent = () =>
      page.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue('--ac').trim(),
      );
    for (const scheme of ['dark', 'light'] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.waitForFunction(
        (initial) =>
          getComputedStyle(document.documentElement).getPropertyValue('--ac').trim() === initial,
        scheme === 'dark' ? '#38bdf8' : '#0369a1',
      );
      const original = await accent();
      await click('#bAccent');
      for (const swatch of await page.locator('.accent-choice').all()) {
        await swatch.click();
        await checkContrast(page, scheme + ' ' + (await swatch.innerText()));
      }
      await page.locator('.accent-custom input').fill(scheme === 'dark' ? '#010101' : '#ffffff');
      await checkContrast(page, scheme + ' custom');
      await page.keyboard.press('Escape');
      await page.locator('.accent-dialog').waitFor({ state: 'detached' });
      assert.equal(await accent(), original);
    }
    await click('#bAccent');
    await page.getByRole('button', { name: 'Violett' }).click();
    const violet = await accent();
    await click('.accent-dialog .schedule-dialog-primary');
    await page.reload();
    assert.equal(await accent(), violet);
    await click('#scheduleLink');
    await click('#addAppointment');
    await page.getByLabel('Titel', { exact: true }).fill('Übungsgruppe');
    await click('#module-select');
    const search = page.getByRole('searchbox', { name: 'Module durchsuchen' });
    await page.getByLabel('Fachbereich').selectOption('did');
    assert.deepEqual(
      await page
        .locator('.picker-row')
        .evaluateAll((rows) => rows.map((r) => r.getAttribute('data-module'))),
      ['p2701', 'i1601b'],
    );
    await search.fill('1601 seminar 2');
    assert.equal(await page.locator('.picker-row').count(), 1);
    await search.press('ArrowDown');
    await page.keyboard.press('Enter');
    assert.match(await page.locator('#module-select').innerText(), /Seminar 2/);
    await click('#module-select');
    await click('.picker-modes button:last-child');
    await search.fill('1206');
    assert.equal(await page.locator('[data-module=i1206]').count(), 1);
    await click('.picker-top button');
    assert.match(await page.locator('#module-select').innerText(), /Seminar 2/);
    assert.equal(await page.getByLabel('Titel (optional)').inputValue(), 'Übungsgruppe');
    await click('.schedule-dialog-primary');
    assert.equal(await page.locator('[data-mode=plan]').getAttribute('aria-pressed'), 'true');
    const { plan } = loadData();
    await page.evaluate(
      (plan) => (localStorage.zfb2_done_v2 = JSON.stringify(plan.slice(0, -1))),
      plan,
    );
    await page.goto(url + '#studium');
    await page.reload();
    const last = page.locator('[data-id="' + plan.at(-1) + '"] input').first();
    await last.scrollIntoViewIfNeeded();
    await last.press('Space');
    await page.locator('.victory-score').filter({ hasText: '180 C' }).waitFor();
    await click('.celebration button');
    await page.locator('.celebration').waitFor({ state: 'detached' });
    await click('.hero .replay');
    await page.locator('.celebration').waitFor();
    await page.keyboard.press('Escape');
    await page.locator('.celebration').waitFor({ state: 'detached' });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await last.press('Space');
    await last.press('Space');
    await page.locator('.hero.complete').waitFor();
    assert.equal(await page.locator('.celebration').count(), 0);
    assert.deepEqual(errors, []);
  } finally {
    await page.context().close();
  }
}
