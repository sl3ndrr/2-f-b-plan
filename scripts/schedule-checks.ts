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
    const hidePast = page.getByRole('switch', { name: 'Vergangene Zeit ausblenden' });
    const showForecast = page.getByRole('switch', { name: 'Studienprognose anzeigen' });
    const forecast = page.locator('#studyForecast');
    assert.equal(await hidePast.isChecked(), false);
    assert.equal(await showForecast.isChecked(), false);
    assert.ok(await forecast.isHidden());
    await showForecast.check();
    assert.match(await forecast.innerText(), /Keine zusätzlichen Module mit verknüpftem Termin/);
    await showForecast.uncheck();
    const save = () => page.getByRole('button', { name: 'Speichern' }).click();
    await page.locator('#semesterRange').click();
    await page.getByLabel('Semesterbeginn').fill('2026-10-12');
    await page.getByLabel('Semesterende').fill('2026-10-11');
    await save();
    assert.ok(await page.locator('dialog').isVisible());
    await page.getByLabel('Semesterende').fill('2027-03-31');
    await save();

    const dateField = page.getByLabel('Datum', { exact: true });
    const checkable = page.getByRole('checkbox', { name: 'Termin abhakbar' });
    const undated = page.locator('#undated .appointment');
    const consultation = undated.filter({ hasText: 'Prüfungstermin beim Sekretariat erfragen' });
    await page.locator('#addAppointment').click();
    assert.equal(await dateField.inputValue(), '');
    assert.equal(await checkable.isChecked(), true);
    await page.getByLabel('Titel').fill('Prüfungstermin beim Sekretariat erfragen');
    await page.getByRole('combobox', { name: 'Art' }).selectOption('Mündliche Prüfung');
    await checkable.uncheck();
    await save();
    assert.equal(await consultation.count(), 1);
    assert.equal(await consultation.locator('input').count(), 0);
    assert.equal(await page.locator('.semester-timeline__tick').count(), 0);
    assert.equal(await page.locator('.agenda-empty').count(), 0);
    await page.locator('#addAppointment').click();
    const chooseModule = async (id: string) => {
      await page.locator('#module-select').click();
      assert.equal(await page.locator('.picker-row[data-module="p1301"]').count(), 0);
      await page.locator('.picker-row[data-module="' + id + '"]').click();
    };
    await chooseModule('p2611');
    await page.getByRole('combobox', { name: 'Art' }).selectOption('Abgabe');
    await page.getByLabel('Uhrzeit (optional)', { exact: true }).fill('12:00');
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
      if (moduleId) await chooseModule(moduleId);
      await page.getByRole('combobox', { name: 'Art' }).selectOption(kind);
      await page.getByLabel('Titel').fill(title);
      await page.getByLabel('Datum', { exact: true }).fill(date);
      if (time) await page.getByLabel('Uhrzeit (optional)', { exact: true }).fill(time);
      if (moduleId === 'p2101' || moduleId === 'i1101') {
        await page.locator('dialog summary').click();
        await page
          .getByLabel('Alternativdatum')
          .fill(moduleId === 'i1101' ? '2027-04-28' : '2027-04-14');
        if (moduleId === 'i1101') await page.getByLabel('Alternative Uhrzeit').fill('09:30');
      }
      await save();
    }
    await page.reload();
    await page.locator('.semester-timeline__today').waitFor();
    assert.match(await page.locator('#semesterRange').innerText(), /12.10.2026/);
    const upcoming = page.locator('#upcoming .appointment');
    assert.match(await page.locator('#agendaHeading').innerText(), /Datum offen/);
    assert.equal(await undated.count(), 2);
    assert.equal(await page.locator('#undatedToggle').getAttribute('aria-expanded'), 'false');
    await page.locator('#undatedToggle').click();
    assert.equal(await undated.locator('.appointment-remaining').count(), 0);
    assert.equal(await consultation.locator('input').count(), 0);
    assert.equal(await undated.getByRole('checkbox').count(), 1);
    assert.match(await undated.last().innerText(), /12:00 Uhr/);
    assert.equal(await page.locator('#upcomingCount').textContent(), '8');
    assert.equal(await upcoming.count(), 6);
    assert.match(await upcoming.first().innerText(), /In 17 Std. 30 Min./);
    assert.match(await upcoming.nth(1).innerText(), /In 4 Tagen/);
    assert.match(await upcoming.last().innerText(), /Nachschreibezeitraum/);
    const ticks = page.locator('.semester-timeline__tick');
    assert.equal(await ticks.count(), 8);
    const status = page.locator('.semester-timeline__status');
    const fullStatus = await status.innerText();
    const extension = page.locator('.semester-timeline__extension-label');
    assert.match(await extension.innerText(), /28\.04\.2027/);
    assert.match(await upcoming.first().innerText(), /14\.04\.2027/);
    const tiles = page.getByRole('button', { name: 'Kacheln' });
    const list = page.getByRole('button', { name: 'Liste', exact: true });
    assert.equal(await list.getAttribute('aria-pressed'), 'true');
    for (const [width, height] of [
      [320, 680],
      [390, 844],
      [1280, 1080],
    ]) {
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ colorScheme: width === 390 ? 'dark' : 'light' });
      await page.evaluate(async () => {
        await document.fonts.ready;
        window.scrollTo(0, 0);
      });
      for (const layout of ['list', 'tiles']) {
        await (layout === 'list' ? list : tiles).click();
        await page.mouse.move(0, 0);
        assert.ok((await page.evaluate(() => document.documentElement.scrollWidth)) <= width);
        assert.equal(await upcoming.count(), 6);
        assert.equal(await undated.count(), 2);
        assert.equal(await consultation.getByRole('checkbox').count(), 0);
        if (width > 320)
          await page.screenshot({ path: output + '/termine-' + layout + '-' + width + '.png' });
      }
      await hidePast.check();
      await showForecast.check();
      await forecast.waitFor();
      assert.equal(await ticks.count(), 7);
      assert.equal(await status.innerText(), fullStatus);
      assert.match(await extension.innerText(), /28\.04\.2027/);
      assert.match(await forecast.innerText(), /4 zusätzliche Module mit verknüpftem Termin/);
      assert.equal(
        await forecast.locator('.forecast-total strong').innerText(),
        'Gesamt 35 / 180 C',
      );
      assert.equal(await upcoming.count(), 6);
      assert.ok((await page.evaluate(() => document.documentElement.scrollWidth)) <= width);
      if (width > 320) {
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.mouse.move(0, 0);
        await page.screenshot({ path: output + '/termine-prognose-' + width + '.png' });
      }
      await hidePast.uncheck();
      await showForecast.uncheck();
    }
    await hidePast.check();
    await showForecast.check();
    await page.reload();
    assert.equal(await tiles.getAttribute('aria-pressed'), 'true');
    assert.equal(await hidePast.isChecked(), true);
    assert.equal(await showForecast.isChecked(), false);
    assert.ok(await forecast.isHidden());
    assert.equal(await ticks.count(), 7);
    assert.equal(await page.evaluate(() => localStorage.getItem('zfb2_done_v2')), '["p1301"]');
    await hidePast.uncheck();
    assert.equal(await ticks.count(), 8);
    await page.locator('#undatedToggle').click();
    await consultation.getByRole('button').click();
    assert.equal(await checkable.isChecked(), false);
    assert.equal(await dateField.evaluate((el) => el === document.activeElement), true);
    await dateField.fill('2027-02-25');
    await save();
    assert.equal(await undated.count(), 1);
    const dated = upcoming.filter({ hasText: 'Sekretariat' });
    assert.equal(await dated.getByRole('checkbox').count(), 0);
    assert.equal(await page.locator('.semester-timeline__tick').count(), 9);
    await dated.getByRole('button').click();
    await dateField.fill('');
    await checkable.check();
    await save();
    await consultation.getByRole('checkbox').click();
    await undated.getByRole('checkbox').click();
    assert.equal(await undated.count(), 0);
    assert.equal(await page.locator('.semester-timeline__tick').count(), 8);
    assert.equal(await page.locator('#upcomingCount').textContent(), '6');
    await page.locator('#completed summary').click();
    await page
      .locator('#completed .appointment')
      .filter({ hasText: 'Sekretariat' })
      .getByRole('button')
      .click();
    assert.equal(await checkable.isDisabled(), true);
    await page.keyboard.press('Escape');
    await page.locator('#completed summary').click();
    assert.equal(
      await upcoming
        .first()
        .evaluate(
          (el) =>
            el.getBoundingClientRect().top === el.nextElementSibling?.getBoundingClientRect().top,
        ),
      true,
    );
    await page.locator('.semester-timeline__marker[data-kind="alternative"]').last().click();
    assert.match(await page.locator(':focus').innerText(), /28\.04\.2027/);
    await page
      .locator('.semester-timeline__marker[aria-expanded]')
      .and(page.locator('[title*="19.01.2027"]'))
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
    await page.locator('#confirmAction').click();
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
    await page.clock.setFixedTime(new Date('2027-04-07T10:01:00+02:00'));
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    assert.equal(await upcoming.count(), 1);
    assert.match(await upcoming.first().innerText(), /Alternativtermin/);
    assert.match(await upcoming.first().locator('.appointment-date').innerText(), /28\.04\.2027/);
    assert.match(
      await page.locator('.semester-timeline__status').innerText(),
      /Heute im Nachschreibezeitraum/,
    );
    await upcoming.first().getByRole('button').click();
    await page.getByRole('button', { name: 'Alternativtermin entfernen' }).click();
    await save();
    assert.equal(await upcoming.count(), 0);
    assert.match(await extension.innerText(), /04\.04\.2027/);
    await page.getByRole('link', { name: 'Studienfortschritt' }).click();
    await page.locator('.dashboard').waitFor();
    assert.ok(await page.locator('#schedule').isHidden());
    assert.equal(await page.locator('html').getAttribute('data-direction'), null);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.locator('html[data-motion=normal]').waitFor();
    await page.locator('#scheduleLink').click();
    await page.locator('#schedule').waitFor();
    assert.equal(await page.locator('html').getAttribute('data-direction'), 'forward');
    await page.goBack();
    await page.locator('.dashboard').waitFor();
    assert.equal(await page.locator('html').getAttribute('data-direction'), 'back');
    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' });
    const completedModules = [
      'p2610',
      'p2611',
      'p2102',
      'p2103',
      'p2701',
      'i1102',
      'B.Inf.1131',
      'b1',
      'b2',
      'b30',
      'o713',
      'olap',
    ];
    await page.evaluate((completedModules) => {
      const appointments = [
        ...['o1831', 'i1605', 'p2571'].map((moduleId) => [moduleId, 'Termin', '']),
        ['b20', 'Abgabe', '2027-01-15'],
        ...['i1601a', 'i1103', 'm0841', 'p1301', 'p2201', 'p2101', 'i1101'].map(
          (moduleId, index) => [moduleId, 'Schriftliche Prüfung', '2027-02-0' + (index + 1)],
        ),
      ].map(([moduleId, kind, date]) => ({
        id: moduleId,
        moduleId,
        kind,
        date,
        title: '',
        time: '',
        done: false,
      }));
      localStorage.setItem('zfb2_done_v2', JSON.stringify(completedModules));
      localStorage.setItem('zfb2_mode', 'plan');
      localStorage.setItem(
        'zfb2_schedule_v1',
        JSON.stringify({ semester: { start: '2026-10-12', end: '2027-03-31' }, appointments }),
      );
    }, completedModules);
    await page.clock.setFixedTime(new Date('2026-12-15T12:00:00+01:00'));
    await page.reload();
    await page.locator('#scheduleLink').click();
    await showForecast.check();
    await forecast.waitFor();
    assert.equal(await upcoming.count(), 8);
    assert.equal(await undated.count(), 3);
    assert.match(await forecast.innerText(), /11 zusätzliche Module mit verknüpftem Termin/);
    assert.equal(
      await forecast.locator('.forecast-total strong').innerText(),
      'Gesamt 138 / 180 C',
    );
    assert.equal(
      await page.evaluate(() => localStorage.getItem('zfb2_done_v2')),
      JSON.stringify(completedModules),
    );
    for (const [width, height] of [
      [390, 844],
      [1280, 1080],
    ]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(async () => {
        await document.fonts.ready;
        window.scrollTo(0, 0);
      });
      assert.ok((await page.evaluate(() => document.documentElement.scrollWidth)) <= width);
      await page.screenshot({ path: output + '/termine-prognose-alle-arten-' + width + '.png' });
    }
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}
