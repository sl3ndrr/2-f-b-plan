import assert from 'node:assert/strict';
import type { Browser } from 'playwright';

export async function checkSchedule(browser: Browser, url: string, output: string) {
  const context = await browser.newContext({
    locale: 'de-DE',
    timezoneId: 'Europe/Berlin',
    reducedMotion: 'reduce',
  });
  try {
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.clock.setFixedTime(new Date('2026-12-13T16:30:00+01:00'));
    await page.goto(url);
    await page.locator('[data-id="p1301"] input').first().press('Space');
    await page.locator('#scheduleLink').click();
    const save = () => page.getByRole('button', { name: 'Speichern' }).click();
    await page.locator('#semesterRange').click();
    await page.getByLabel('Semesterbeginn').fill('2026-10-12');
    await page.getByLabel('Semesterende').fill('2026-10-11');
    await save();
    assert.ok(await page.locator('dialog').isVisible());
    await page.getByLabel('Semesterende').fill('2027-03-31');
    await save();

    for (const [moduleId, kind, title, date, time] of [
      ['i1101', 'Mündliche Prüfung', '', '2027-01-19', '14:15'],
      ['p2610', 'Abgabe', 'Versuchsprotokoll', '2026-12-17', ''],
      ['p2101', 'Schriftliche Prüfung', '', '2026-12-14', '10:00'],
      ['', 'Termin', 'Sprechstunde', '2027-01-19', '10:00'],
      ['', 'Präsentation', 'Abschlussvortrag', '2027-02-05', '11:30'],
      ['', 'Termin', 'Anmeldung', '2026-11-03', ''],
      ['', 'Abgabe', 'Hausarbeit', '2027-04-04', ''],
    ]) {
      await page.locator('#addAppointment').click();
      assert.equal(await page.locator('dialog option[value="p1301"]').count(), 0);
      await page.getByRole('combobox', { name: 'Modul' }).selectOption(moduleId);
      await page.getByRole('combobox', { name: 'Art' }).selectOption(kind);
      await page.getByLabel('Titel').fill(title);
      await page.getByLabel('Datum').fill(date);
      if (time) await page.getByLabel('Uhrzeit').fill(time);
      await save();
    }
    await page.reload();
    await page.locator('.semester-timeline__today').waitFor();
    assert.match(await page.locator('#semesterRange').innerText(), /12.10.2026/);
    const upcoming = page.locator('#agenda > ul .appointment');
    assert.equal(await upcoming.count(), 6);
    assert.match(await upcoming.first().innerText(), /In 17 Std. 30 Min./);
    assert.match(await upcoming.nth(1).innerText(), /In 4 Tagen/);
    assert.match(await upcoming.last().innerText(), /Außerhalb des Semesters/);
    assert.equal(await page.locator('.semester-timeline__tick').count(), 5);
    for (const [width, height] of [
      [390, 844],
      [1280, 900],
    ]) {
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ colorScheme: width === 390 ? 'dark' : 'light' });
      await page.evaluate(async () => {
        await document.fonts.ready;
        window.scrollTo(0, 0);
      });
      assert.ok((await page.evaluate(() => document.documentElement.scrollWidth)) <= width);
      await page.screenshot({ path: output + '/termine-' + width + '.png' });
    }
    await page
      .locator('.semester-timeline__marker[aria-expanded]')
      .filter({ hasText: '2' })
      .last()
      .click();
    await page.locator('.semester-timeline__choice').filter({ hasText: 'Sprechstunde' }).click();
    assert.match(await page.locator(':focus').innerText(), /Sprechstunde/);
    await upcoming.first().getByRole('checkbox').click();
    assert.equal(await upcoming.count(), 5);
    assert.equal(await page.evaluate(() => localStorage.getItem('zfb2_done_v2')), '["p1301"]');
    await page.locator('#backupFile').setInputFiles({
      name: 'alt.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{"version":1,"done":[]}'),
    });
    await page.locator('#toast').filter({ hasText: 'Fortschritt geladen' }).waitFor();
    assert.equal(await upcoming.count(), 5);
    await upcoming.first().getByRole('button').click();
    await page.getByLabel('Titel').fill('Protokoll II');
    await save();
    await upcoming.first().getByRole('button').filter({ hasText: 'Protokoll II' }).click();
    await page.getByRole('button', { name: 'Löschen', exact: true }).click();
    await page.getByRole('button', { name: 'Termin löschen', exact: true }).click();
    await page.reload();
    await page.locator('#completed').waitFor();
    assert.equal(await upcoming.count(), 4);
    await page.clock.setFixedTime(new Date('2027-01-19T09:55:00+01:00'));
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    assert.match(await upcoming.first().innerText(), /In 5 Min\./);
    await page.clock.setFixedTime(new Date('2027-01-19T10:01:00+01:00'));
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    assert.equal(await upcoming.count(), 3);
    assert.equal(await page.locator('#upcomingCount').textContent(), '3');
    await page.getByRole('link', { name: 'Studienfortschritt' }).click();
    await page.locator('.dashboard').waitFor();
    assert.ok(await page.locator('#schedule').isHidden());
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}
