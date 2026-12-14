import assert from 'node:assert/strict';
import type { Browser } from 'playwright';
import { loadData } from './data-loader.ts';

export async function checkUx(browser: Browser, url: string) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
    locale: 'de-DE',
    timezoneId: 'Europe/Berlin',
  });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await page.clock.setFixedTime(new Date('2026-12-14T16:30:00+01:00'));
    await page.goto(url);
    const row = (id: string) => page.locator('[data-id="' + id + '"] input').first();
    const saved = () => page.evaluate(() => JSON.parse(localStorage.zfb2_done_v2));
    const confirm = page.locator('#confirmAction');
    const mode = (m: string) => page.locator('[data-mode=' + m + ']').click();
    await page.locator('.t').first().press('Enter');
    assert.ok(await page.locator('#clearCategory:focus').count());
    assert.ok((await page.locator('#q').boundingBox())!.y >= 0);
    await page.locator('#q').fill('Datenbanken');
    assert.match(await page.locator('.empty').innerText(), /Physik/);
    await page.locator('#clearCategory').click();
    assert.equal(await page.locator('#q').inputValue(), 'Datenbanken');
    await page.locator('#q').fill('');
    await row('p2610').focus();
    await page
      .locator('[data-id=p1301]')
      .evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 6));
    await page.keyboard.press('Shift+Tab');
    await page.waitForFunction(
      () =>
        document.querySelector('.r')!.getBoundingClientRect().top >=
        document.querySelector('.sh')!.getBoundingClientRect().bottom,
    );
    await mode('all');
    await row('i1206').press('Space');
    await mode('plan');
    await row('i1605').press('Space');
    assert.equal(await page.locator('dialog :focus').innerText(), 'Abbrechen');
    await page.keyboard.press('Escape');
    assert.deepEqual(await saved(), ['i1206']);
    assert.equal(await row('i1605').isChecked(), false);
    await row('i1605').press('Space');
    await confirm.click();
    await page.waitForFunction(() => localStorage.zfb2_done_v2 === '["i1605"]');
    await page.locator('#tools summary').click();
    await page.locator('#bDemo').click();
    await page.keyboard.press('Escape');
    assert.deepEqual(await saved(), ['i1605']);
    await page.evaluate(() => {
      localStorage.zfb2_mode = 'all';
      localStorage.zfb2_done_v2 = '["i1605","i1206"]';
    });
    await page.reload();
    assert.equal(await page.locator('[data-mode=plan]').getAttribute('aria-pressed'), 'true');
    await mode('all');
    assert.equal(await row('i1605').isChecked(), false);
    assert.equal(await row('i1206').isChecked(), false);
    await row('i1206').press('Space');
    await page.keyboard.press('Escape');
    assert.deepEqual(await saved(), ['i1605', 'i1206']);
    await row('i1605').press('Space');
    await confirm.click();
    assert.deepEqual(await saved(), ['i1605']);
    assert.equal(await row('i1605').isChecked(), true);
    const { plan } = loadData();
    await page.evaluate(
      (plan) => {
        localStorage.zfb2_mode = 'all';
        localStorage.zfb2_done_v2 = JSON.stringify(plan);
      },
      [...plan.filter((id) => id !== 'i1605'), 'B.Inf.1201'],
    );
    await page.reload();
    await mode('all');
    assert.match(await page.locator('.pending').innerText(), /Datenbanken/);
    assert.equal(await page.locator('.hero.complete').count(), 0);
    await page.locator('.pending button').click();
    assert.ok(await row('i1605').evaluate((el) => document.activeElement === el));
    await row('i1605').press('Space');
    await page.locator('.hero.complete').waitFor();
    await mode('plan');
    await page.locator('[data-st=open]').click();
    assert.match(await page.locator('.empty').innerText(), /Alle 30 Module/);
    await page.locator('.empty button').click();
    await page.evaluate(() => {
      const appointments = Array.from({ length: 80 }, (_, i) => ({
        id: String(i),
        moduleId: null,
        title: 'Termin ' + i,
        kind: 'Termin',
        date: i < 12 ? '' : '2026-12-14',
        time: i === 12 ? '16:35' : '17:00',
        done: false,
        ...(i === 0 ? { altDate: '2026-12-14', altTime: '16:32' } : {}),
      }));
      localStorage.zfb2_schedule_v1 = JSON.stringify({
        semester: { start: '2026-10-01', end: '2027-03-31' },
        appointments,
      });
    });
    await page.reload();
    await page.locator('#scheduleLink').tap();
    await page.locator('#undatedToggle').waitFor();
    assert.equal(await page.locator('#undated .appointment:visible').count(), 1);
    assert.match(await page.locator('#undated').innerText(), /In 2 Min/);
    await page.locator('#undatedToggle').tap();
    await page.locator('#upcoming').evaluate((el) => el.scrollIntoView());
    const first = page.locator('#upcoming input').first();
    const y = (await first.boundingBox())!.y;
    await first.tap();
    assert.ok(Math.abs((await first.boundingBox())!.y - y) < 5);
    assert.equal(
      await page.locator(':focus').evaluate((el) => el.closest('li')?.dataset.entry),
      '13',
    );
    await page.clock.setFixedTime(new Date('2026-12-14T16:36:00+01:00'));
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    assert.equal(
      await page.locator(':focus').evaluate((el) => el.closest('li')?.dataset.entry),
      '13',
    );
    assert.equal(await page.locator('#undatedToggle').getAttribute('aria-expanded'), 'true');
    await page.emulateMedia({ media: 'print' });
    assert.equal(await page.locator('.appointment-remaining:visible').count(), 0);
    assert.equal(await page.locator('.appointment-check:visible').count(), 0);
    await page.emulateMedia({ media: 'screen' });
    await page.locator('#studyLink').tap();
    await page.locator('#modules').waitFor();
    await page.evaluate(() => {
      const original = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (key === 'zfb2_done_v2') throw Error('test');
        original.call(this, key, value);
      };
    });
    await row('p1301').press('Space');
    await page.locator('#progressWarning').waitFor();
    await page.locator('#scheduleLink').tap();
    const download = page.waitForEvent('download');
    await page.locator('#saveProgress').tap();
    await download;
    assert.ok(await page.locator('#progressWarning').isVisible());
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}
