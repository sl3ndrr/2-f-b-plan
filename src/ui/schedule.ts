import { activeModules } from '../domain/rules';
import {
  compareAppointments,
  countdown,
  localDate,
  nextOccurrence,
  type Appointment,
} from '../domain/schedule';
import { loadLayout, saveLayout, type AgendaLayout } from '../state/preferences';
import type { Data } from '../domain/types';
import type { Store } from '../state/store';
import { element, get } from './dom';
import { editAppointment, editSemester } from './scheduleDialogs';
import { createTimeline } from './timeline';

const dateFormat = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeZone: 'UTC' });
const weekday = new Intl.DateTimeFormat('de-DE', { weekday: 'short', timeZone: 'UTC' });
const formatDate = (day: string) => dateFormat.format(new Date(day));
const countLabel = (n: number) => (n === 1 ? '1 Termin' : n + ' Termine');

export function connectSchedule(
  data: Data,
  store: Store,
  toast: (message: string) => void,
  storage: () => Storage,
) {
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
  const layoutButtons = get('#agendaLayout').querySelectorAll('button');
  function applyLayout(layout: AgendaLayout) {
    agenda.dataset.layout = layout;
    for (const button of layoutButtons) {
      const active = button.dataset.layout === layout;
      button.classList.toggle('on', active);
      button.setAttribute('aria-pressed', String(active));
    }
  }
  applyLayout(loadLayout(storage));
  for (const button of layoutButtons) {
    button.addEventListener('click', () => {
      const layout = button.dataset.layout === 'tiles' ? 'tiles' : 'list';
      if (layout === agenda.dataset.layout) return;
      applyLayout(layout);
      saveLayout(storage, layout);
    });
  }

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

  function createCheck(a: Appointment) {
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
    return check;
  }

  function createRow(a: Appointment, next: Appointment, now: Date) {
    const row = element('li', 'appointment');
    if (a.checkable !== false || a.done) row.append(createCheck(a));
    const button = element('button', 'appointment-edit');
    button.title = 'Termin bearbeiten';
    if (next.date) {
      const date = element('time', 'appointment-date mono');
      date.dateTime = next.date + (next.time ? 'T' + next.time : '');
      date.append(
        element('b', '', formatDate(next.date)),
        element(
          'span',
          '',
          weekday.format(new Date(next.date)) + (next.time ? ' · ' + next.time + ' Uhr' : ''),
        ),
      );
      button.append(date);
    } else {
      row.classList.add('undated');
    }
    const main = element('span', 'appointment-name');
    const module = modules.get(a.moduleId ?? '');
    const { start, end } = store.get().schedule.semester;
    const meta = [a.kind];
    if (module) meta.push(a.title ? module.title : module.code);
    const isAlternate = next.date !== a.date || next.time !== a.time;
    if (isAlternate) meta.unshift('Alternativtermin');
    if (!next.date && next.time) meta.push(next.time + ' Uhr');
    if (next.date && next.date < start) meta.push('Vor Semesterbeginn');
    if (next.date > end) meta.push('Nachschreibezeitraum');
    main.append(element('b', '', titleOf(a)), element('span', '', meta.join(' · ')));
    button.append(main);
    if (a.done) {
      button.append(element('b', 'appointment-remaining mono', 'Erledigt'));
    } else if (!next.date) {
      button.append(element('span', 'appointment-set-date', 'Datum eintragen'));
    } else {
      const remaining = countdown(next, now);
      const timer = element('b', 'appointment-remaining mono', remaining.label);
      button.append(timer);
      timers.set(next, timer);
      row.dataset.urgency = timer.dataset.urgency = remaining.past
        ? 'past'
        : remaining.days <= 1
          ? 'soon'
          : remaining.days <= 7
            ? 'week'
            : 'later';
    }
    const arrow = element('span', 'appointment-arrow', '›');
    arrow.setAttribute('aria-hidden', 'true');
    button.append(arrow, element('span', 'sr-only', 'Termin bearbeiten'));
    if (a.altDate) {
      const other = isAlternate ? a : { ...a, date: a.altDate, time: a.altTime ?? '' };
      const secondary = element('span', 'appointment-secondary');
      const label = element('b', '', isAlternate ? 'Haupttermin' : 'Alternative');
      const value = element(
        'time',
        '',
        formatDate(other.date) + (other.time ? ' · ' + other.time + ' Uhr' : ''),
      );
      value.dateTime = other.date + (other.time ? 'T' + other.time : '');
      secondary.append(label, value);
      if (!a.done) {
        const otherRemaining = countdown(other, now);
        const clock = element('span', 'mono', otherRemaining.label);
        if (otherRemaining.past) clock.dataset.urgency = 'past';
        timers.set(other, clock);
        secondary.append(clock);
      }
      button.append(secondary);
    }
    button.addEventListener('click', () => edit(a));
    row.append(button);
    rows.set(a.id, row);
    return row;
  }

  let renderedDay = '';
  function render(now: Date) {
    const { semester, appointments } = store.get().schedule;
    renderedDay = localDate(now);
    const open = appointments.filter((a) => !a.done);
    const occurrences = open.map((appointment) => ({
      appointment,
      next: nextOccurrence(appointment, now),
    }));
    const undated = occurrences.filter(({ appointment }) => !appointment.date);
    const upcoming = occurrences.filter(({ next }) => next.date && !countdown(next, now).past);
    const count = upcoming.length + undated.length;
    badge.textContent = count ? String(count) : '';
    badge.title =
      countLabel(upcoming.length) +
      ' anstehend' +
      (undated.length ? ' · ' + undated.length + ' ohne Datum' : '');
    if (panel.hidden) return;
    upcoming.sort((a, b) => compareAppointments(a.next, b.next));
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
    const past = occurrences
      .filter(({ next }) => next.date && countdown(next, now).past)
      .sort((a, b) => compareAppointments(a.next, b.next))
      .reverse();
    const completed = appointments
      .filter((a) => a.done)
      .sort(compareAppointments)
      .reverse()
      .map((appointment) => ({ appointment, next: appointment }));
    rows.clear();
    timers.clear();
    function list(items: typeof occurrences) {
      const ul = element('ul', 'appointment-list');
      ul.append(...items.map(({ appointment, next }) => createRow(appointment, next, now)));
      return ul;
    }
    function archive(id: string, label: string, items: typeof occurrences) {
      const details = element('details', 'appointment-archive');
      details.id = id;
      details.open = !!agenda.querySelector<HTMLDetailsElement>('#' + id)?.open;
      details.append(element('summary', 'mono', label + ' (' + items.length + ')'), list(items));
      return details;
    }
    const firstHeading = get('#agendaHeading');
    const groups: HTMLElement[] = [];
    function addGroup(id: string, title: string, items: typeof occurrences) {
      const heading = groups.length ? element('h2', 'agenda-heading mono') : firstHeading;
      if (heading !== firstHeading) {
        heading.id = id + 'Heading';
        groups.push(heading);
      }
      heading.replaceChildren(title, element('span', '', countLabel(items.length)));
      const entries = list(items);
      entries.id = id;
      entries.setAttribute('aria-labelledby', heading.id);
      groups.push(entries);
    }
    if (undated.length) addGroup('undated', 'Datum offen', undated);
    if (upcoming.length) addGroup('upcoming', 'Anstehend', upcoming);
    if (!groups.length) {
      firstHeading.replaceChildren('Anstehend', element('span', '', countLabel(0)));
      const empty = element('div', 'agenda-empty');
      empty.append(
        element('b', '', appointments.length ? 'Keine anstehenden Termine' : 'Noch keine Termine'),
        element(
          'p',
          '',
          'Mit „Neuer Termin“ kannst du eine Prüfung, eine Abgabe oder einen freien Termin eintragen.',
        ),
      );
      groups.push(empty);
    }
    agenda.replaceChildren(
      ...groups,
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
  window.addEventListener('hashchange', () => {
    const forward = location.hash === '#termine';
    const root = document.documentElement;
    if (forward === !panel.hidden || root.dataset.motion === 'off' || document.hidden) {
      navigate();
      return;
    }
    root.dataset.direction = forward ? 'forward' : 'back';
    if (document.startViewTransition) {
      document.startViewTransition(navigate);
    } else {
      navigate();
      (forward ? panel : dashboard).animate(
        [
          { opacity: 0, transform: 'translateX(' + (forward ? 18 : -18) + 'px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 260, easing: 'ease-out' },
      );
    }
  });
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
