import { data } from 'virtual:study-data';
import { progress } from './domain/progress';
import { createStore } from './state/store';
import { connectBackup, ignoredIdsLabel } from './ui/backupControls';
import { createChecklist } from './ui/checklist';
import { confirmAction } from './ui/confirm';
import { burst } from './ui/confetti';
import { element, get } from './ui/dom';
import { connectForecast } from './ui/forecast';
import { createHero } from './ui/hero';
import { createModuleList } from './ui/moduleList';
import { connectMotion, reveal } from './ui/motion';
import { formatProgressReport } from './ui/progressReport';
import { connectTheme } from './ui/theme';
import { createTiles } from './ui/tiles';
import { createToast } from './ui/toast';
import { connectToolbar } from './ui/toolbar';
import { connectSchedule } from './ui/schedule';
import './styles/tokens.css';
import './styles/base.css';
import './styles/layout.css';
import './styles/components.css';
import './styles/hero.css';
import './styles/tiles.css';
import './styles/module-list.css';
import './styles/module-row.css';
import './styles/feedback.css';
import './styles/motion.css';
import './styles/schedule.css';
import './styles/forecast.css';
import './styles/timeline.css';
import './styles/schedule-dialogs.css';
import './styles/module-picker.css';
import './styles/celebration.css';
import './styles/print.css';

const storage = () => localStorage;
const store = createStore(data, storage);
const toast = createToast(get('#toast'));
const printReport = get('#printReport');
connectTheme(storage, toast);
connectBackup(store, toast);
const summary = get('#dyn');
const listRoot = get('#list');
const panel = get('#modules');
const scope = get('.scope');
const clearCategory = get('#clearCategory');
function goToModules(id?: string) {
  if (id) {
    store.setFilter({ category: null, query: '', status: 'all' });
    const input = listRoot.querySelector<HTMLInputElement>(`[data-id="${CSS.escape(id)}"] input`);
    if (input) {
      input.focus({ preventScroll: true });
      input.scrollIntoView({ block: 'center' });
      return;
    }
  }
  (scope.hidden ? panel : clearCategory).focus({ preventScroll: true });
  panel.scrollIntoView({ behavior: animationRunning() ? 'smooth' : 'instant', block: 'start' });
}
clearCategory.addEventListener('click', () => {
  store.setFilter({ category: null });
  panel.focus({ preventScroll: true });
});
const celebrate = () => {
  burst(data.categories.reduce((total, c) => total + c.required, 0));
};
const hero = createHero(data, summary, goToModules, celebrate);
const animationRunning = connectMotion(hero.node);
const tiles = createTiles(data, summary, (id) => {
  const category = store.get().filter.category === id ? null : id;
  store.setFilter({ category });
  if (category) goToModules();
});
const checklist = createChecklist(data, summary);
const list = createModuleList(
  data,
  listRoot,
  async (id, exclusive) => {
    const state = store.get();
    const before = progress(data, state);
    const module = data.modules.find((m) => m.id === id)!;
    const choice = before.choices.find((c) => c.group === module.group);
    const other = choice?.saved.filter((m) => m.id !== id) ?? [];
    if (
      other.length &&
      (choice?.conflict ||
        state.mode === 'plan' ||
        other.some((m) => !listRoot.querySelector(`[data-id="${CSS.escape(m.id)}"]`))) &&
      (exclusive || !state.done.has(id))
    ) {
      list.sync(state, before);
      if (
        !(await confirmAction(
          choice?.conflict ? 'Mehrfachwahl auflösen?' : 'Auswahl wechseln?',
          choice?.conflict
            ? `Nur ${module.code} auswählen und den Haken bei ${other.map((m) => m.code).join(' und ')} entfernen?`
            : `${other[0].code} durch ${module.code} ersetzen? Du kannst in dieser Gruppe nur ein Modul wählen.`,
          choice?.conflict ? 'Nur dieses Modul wählen' : 'Auswahl ersetzen',
        ))
      )
        return;
    }
    if (exclusive) store.choose(id);
    else store.toggle(id);
    if (document.documentElement.dataset.motion !== 'off') list.highlight(id);
    const after = progress(data, store.get());
    if (!before.complete && after.complete) {
      toast(`Geschafft! Alle ${before.total.required} C und Anforderungen erfüllt.`);
      celebrate();
    } else if (before.total.remaining && !after.total.remaining)
      toast('Credit-Ziel erreicht · Checkliste prüfen');
  },
  store.clearGroup,
  store.setFilter,
);
const toolbar = connectToolbar(data, store, toast, celebrate);
connectSchedule(data, store, toast, storage);
connectForecast(data, store);

get('footer').append(data.meta.source, element('br'), data.meta.planNote);

function render(state: ReturnType<typeof store.get>, previous?: typeof state) {
  if (previous && state.schedule !== previous.schedule && state.done === previous.done) return;
  const status = progress(data, state);
  hero.update(status, state.mode === 'plan');
  const activeCategory = data.categories.find((c) => c.id === state.filter.category);
  scope.hidden = !activeCategory;
  get('#scopeLabel').textContent = activeCategory
    ? `${activeCategory.symbol} ${activeCategory.name}`
    : '';
  tiles(status, state.filter.category);
  checklist(status);
  toolbar(state);
  printReport.textContent = formatProgressReport(data, state, status);
  if (
    !previous ||
    state.mode !== previous.mode ||
    state.filter !== previous.filter ||
    (state.done !== previous.done && state.filter.status !== 'all')
  ) {
    list.render(state, status, !previous);
    if (
      previous &&
      (previous.mode !== state.mode ||
        previous.filter.category !== state.filter.category ||
        previous.filter.status !== state.filter.status)
    )
      reveal(listRoot);
  } else {
    list.sync(state, status);
  }
}

render(store.get());
store.subscribe(render);
if (store.unknown) toast(ignoredIdsLabel(store.unknown));
