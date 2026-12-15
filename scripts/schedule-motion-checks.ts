import assert from 'node:assert/strict';
import type { Browser } from 'playwright';

export async function checkScheduleMotion(browser: Browser, url: string) {
  const context = await browser.newContext({
    locale: 'de-DE',
    timezoneId: 'Europe/Berlin',
    viewport: { width: 1280, height: 900 },
    reducedMotion: 'no-preference',
  });
  try {
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.clock.setFixedTime(new Date('2027-03-10T12:00:00+01:00'));
    await page.addInitScript(() => {
      localStorage.setItem(
        'zfb2_schedule_v1',
        JSON.stringify({
          semester: { start: '2026-10-12', end: '2027-03-31' },
          appointments: [
            ['past', 'Vergangener Termin', '2026-11-03'],
            ['first', 'Erster Termin', '2027-03-17'],
            ['second', 'Zweiter Termin', '2027-03-20'],
            ['alt', 'Mit Alternative', '2027-03-27', '2027-04-09'],
            ['last', 'Letzter Termin', '2027-04-28'],
          ].map(([id, title, date, altDate]) => ({
            id,
            title,
            date,
            altDate,
            moduleId: null,
            kind: 'Termin',
            time: '',
            done: false,
          })),
        }),
      );
    });
    await page.goto(url + '#termine');
    const timeline = page.locator('#timeline');
    const plot = page.locator('.semester-timeline__plot');
    const hidden = page.locator('#hidePast');
    const show = page.locator('#showForecast');
    const forecast = page.locator('#studyForecast');
    const group = timeline.getByRole('button', { name: /2 Zeitpunkte · 17.03.2027/ });
    const past = timeline.locator('.semester-timeline__marker[title*="Vergangener Termin"]');
    await group.waitFor();
    assert.equal(await timeline.evaluate((el) => el.getAnimations({ subtree: true }).length), 0);

    const axis = () =>
      plot.evaluate((el) => {
        const bounds = (selector: string) =>
          el.querySelector(selector)!.getBoundingClientRect().left;
        return [
          bounds('.semester-timeline__today-line'),
          bounds('.semester-timeline__today'),
          parseFloat(
            getComputedStyle(el.querySelector('.semester-timeline__track')!, '::before').width,
          ),
          bounds('.semester-timeline__extension'),
          bounds('.semester-timeline__tick[data-kind="alternative"]'),
          bounds('.semester-timeline__marker[data-kind="alternative"][title*="Mit Alternative"]'),
          bounds('.semester-timeline__month[title="März 2027"]'),
        ];
      });
    const checkIntermediate = (sample: number[], start: number[], end: number[]) => {
      for (const [i, position] of sample.entries()) {
        assert.ok(
          position > Math.min(start[i], end[i]) && position < Math.max(start[i], end[i]),
          `Achse ${i} zwischen ${start[i]} und ${end[i]}, gemessen ${position}`,
        );
      }
    };
    const sampleAt = (selector: string) =>
      page.waitForFunction(
        (target) =>
          document
            .querySelector(target)
            ?.getAnimations()
            .some(
              (animation) =>
                Number(animation.currentTime) > 140 && Number(animation.currentTime) < 280,
            ),
        selector,
      );
    const finish = (selector: string) =>
      page.waitForFunction(
        (target) =>
          !document
            .querySelector(target)
            ?.getAnimations({ subtree: true })
            .some((animation) => animation.playState === 'running'),
        selector,
      );

    const full = await axis();
    await hidden.check();
    await sampleAt('.semester-timeline__plot');
    const hiding = await axis();
    assert.ok(
      await past.evaluate((el: HTMLButtonElement) => {
        el.focus();
        return el.inert && document.activeElement !== el;
      }),
    );
    await past.waitFor({ state: 'detached' });
    await finish('#timeline');
    const zoomed = await axis();
    assert.ok(zoomed[0] < full[0] - 100);
    checkIntermediate(hiding, full, zoomed);
    assert.equal(await timeline.locator('.semester-timeline__tick').count(), 5);
    assert.equal(await timeline.locator('button[inert]').count(), 0);
    await timeline.getByRole('button', { name: /Erster Termin/ }).waitFor();

    await page.setViewportSize({ width: 390, height: 844 });
    await group.waitFor();
    await page.setViewportSize({ width: 1280, height: 900 });
    await timeline.getByRole('button', { name: /Erster Termin/ }).waitFor();
    await hidden.uncheck();
    await sampleAt('.semester-timeline__plot');
    checkIntermediate(await axis(), zoomed, full);
    await finish('#timeline');
    await group.waitFor();
    assert.deepEqual(await axis(), full);

    const reversal = await hidden.evaluate(async (input) => {
      const plot = document.querySelector('.semester-timeline__plot')!;
      const line = plot.querySelector('.semester-timeline__today-line')!;
      (input as HTMLInputElement).click();
      const [zoom] = plot.getAnimations();
      while (Number(zoom.currentTime) < 150) await new Promise(requestAnimationFrame);
      const before = line.getBoundingClientRect().left;
      (input as HTMLInputElement).click();
      return [before, line.getBoundingClientRect().left];
    });
    assert.ok(reversal[0] > zoomed[0] && reversal[0] < full[0]);
    assert.ok(Math.abs(reversal[0] - reversal[1]) < 1);
    await finish('#timeline');
    assert.deepEqual(await axis(), full);
    assert.equal(await timeline.locator('.semester-timeline__tick').count(), 6);
    assert.equal(await timeline.locator('button[inert]').count(), 0);

    const forecastLayout = () =>
      forecast.evaluate((el) => ({
        height: el.getBoundingClientRect().height,
        opacity: Number(getComputedStyle(el).opacity),
        agenda: document.querySelector('.agenda-toolbar')!.getBoundingClientRect().top + scrollY,
      }));
    const closed = await forecastLayout();
    await show.check();
    await sampleAt('#studyForecast');
    const opening = await forecastLayout();
    await finish('#studyForecast');
    const open = await forecastLayout();
    assert.ok(opening.opacity > 0 && opening.opacity < 1);
    assert.ok(opening.height > closed.height && opening.height < open.height);
    assert.ok(opening.agenda > closed.agenda && opening.agenda < open.agenda);
    await show.uncheck();
    await sampleAt('#studyForecast');
    const closing = await forecastLayout();
    assert.ok(closing.opacity > 0 && closing.opacity < 1);
    assert.ok(closing.agenda > closed.agenda && closing.agenda < open.agenda);
    await forecast.waitFor({ state: 'hidden' });
    assert.deepEqual(await forecastLayout(), closed);

    await page.clock.setFixedTime(new Date('2027-05-04T12:00:00+02:00'));
    await page.reload();
    await plot.waitFor();
    await hidden.check();
    await sampleAt('.semester-timeline > .disclosure');
    await plot.waitFor({ state: 'hidden' });
    await hidden.uncheck();
    await sampleAt('.semester-timeline > .disclosure');
    await plot.waitFor();
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}
