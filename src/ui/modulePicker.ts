import type { Data, Mode, Module, Selection } from '../domain/types';
import { color, element } from './dom';
import { reveal } from './motion';

const normalize = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\p{M}\s.·_-]/gu, '');

export function modulePicker(
  dialog: HTMLDialogElement,
  form: HTMLFormElement,
  data: Data,
  selection: Selection,
  current: string | null,
) {
  let mode: Mode = selection.mode;
  const planned = new Set(data.plan);
  const wrapper = element('div', 'schedule-dialog-date-group');
  const label = element('label', 'schedule-dialog-label', 'Modul');
  const control = element('button', 'picker-trigger');
  control.type = 'button';
  control.id = label.htmlFor = 'module-select';
  control.setAttribute('aria-labelledby', 'module-label module-select');
  label.id = 'module-label';
  control.setAttribute('aria-expanded', 'false');
  control.value = current ?? '';
  const hint = element('p', 'schedule-dialog-hint');
  hint.id = 'module-hint';
  control.setAttribute('aria-describedby', hint.id);
  wrapper.append(label, control, hint);

  const picker = element('div', 'module-picker');
  const top = element('div', 'picker-top');
  const heading = element('h2', 'schedule-dialog-title', 'Modul auswählen');
  heading.id = 'picker-title';
  const back = element('button', 'btn', 'Zurück');
  back.type = 'button';
  top.append(heading, back);
  const modes = element('div', 'seg picker-modes');
  const plan = element('button', '', 'Vincents Plan');
  const all = element('button', '', 'Alle Optionen');
  modes.append(plan, all);
  const search = element('input');
  search.type = 'search';
  search.placeholder = 'Titel, Modulcode oder Stichwort';
  search.setAttribute('aria-label', 'Module durchsuchen');
  search.autocomplete = 'off';
  const subject = element('select');
  subject.setAttribute('aria-label', 'Fachbereich');
  subject.add(new Option('Alle Bereiche', ''));
  const subjectName = (name: string) => name.replace(/^Fach [AB]: /, '');
  for (const category of data.categories)
    subject.add(new Option(subjectName(category.name), category.id));
  const filters = element('div', 'schedule-dialog-field picker-filters');
  filters.append(search, subject);
  const count = element('p', 'schedule-dialog-hint');
  count.setAttribute('role', 'status');
  const results = element('div', 'picker-results');
  const none = element('button', 'picker-none', 'Ohne Modul');
  none.type = 'button';
  const footer = element('div', 'picker-footer');
  footer.append(count, none);
  picker.append(top, modes, filters, results, footer);

  function available(m: Module) {
    return !selection.done.has(m.id) && (mode === 'all' || planned.has(m.id));
  }
  function update() {
    const m = data.modules.find((m) => m.id === control.value);
    const total = data.modules.filter(available).length;
    const source = mode === 'plan' ? 'Vincents Plan' : 'Alle Optionen';
    hint.textContent = source + ' · ' + total + (total === 1 ? ' offenes Modul' : ' offene Module');
    control.replaceChildren();
    if (m) {
      const title = element('span');
      title.append(element('b', '', m.title), element('small', 'mono', m.code));
      control.append(title);
      if (!available(m))
        hint.textContent =
          'Bisherige Verknüpfung · ' +
          (selection.done.has(m.id) ? 'bereits absolviert' : 'außerhalb des Plans');
    } else control.append(element('span', '', 'Ohne Modul'));
  }

  function render() {
    for (const button of [plan, all]) {
      const active = button === (mode === 'plan' ? plan : all);
      button.classList.toggle('on', active);
      button.setAttribute('aria-pressed', String(active));
    }
    const words = search.value.trim().split(/\s+/).map(normalize);
    const matches = data.modules.filter((m) => {
      if (!available(m) || (subject.value && !m.credits[subject.value])) return false;
      const source = normalize([m.code, m.title, m.note ?? ''].join(' '));
      return words.every((w) => source.includes(w));
    });
    count.textContent =
      matches.length + (matches.length === 1 ? ' offenes Modul' : ' offene Module');
    results.replaceChildren();
    for (const category of data.categories) {
      // A shared module appears once in the full list and under either relevant subject filter.
      const items = matches.filter(
        (m) => (subject.value || Object.keys(m.credits)[0]) === category.id,
      );
      if (!items.length) continue;
      const section = color(element('section'), category.colorToken);
      const title = element('h3', 'mono', category.symbol + ' ' + subjectName(category.name));
      title.append(element('span', '', String(items.length)));
      section.append(title);
      for (const module of items) {
        const row = element('button', 'picker-row');
        row.type = 'button';
        row.dataset.module = module.id;
        row.setAttribute('aria-pressed', String(module.id === control.value));
        const name = element('span');
        name.append(element('b', '', module.title), element('small', 'mono', module.code));
        const credits = Object.values(module.credits).reduce((a, b) => a + b, 0);
        const value = element('span', 'mono', credits + ' C');
        row.append(name, value);
        row.addEventListener('click', () => choose(module.id));
        section.append(row);
      }
      results.append(section);
    }
    if (!matches.length) {
      const empty = element('div', 'picker-empty');
      const filtered = Boolean(search.value || subject.value);
      empty.append(
        element(
          'b',
          '',
          filtered
            ? 'Keine passenden Module'
            : mode === 'plan'
              ? 'Alle Planmodule sind abgehakt.'
              : 'Alle Module sind abgehakt.',
        ),
      );
      if (filtered || mode === 'plan') {
        const clear = element(
          'button',
          'btn',
          filtered ? 'Filter leeren' : 'Alle Optionen anzeigen',
        );
        clear.addEventListener('click', () => {
          if (!filtered) mode = 'all';
          search.value = subject.value = '';
          render();
          search.focus();
        });
        empty.append(clear);
      }
      results.append(empty);
    }
    results.scrollTop = 0;
  }
  let previousMode = mode;
  function close() {
    picker.remove();
    form.hidden = false;
    dialog.classList.remove('picking');
    dialog.setAttribute('aria-labelledby', 'schedule-dialog-title');
    control.setAttribute('aria-expanded', 'false');
    control.focus();
    reveal(form);
  }
  function choose(id: string) {
    control.value = id;
    update();
    control.dispatchEvent(new Event('change'));
    close();
  }
  function cancel() {
    mode = previousMode;
    close();
  }
  control.addEventListener('click', () => {
    previousMode = mode;
    search.value = subject.value = '';
    form.hidden = true;
    dialog.classList.add('picking');
    dialog.setAttribute('aria-labelledby', heading.id);
    dialog.append(picker);
    control.setAttribute('aria-expanded', 'true');
    render();
    dialog.scrollTop = 0;
    results.querySelector('.picker-row[aria-pressed=true]')?.scrollIntoView({ block: 'center' });
    if (matchMedia('(pointer:coarse)').matches) back.focus({ preventScroll: true });
    else search.focus({ preventScroll: true });
  });
  back.addEventListener('click', cancel);
  dialog.addEventListener('cancel', (e) => {
    if (picker.isConnected) {
      e.preventDefault();
      cancel();
    }
  });
  none.addEventListener('click', () => choose(''));
  plan.addEventListener('click', () => {
    mode = 'plan';
    render();
    reveal(results);
  });
  all.addEventListener('click', () => {
    mode = 'all';
    render();
    reveal(results);
  });
  search.addEventListener('input', render);
  subject.addEventListener('change', () => {
    render();
    reveal(results);
  });
  picker.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    const rows = Array.from(results.querySelectorAll<HTMLButtonElement>('.picker-row'));
    if (e.target === search && e.key === 'Enter') {
      e.preventDefault();
      rows[0]?.click();
      return;
    }
    const index = rows.findIndex((row) => row === e.target);
    if (e.target !== search && index === -1) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const next = index + (e.key === 'ArrowDown' ? 1 : -1);
      (next < 0 ? search : rows[next])?.focus();
    }
  });
  update();
  return { wrapper, control };
}
