// Owns the category tiles and reports category filter changes.
import type { CreditProgress, Progress } from '../domain/progress';
import type { Category, Data } from '../domain/types';
import { color, element } from './dom';
import { creditLabel, remainingLabel } from './progressText';

const bands = [
  { id: 'subjects', label: 'Fachstudium', className: 'band' },
  { id: 'professional', label: 'Professionalisierung', className: 'band prof' },
  { id: 'thesis', label: '', className: 'band full' },
] as const;

export function createCategoryTile(category: Category, choose?: (id: string) => void) {
  const { id, name, symbol, tileDescription, colorToken, required } = category;
  const button = choose ? element('button', 't') : undefined;
  const node = color(button ?? element('article', 't'), colorToken);
  const heading = element('span', 'th2');
  const icon = element('u', '', symbol);
  icon.setAttribute('aria-hidden', 'true');
  heading.append(icon, element('b', '', name));
  node.append(heading);
  if (button && choose) {
    button.type = 'button';
    heading.append(element('em', '', `${required} C`));
    button.append(element('small', '', tileDescription));
    button.addEventListener('click', () => choose(id));
  }
  const bar = element('span', 'bar');
  const fill = element('i');
  bar.append(fill);
  const numbers = element('span', 'tn');
  const credits = element('span');
  const percent = element('span');
  const remaining = element('span', 'tile-remaining');
  numbers.append(credits, percent);
  node.append(bar, numbers, remaining);

  function update(status: CreditProgress, selected = false) {
    credits.textContent = creditLabel(status);
    remaining.textContent = remainingLabel(status);
    percent.textContent = `${status.percent}\u00a0%`;
    fill.style.setProperty('--progress', `${status.percent}%`);
    if (button) {
      button.setAttribute(
        'aria-label',
        `${name}: ${credits.textContent}, ${status.percent} %, ${remaining.textContent}`,
      );
      button.classList.toggle('on', selected);
      button.setAttribute('aria-pressed', String(selected));
    }
  }
  return { node, id, update };
}

export function createTiles(data: Data, parent: HTMLElement, choose: (id: string) => void) {
  const root = element('div', 'sch');
  const sections = bands.map(({ id, label, className }) => {
    const band = element('div', className);
    const subtotal = element('b');
    if (label) {
      const heading = element('h2', '', label);
      heading.append(subtotal);
      band.append(heading);
    }
    const rows = element('div', 'row2');
    const tiles = data.categories
      .filter(({ band }) => band === id)
      .map((category) => createCategoryTile(category, choose));
    rows.append(...tiles.map(({ node }) => node));
    band.append(rows);
    root.append(band);
    return { subtotal, tiles };
  });
  parent.append(root);

  return ({ categories }: Progress, selected: string | null) => {
    for (const { subtotal, tiles } of sections) {
      let earned = 0;
      let required = 0;
      for (const { id, update } of tiles) {
        const status = categories[id];
        update(status, selected === id);
        earned += status.capped;
        required += status.required;
      }
      subtotal.textContent = `${earned} / ${required} C`;
    }
  };
}
