// Renders the filtered sections and owns each module row and its selection control.
import { visibleModules } from '../domain/filter';
import type { Progress } from '../domain/progress';
import type { Data, Filter } from '../domain/types';
import type { State } from '../state/store';
import { color, element } from './dom';
import { createRow, type ModuleRow } from './moduleRow';
import { creditLabel, remainingLabel } from './progressText';

export function createModuleList(
  data: Data,
  root: HTMLElement,
  select: (id: string, exclusive: boolean) => void,
  clear: (group: string) => void,
  setFilter: (filter: Partial<Filter>) => void,
) {
  const rows: ModuleRow[] = [];
  let animation: number;
  root.addEventListener('focusin', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement) || !target.matches(':focus-visible')) return;
    requestAnimationFrame(() => {
      if (document.activeElement !== target) return;
      const header = target.closest('.sec')?.querySelector('.sh');
      if (!header) return;
      const row = target.closest('.r') ?? target;
      const top = row.getBoundingClientRect().top;
      const min = header.getBoundingClientRect().bottom + 8;
      if (top < min) window.scrollBy(0, top - min);
      else if (top >= innerHeight) row.scrollIntoView({ block: 'nearest' });
    });
  });

  function emptyState({ filter, mode }: State) {
    const category = data.categories.find((c) => c.id === filter.category);
    const suffix = category ? ' in ' + category.name : '';
    const query = filter.query.trim();
    const node = element('div', 'empty');
    let message = 'Keine offenen Treffer in dieser Auswahl.';
    let action = 'Filter zurücksetzen';
    let reset: Partial<Filter> = { category: null, status: 'all', query: '' };
    if (query) {
      message = `Kein Treffer für „${query}“${suffix}.`;
      action = 'Suche leeren';
      reset = { query: '' };
    } else if (filter.status === 'done') {
      message = category ? `Noch kein Modul${suffix} abgehakt.` : 'Noch kein Modul abgehakt.';
      action = 'Alle Module anzeigen';
      reset = { status: 'all' };
    } else if (category) {
      message = 'Keine offenen Module' + suffix + '.';
      action = 'Alle Bereiche anzeigen';
      reset = { category: null };
    } else if (mode === 'plan') {
      message = `Alle ${data.plan.length} Module in Vincents Plan sind abgehakt.`;
      action = 'Alle Module anzeigen';
      reset = { status: 'all' };
    }
    const text = element('b', '', message);
    text.setAttribute('role', 'status');
    const button = element('button', 'btn', action);
    button.addEventListener('click', () => setFilter(reset));
    node.append(text, button);
    return node;
  }

  const headings = new Map<
    string,
    { header: HTMLElement; text: HTMLElement; bar: HTMLProgressElement }
  >();
  const groupCounts: {
    category: string;
    group: string;
    text: HTMLElement;
    reset: HTMLButtonElement | null;
    conflict: HTMLElement | null;
  }[] = [];

  function sync(state: State, progress: Progress) {
    for (const [id, { header, text, bar }] of headings) {
      const category = progress.categories[id];
      const label = `${creditLabel(category)} · ${remainingLabel(category)}`;
      if (text.textContent !== label) text.textContent = label;
      header.classList.toggle('complete', category.remaining === 0);
      bar.max = category.required;
      bar.value = category.capped;
    }
    for (const { category, group, text, reset, conflict } of groupCounts) {
      const { credits, completedModules, targetModules, availability } =
        progress.groups[category][group];
      const label = `${creditLabel(credits)} · ${completedModules} / ${targetModules} Module${availability ? ' (verfügbar)' : ''}`;
      if (text.textContent !== label) text.textContent = label;
      if (reset) reset.disabled = completedModules === 0;
      if (conflict) {
        const choice = progress.choices.find((c) => c.group === group)!;
        const other = choice.saved.filter((m) => !data.plan.includes(m.id));
        conflict.hidden = !choice.conflict && (state.mode === 'all' || !other.length);
        if (!conflict.hidden)
          conflict.textContent = choice.conflict
            ? `Mehrere Haken gespeichert: ${choice.saved.map((m) => m.code).join(', ')}. Unter „Alle Optionen“ eine Option wählen oder die Auswahl aufheben.`
            : `Unter „Alle Optionen“ ist ${other[0].code} (${other[0].credits[category]} C) gewählt. Dieser Haken zählt nur dort.`;
      }
    }
    // A conflicting save has no winner. Leave all radios selectable until the user decides.
    const unresolved = new Set(
      progress.choices.filter((c) => c.conflict).flatMap((c) => c.saved.map((m) => m.id)),
    );
    for (const { row, id, input, radioName } of rows) {
      const checked = state.done.has(id) && (!radioName || !unresolved.has(id));
      input.checked = checked;
      row.classList.toggle('d', checked);
    }
  }

  function render(state: State, progress: Progress, animate: boolean) {
    const focused = root.contains(document.activeElement);
    const lastIndex = rows.findIndex(({ input }) => input === document.activeElement);
    const previous = rows[lastIndex];
    rows.length = 0;
    groupCounts.length = 0;
    headings.clear();
    const visible = visibleModules(data, state, state.filter);
    const sections = data.categories.flatMap((category) => {
      const matches = visible.filter((module) => module.credits[category.id]);
      if (!matches.length || (state.filter.category && state.filter.category !== category.id))
        return [];
      const section = color(element('section', 'sec'), category.colorToken);
      section.dataset.category = category.id;
      section.dataset.band = category.band;
      const header = element('div', 'sh');
      header.style.setProperty('--i', String(rows.length));
      const title = element('h2', '', `${category.symbol} ${category.name}`);
      const text = element('span', 'section-count');
      text.setAttribute('aria-live', 'polite');
      const bar = element('progress', 'section-progress');
      bar.setAttribute('aria-label', `Fortschritt ${category.name}`);
      header.append(title, text, bar);
      headings.set(category.id, { header, text, bar });
      section.append(header);
      for (const group of data.groups) {
        const modules = matches.filter((module) => module.group === group.id);
        if (!modules.length) continue;
        const label = group.labels[state.mode];
        const fieldset = element('fieldset', 'module-group');
        fieldset.append(element('legend', 'sr-only', label));
        const heading = element('div', 'gl', label);
        const text = element('em', 'group-count');
        text.setAttribute('aria-live', 'polite');
        heading.append(text);

        const radioName =
          state.mode === 'all' && group.exclusive ? `choice-${category.id}-${group.id}` : null;
        const reset = radioName ? element('button', 'btn group-reset', 'Auswahl aufheben') : null;
        const conflict = group.exclusive ? element('p', 'group-conflict') : null;
        if (reset) {
          reset.type = 'button';
          reset.setAttribute('aria-label', `Auswahl aufheben: ${label}`);
          reset.addEventListener('click', () => {
            clear(group.id);
            if (!root.contains(document.activeElement)) {
              fieldset.querySelector('input')?.focus({ preventScroll: true });
            }
          });
          heading.append(reset);
        }
        fieldset.append(heading);
        if (conflict) fieldset.append(conflict);
        section.append(fieldset);
        groupCounts.push({ category: category.id, group: group.id, text, reset, conflict });

        for (const module of modules) {
          const row = createRow(module, category, radioName, select);
          row.row.style.setProperty('--i', String(rows.length + 1));
          rows.push(row);
          fieldset.append(row.row);
        }
      }
      return section;
    });
    const subjects = sections.filter((section) => section.dataset.band === 'subjects');
    const professional = sections.filter((section) => section.dataset.band !== 'subjects');
    const group = element('div', 'module-professional');
    group.append(...professional);
    root.replaceChildren(
      ...(sections.length
        ? [...subjects, ...(professional.length ? [group] : [])]
        : [emptyState(state)]),
    );
    root.classList.toggle('enter', animate);
    window.clearTimeout(animation);
    if (animate) animation = window.setTimeout(() => root.classList.remove('enter'), 400);
    sync(state, progress);
    if (focused) {
      const same = rows.find(
        ({ id, category }) => id === previous?.id && category === previous.category,
      );
      const nearby = rows[Math.max(0, Math.min(lastIndex, rows.length - 1))];
      (same?.input ?? nearby?.input ?? root.querySelector('button') ?? root).focus({
        preventScroll: true,
      });
    }
  }

  function highlight(id: string) {
    for (const { row, id: rowId } of rows) {
      if (rowId !== id) continue;
      row.classList.remove('pop');
      void row.offsetWidth;
      row.classList.add('pop');
    }
  }

  return { render, sync, highlight };
}
