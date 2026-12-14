// Renders total progress, category legend and oscilloscope into the status card.
import type { Progress } from '../domain/progress';
import type { Data } from '../domain/types';
import { color, element } from './dom';
import { createOscilloscope } from './oscilloscope';

export function createHero(
  data: Data,
  parent: HTMLElement,
  jump: (id?: string) => void,
  celebrate: () => void,
) {
  const hero = element('section', 'hero');
  hero.setAttribute('aria-label', 'Gesamtfortschritt');
  const header = element('div', 'hh');
  const big = element('div', 'big');
  const count = element('span', '', '0');
  const target = element('small');
  big.append(count, target);
  const status = element('div', 'hr');
  const live = element('span', 'sr-only');
  live.setAttribute('role', 'status');
  header.append(live);
  header.append(big, status);

  const wave = createOscilloscope();
  const stack = element('div', 'stack');
  stack.setAttribute('aria-hidden', 'true');
  const legend = element('div', 'leg');
  const parts = data.categories.map(({ id, name, colorToken }) => {
    const segment = color(element('i'), colorToken);
    const label = color(element('span'), colorToken);
    const value = element('b');
    label.append(element('s'), name + ' ', value);
    stack.append(segment);
    legend.append(label);
    return { id, segment, value };
  });
  const outside = element('p', 'outside-plan');
  const pending = element('div', 'pending');
  const shortcut = element('button', 'study-link shortcut', 'Zur Modulliste');
  shortcut.addEventListener('click', () => jump());
  const replay = element('button', 'study-link replay', 'Noch einmal feiern');
  replay.addEventListener('click', celebrate);
  hero.append(header, wave.node, stack, legend, outside, pending, replay, shortcut);
  parent.append(hero);

  function update(progress: Progress, plan: boolean) {
    const { categories, total, choices, mandatory, complete } = progress;
    hero.classList.toggle('complete', complete);
    outside.hidden = !plan || !progress.outside;
    outside.textContent =
      progress.outside + ' C außerhalb des Plans · sichtbar unter „Alle Optionen“';
    const tasks = choices
      .filter((c) => c.conflict || (!total.remaining && !c.fulfilled))
      .map((c) => ({
        text: c.name + (c.conflict ? ' · Mehrfachwahl prüfen' : ' noch offen'),
        id: c.target,
      }));
    if (!total.remaining && mandatory.length)
      tasks.push({
        text:
          mandatory.length === 1
            ? '1 Pflichtmodul offen'
            : mandatory.length + ' Pflichtmodule offen',
        id: mandatory[0].id,
      });
    pending.replaceChildren(
      ...tasks.map(({ text, id }) => {
        const link = element('button', 'study-link', text);
        link.addEventListener('click', () => jump(id));
        return link;
      }),
    );
    const detail = total.remaining
      ? `noch ${total.remaining} C offen`
      : complete
        ? 'Checkliste erfüllt'
        : 'Credit-Ziel erreicht';
    const announcement = `Gesamt: ${total.capped} / ${total.required} C, ${detail}`;
    if (live.textContent !== announcement) {
      count.textContent = String(total.capped);
      target.textContent = `/ ${total.required} C`;
      status.replaceChildren(`${total.percent}\u00a0% kompiliert`, element('br'), detail);
      live.textContent = announcement;
    }
    for (const { id, segment, value } of parts) {
      segment.style.setProperty('--progress', `${(categories[id].capped / total.required) * 100}%`);
      value.textContent = String(categories[id].capped);
    }
    const ratio = (id: string) => categories[id].capped / categories[id].required;
    wave.update(ratio('phy'), ratio('inf'));
  }

  return { node: hero, update };
}
