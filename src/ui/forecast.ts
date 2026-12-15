import { studyForecast } from '../domain/forecast';
import type { Data } from '../domain/types';
import type { Store } from '../state/store';
import { element, get } from './dom';
import { createDisclosure } from './motion';
import { creditLabel, remainingLabel } from './progressText';
import { createCategoryTile } from './tiles';

export function connectForecast(data: Data, store: Store) {
  const toggle = get<HTMLInputElement>('#showForecast');
  const root = get('#studyForecast');
  toggle.checked = false;
  const body = element('div');
  const panel = element('div', 'forecast-panel');
  body.append(panel);
  const setOpen = createDisclosure(root, body, false);

  const header = element('div', 'forecast-header');
  const heading = element('h2', '', 'Studienprognose');
  const explanation = element('p', 'forecast-note');
  const total = element('p', 'forecast-total');
  const credits = element('strong');
  const detail = element('span', 'forecast-note');
  total.append(credits, detail);
  header.append(heading, total);

  const grid = element('div', 'forecast-categories');
  const tiles = data.categories.map((category) => createCategoryTile(category));
  grid.append(...tiles.map(({ node }) => node));
  panel.append(header, explanation, grid);

  function render(state: ReturnType<Store['get']>) {
    const { status, additional } = studyForecast(data, state, state.schedule.appointments);
    const mode = state.mode === 'plan' ? 'Vincents Plan' : 'Alle Optionen';
    const assumption =
      additional === 1
        ? '1 zusätzliches Modul mit verknüpftem Termin als bestanden angenommen.'
        : `${additional} zusätzliche Module mit verknüpftem Termin als bestanden angenommen.`;
    explanation.textContent = `${mode} · ${additional ? assumption : 'Keine zusätzlichen Module mit verknüpftem Termin für diese Ansicht. Angezeigt wird der aktuelle Studienfortschritt.'}`;
    credits.textContent = `Gesamt ${creditLabel(status.total)}`;
    const remaining = status.total.remaining
      ? remainingLabel(status.total)
      : 'Credit-Ziel erreicht';
    detail.textContent = `${status.total.percent}\u00a0% · ${remaining}`;
    for (const { id, update } of tiles) update(status.categories[id]);
  }

  toggle.addEventListener('change', () => {
    if (toggle.checked) render(store.get());
    setOpen(toggle.checked);
  });
  store.subscribe((state, previous) => {
    if (
      toggle.checked &&
      (state.mode !== previous.mode ||
        state.done !== previous.done ||
        state.schedule !== previous.schedule)
    ) {
      render(state);
    }
  });
}
