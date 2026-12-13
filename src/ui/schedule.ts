import { activeModules } from '../domain/rules';
import { compareAppointments, countdown, localDate, type Appointment } from '../domain/schedule';
import type { Data } from '../domain/types';
import type { Store } from '../state/store';
import { element, get } from './dom';
import { editAppointment, editSemester } from './scheduleDialogs';
import { createTimeline } from './timeline';

const dateFormat = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeZone: 'UTC' });
const weekday = new Intl.DateTimeFormat('de-DE', { weekday: 'short', timeZone: 'UTC' });
const formatDate = (day: string) => dateFormat.format(new Date(day));
const countLabel = (n: number) => (n === 1 ? '1 Termin' : n + ' Termine');

export function connectSchedule(data: Data, store: Store, toast: (message: string) => void) {
  const panel = get('#schedule');
  const dashboard = get('.dashboard');
  const range = get('#semesterRange');
  const add = get('#addAppointment');
  const agenda = get('#agenda');
  const timeline = get('#timeline');
  const badge = get('#upcomingCount');
  const modules = new Map(data.modules.map((m) => [m.id, m]));
  const rows = new Map<string, HTMLElement>();
  const timers = new Map<Appointment, HTMLElement>();
  const titleOf = (a: Appointment) => a.title || modules.get(a.moduleId ?? '')?.title || a.kind;

  function setAppointments(appointments: Appointment[], message: string) {
    store.setSchedule({ ...store.get().schedule, appointments });
    if (store.get().scheduleSaved) toast(message);
  }

  function edit(current: Appointment | null) {
    const { mode, done } = store.get();
    const available = activeModules(data, mode).filter((m) => !done.has(m.id));
    const original = modules.get(current?.moduleId ?? '');
    if (original && !available.includes(original)) available.unshift(original);
    editAppointment(
      current,
      available,
      (appointment) => {
        const others = store.get().schedule.appointments.filter((a) => a.id !== appointment.id);
        setAppointments([...others, appointment], 'Termin gespeichert');
        focusRow(appointment.id);
      },
      (id) => {
        setAppointments(
          store.get().schedule.appointments.filter((a) => a.id !== id),
          'Termin gelöscht',
        );
        add.focus();
      },
    );
  }

  add.addEventListener('click', () => edit(null));
  range.addEventListener('click', () =>
    editSemester(store.get().schedule.semester, (semester) => {
      store.setSchedule({ ...store.get().schedule, semester });
      if (store.get().scheduleSaved) toast('Semester gespeichert');
    }),
  );

  function focusRow(id: string) {
    const row = rows.get(id);
    if (!row) return;
    const group = row.closest('details');
    if (group) group.open = true;
    row.querySelector('button')?.focus({ preventScroll: true });
    row.scrollIntoView({ block: 'nearest' });
  }

  function createRow(a: Appointment, now: Date) {
    const row = element('li', 'appointment');
    const check = element('input');
    check.type = 'checkbox';
    check.checked = a.done;
    check.setAttribute('aria-label', titleOf(a) + ' erledigt');
    check.title = a.done ? 'Termin wieder öffnen' : 'Termin als erledigt markieren';
    check.addEventListener('change', () => {
      const next = store
        .get()
        .schedule.appointments.map((item) =>
          item.id === a.id ? { ...item, done: check.checked } : item,
        );
      setAppointments(next, check.checked ? 'Termin erledigt' : 'Termin wieder offen');
      const target = rows.get(a.id);
      if (target && !target.closest('details:not([open])')) target.querySelector('input')?.focus();
      else target?.closest('details')?.querySelector('summary')?.focus();
    });
    const button = element('button', 'appointment-edit');
    button.title = 'Termin bearbeiten';
    const date = element('time', 'appointment-date mono');
    date.dateTime = a.date + (a.time ? 'T' + a.time : '');
    date.append(
      element('b', '', formatDate(a.date)),
      element(
        'span',
        '',
        weekday.format(new Date(a.date)) + (a.time ? ' · ' + a.time + ' Uhr' : ''),
      ),
    );
    const main = element('span', 'appointment-name');
    const module = modules.get(a.moduleId ?? '');
    const { start, end } = store.get().schedule.semester;
    const meta = [a.kind];
    if (module) meta.push(a.title ? module.title : module.code);
    if (a.date < start || a.date > end) meta.push('Außerhalb des Semesters');
    main.append(element('b', '', titleOf(a)), element('span', '', meta.join(' · ')));
    const remaining = countdown(a, now);
    const timer = element('b', 'appointment-remaining mono', a.done ? 'Erledigt' : remaining.label);
    if (!a.done) {
      timers.set(a, timer);
      timer.dataset.urgency = remaining.past
        ? 'past'
        : remaining.days <= 1
          ? 'soon'
          : remaining.days <= 7
            ? 'week'
            : 'later';
    }
    const arrow = element('span', 'appointment-arrow', '›');
    arrow.setAttribute('aria-hidden', 'true');
    button.append(date, main, timer, arrow, element('span', 'sr-only', 'Termin bearbeiten'));
    button.addEventListener('click', () => edit(a));
    row.append(check, button);
    rows.set(a.id, row);
    return row;
  }

  let renderedDay = '';
  function render(now: Date) {
    const { semester, appointments } = store.get().schedule;
    renderedDay = localDate(now);
    const open = appointments.filter((a) => !a.done);
    const upcoming = open.filter((a) => !countdown(a, now).past);
    badge.textContent = upcoming.length ? String(upcoming.length) : '';
    badge.title = countLabel(upcoming.length) + ' anstehend';
    if (panel.hidden) return;
    upcoming.sort(compareAppointments);
    const dates = formatDate(semester.start) + ' – ' + formatDate(semester.end);
    range.replaceChildren(dates, element('span', '', 'Bearbeiten'));
    range.setAttribute('aria-label', 'Semester bearbeiten, ' + dates);
    get('#scheduleWarning').hidden = store.get().scheduleSaved;
    timeline.replaceChildren(
      createTimeline(
        semester,
        open.map((a) => ({ ...a, title: titleOf(a) })),
        now,
        focusRow,
      ),
    );
    const past = open
      .filter((a) => countdown(a, now).past)
      .sort(compareAppointments)
      .reverse();
    const completed = appointments
      .filter((a) => a.done)
      .sort(compareAppointments)
      .reverse();
    rows.clear();
    timers.clear();
    function list(items: Appointment[]) {
      const ul = element('ul', 'appointment-list');
      ul.append(...items.map((a) => createRow(a, now)));
      return ul;
    }
    function archive(id: string, label: string, items: Appointment[]) {
      const details = element('details', 'appointment-archive');
      details.id = id;
      details.open = !!agenda.querySelector<HTMLDetailsElement>('#' + id)?.open;
      details.append(element('summary', 'mono', label + ' (' + items.length + ')'), list(items));
      return details;
    }
    const heading = element('h2', 'agenda-heading mono', 'Anstehend');
    heading.append(element('span', '', countLabel(upcoming.length)));
    const empty = element('div', 'agenda-empty');
    empty.append(
      element('b', '', appointments.length ? 'Keine anstehenden Termine' : 'Noch keine Termine'),
      element(
        'p',
        '',
        'Mit „Neuer Termin“ kannst du eine Prüfung, eine Abgabe oder einen freien Termin eintragen.',
      ),
    );
    agenda.replaceChildren(
      heading,
      upcoming.length ? list(upcoming) : empty,
      ...(past.length ? [archive('past', 'Vergangen', past)] : []),
      ...(completed.length ? [archive('completed', 'Erledigt', completed)] : []),
    );
  }

  function navigate() {
    const showSchedule = location.hash === '#termine';
    dashboard.hidden = showSchedule;
    panel.hidden = !showSchedule;
    for (const link of [get('#studyLink'), get('#scheduleLink')]) {
      if ((link.id === 'scheduleLink') === showSchedule) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    document.title = (showSchedule ? 'Termine · ' : '') + data.meta.title;
    render(new Date());
  }
  window.addEventListener('hashchange', navigate);
  store.subscribe((state, previous) => {
    if (state.schedule !== previous.schedule) render(new Date());
  });
  navigate();

  // Refresh only the clocks until a date or group changes. Keep open disclosures and keyboard focus.
  let timeout: number;
  function refresh() {
    window.clearTimeout(timeout);
    if (document.hidden) return;
    const now = new Date();
    if (panel.hidden || localDate(now) !== renderedDay) render(now);
    else
      for (const [a, timer] of timers) {
        const remaining = countdown(a, now);
        if (remaining.past !== (timer.dataset.urgency === 'past')) {
          render(now);
          break;
        }
        if (timer.textContent !== remaining.label) timer.textContent = remaining.label;
      }
    timeout = window.setTimeout(refresh, 60010 - (Date.now() % 60000));
  }
  document.addEventListener('visibilitychange', refresh);
  refresh();
}
