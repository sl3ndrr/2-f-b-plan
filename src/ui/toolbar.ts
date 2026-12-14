// Wires the existing mode, filter and action controls to the store and status region.
import { progress } from '../domain/progress';
import type { Data, Mode, Status } from '../domain/types';
import type { State, Store } from '../state/store';
import { confirmAction } from './confirm';
import { get } from './dom';
import { formatProgressReport } from './progressReport';

export function connectToolbar(
  data: Data,
  store: Store,
  toast: (message: string) => void,
  celebrate: () => void,
) {
  const modes = Array.from(document.querySelectorAll<HTMLButtonElement>('#mode button'));
  const statuses = Array.from(document.querySelectorAll<HTMLButtonElement>('#seg button'));
  for (const button of modes) {
    button.addEventListener('click', () => {
      const mode = button.dataset.mode as Mode;
      if (mode === store.get().mode) return;
      store.setMode(mode);
      const { outside } = progress(data, store.get());
      toast(
        !get('#schedule').hidden
          ? mode === 'all'
            ? 'Terminformular · alle offenen Module'
            : 'Terminformular · offene Planmodule'
          : mode === 'all'
            ? 'Alle Optionen sichtbar'
            : outside
              ? `Vincents Plan · ${outside} C außerhalb des Plans`
              : 'Vincents Plan sichtbar',
      );
    });
  }
  for (const button of statuses) {
    button.addEventListener('click', () =>
      store.setFilter({ status: button.dataset.st as Status }),
    );
  }
  const query = get<HTMLInputElement>('#q');
  query.addEventListener('input', () => store.setFilter({ query: query.value }));

  const tools = get<HTMLDetailsElement>('#tools');
  const summary = get('#tools summary');
  function closeTools() {
    tools.open = false;
    summary.focus();
  }

  document.addEventListener('click', (event) => {
    if (!tools.open || !(event.target instanceof Element)) return;
    if (!tools.contains(event.target)) tools.open = false;
    else if (event.target.closest('button')) closeTools();
  });
  tools.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeTools();
  });
  tools.addEventListener('focusout', (event) => {
    if (event.relatedTarget instanceof Node && !tools.contains(event.relatedTarget))
      tools.open = false;
  });
  window.addEventListener('hashchange', () => {
    tools.open = false;
  });

  get('#bDemo').addEventListener('click', async () => {
    closeTools();
    const { done } = store.get();
    const outside = [...done].filter((id) => !data.plan.includes(id)).length;
    if (!outside && done.size === data.plan.length) {
      toast('Keine Änderung');
      return;
    }
    const message = outside
      ? outside === 1
        ? '1 Haken außerhalb des Plans wird entfernt.'
        : `${outside} Haken außerhalb des Plans werden entfernt.`
      : 'Die vorhandenen Planhaken bleiben gesetzt.';
    if (!(await confirmAction(`${data.plan.length} Planmodule abhaken?`, message, 'Plan abhaken')))
      return;
    const alreadyComplete = progress(data, store.get()).complete;
    store.fillPlan();
    toast(store.get().doneSaved ? 'Plan komplett abgehakt' : 'Plan nur für diese Sitzung abgehakt');
    if (!alreadyComplete && progress(data, store.get()).complete) celebrate();
  });

  get('#bReset').addEventListener('click', async () => {
    closeTools();
    if (!store.get().done.size) {
      toast('Keine Änderung');
      return;
    }
    if (
      !(await confirmAction(
        'Alle Modulhaken löschen?',
        'Termine, Semester und Ansicht bleiben.',
        'Modulhaken löschen',
      ))
    )
      return;
    store.reset();
    toast(
      store.get().doneSaved
        ? 'Alle Modulhaken entfernt'
        : 'Modulhaken nur für diese Sitzung entfernt',
    );
  });

  get('#bCopy').addEventListener('click', async () => {
    const state = store.get();
    const text = formatProgressReport(data, state, progress(data, state));
    try {
      await navigator.clipboard.writeText(text);
      toast('In die Zwischenablage kopiert');
    } catch {
      toast('Kopieren nicht möglich');
    }
  });

  return (state: State) => {
    if (query.value !== state.filter.query) query.value = state.filter.query;
    for (const button of [...modes, ...statuses]) {
      const active =
        button.dataset.mode === state.mode || button.dataset.st === state.filter.status;
      button.classList.toggle('on', active);
      button.setAttribute('aria-pressed', String(active));
    }
  };
}
