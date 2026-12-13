import { compareAppointments, dayNumber, localDate } from '../domain/schedule';
import type { Appointment, Semester } from '../domain/schedule';
import { element } from './dom';

const monthFormat = new Intl.DateTimeFormat('de-DE', { month: 'short', timeZone: 'UTC' });
const monthLongFormat = new Intl.DateTimeFormat('de-DE', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const dateFormat = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeZone: 'UTC' });
const millisecondsPerDay = 86_400_000;

class TimelineMarkers extends HTMLElement {
  observer?: ResizeObserver;

  connectedCallback() {
    this.observer?.observe(this);
  }

  disconnectedCallback() {
    this.observer?.disconnect();
  }
}

if (!customElements.get('timeline-markers')) {
  customElements.define('timeline-markers', TimelineMarkers);
}

function groupByPosition(
  appointments: Appointment[],
  start: number,
  days: number,
  width: number,
  markerWidth: number,
) {
  const groups: { position: number; left: number; entries: Appointment[] }[] = [];
  for (const appointment of appointments) {
    const position = (dayNumber(appointment.date) - start) / Math.max(days, 1);
    const left = position * width;
    const previous = groups.at(-1);
    if (previous && left - previous.left < markerWidth + 4) {
      previous.entries.push(appointment);
    } else {
      groups.push({ position, left, entries: [appointment] });
    }
  }
  return groups;
}

function describeAppointment(appointment: Appointment) {
  const date = dateFormat.format(new Date(appointment.date));
  const time = appointment.time ? ` · ${appointment.time} Uhr` : '';
  return `${date}${time} · ${appointment.title || appointment.kind}`;
}

function button(className: string, label: string) {
  const node = element('button', className, label);
  node.type = 'button';
  return node;
}

function addMonthLabels(
  months: HTMLElement,
  semester: Semester,
  start: number,
  days: number,
  width: number,
) {
  months.replaceChildren();
  const month = new Date(semester.start);
  month.setUTCDate(1);
  let lastLabel = -1;

  while (month.getTime() / millisecondsPerDay <= start + days) {
    const monthStart = month.getTime() / millisecondsPerDay;
    month.setUTCMonth(month.getUTCMonth() + 1);
    const monthEnd = month.getTime() / millisecondsPerDay - 1;
    const segmentStart = Math.max(start, monthStart);
    const segmentEnd = Math.min(start + days, monthEnd);
    const position = Math.min(
      0.94,
      Math.max(0.06, ((segmentStart + segmentEnd) / 2 - start) / Math.max(days, 1)),
    );
    if ((position - lastLabel) * width < 32) continue;

    const monthTime = monthStart * millisecondsPerDay;
    const label = element(
      'span',
      'semester-timeline__month',
      monthFormat.format(monthTime).replace(/\.$/, ''),
    );
    label.title = monthLongFormat.format(monthTime);
    label.style.setProperty('--position', `${position * 100}%`);
    months.append(label);
    lastLabel = position;
  }
}

export function createTimeline(
  semester: Semester,
  appointments: Appointment[],
  now: Date,
  onSelect: (id: string) => void,
): HTMLElement {
  const start = dayNumber(semester.start);
  const days = dayNumber(semester.end) - start;
  const todayOffset = dayNumber(localDate(now)) - start;
  const inSemester = todayOffset >= 0 && todayOffset <= days;
  const progress =
    days === 0 ? Number(todayOffset >= 0) : Math.min(1, Math.max(0, todayOffset / days));

  const timeline = element('div', 'semester-timeline');
  const plot = element('div', 'semester-timeline__plot');
  plot.style.setProperty('--progress', `${progress * 100}%`);

  const status = element('div', 'semester-timeline__status');
  status.append(element('span', '', `${Math.floor(progress * 100)} % des Semesters vergangen`));
  if (!inSemester) {
    status.append(
      element('span', '', todayOffset < 0 ? 'Heute vor Semesterbeginn' : 'Heute nach Semesterende'),
    );
  } else {
    const todayLine = element('span', 'semester-timeline__today-line');
    todayLine.setAttribute('aria-hidden', 'true');
    plot.append(todayLine, element('span', 'semester-timeline__today', 'Heute'));
    const remaining = days - todayOffset;
    status.append(
      element(
        'span',
        '',
        remaining === 0
          ? 'Letzter Semestertag'
          : remaining === 1
            ? 'Noch 1 Tag'
            : 'Noch ' + remaining + ' Tage',
      ),
    );
  }

  const track = element('div', 'semester-timeline__track');
  track.setAttribute('aria-hidden', 'true');
  const months = element('div', 'semester-timeline__months');

  const markers = document.createElement('timeline-markers') as TimelineMarkers;
  markers.className = 'semester-timeline__markers';
  markers.setAttribute('role', 'group');
  markers.setAttribute('aria-label', 'Termine im Semester');

  const appointmentDates = new Set<string>();
  const scheduled = appointments.filter(
    ({ date }) => date >= semester.start && date <= semester.end,
  );
  scheduled.sort(compareAppointments);
  for (const appointment of scheduled) {
    const offset = dayNumber(appointment.date) - start;
    if (!appointmentDates.has(appointment.date)) {
      const tick = element('span', 'semester-timeline__tick');
      tick.style.setProperty('--position', `${(offset / Math.max(days, 1)) * 100}%`);
      track.append(tick);
      appointmentDates.add(appointment.date);
    }
  }

  const details = element('div', 'semester-timeline__details');
  details.hidden = true;
  let expanded: HTMLButtonElement | undefined;

  function closeDetails() {
    expanded?.setAttribute('aria-expanded', 'false');
    expanded = undefined;
    details.hidden = true;
    details.replaceChildren();
  }

  function renderMarkers(width: number) {
    closeDetails();
    markers.replaceChildren();
    const markerWidth = parseFloat(getComputedStyle(document.documentElement).fontSize) * 1.8;
    for (const { position, entries: group } of groupByPosition(
      scheduled,
      start,
      days,
      width,
      markerWidth,
    )) {
      const first = group[0];
      const label = group.length === 1 ? describeAppointment(first) : `${group.length} Termine`;
      const marker = button(
        'semester-timeline__marker',
        group.length === 1 ? '•' : String(group.length),
      );
      if (group.length > 99) marker.textContent = '99+';
      marker.style.setProperty('--position', `${position * 100}%`);
      marker.title =
        group.length === 1
          ? label
          : `${label} · ${dateFormat.format(new Date(first.date))} – ${dateFormat.format(new Date(group[group.length - 1].date))}`;
      marker.setAttribute('aria-label', marker.title);
      marker.dataset.count = group.length === 1 ? 'single' : 'multiple';
      if (group.length > 1) marker.setAttribute('aria-expanded', 'false');
      marker.addEventListener('click', () => {
        const wasExpanded = expanded === marker;
        closeDetails();
        if (group.length === 1) {
          onSelect(first.id);
        } else if (!wasExpanded) {
          expanded = marker;
          marker.setAttribute('aria-expanded', 'true');
          const list = element('ul', 'semester-timeline__choices');
          for (const appointment of group) {
            const item = element('li');
            const choice = button('semester-timeline__choice', describeAppointment(appointment));
            choice.addEventListener('click', () => onSelect(appointment.id));
            item.append(choice);
            list.append(item);
          }
          details.append(list);
          details.hidden = false;
          details.querySelector('button')?.focus();
        }
      });
      markers.append(marker);
    }
  }

  let plotWidth = 0;
  markers.observer = new ResizeObserver(([{ contentRect }]) => {
    if (contentRect.width === plotWidth) return;
    plotWidth = contentRect.width;
    addMonthLabels(months, semester, start, days, plotWidth);
    renderMarkers(plotWidth);
  });

  timeline.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !expanded) return;
    event.stopPropagation();
    expanded.focus();
    closeDetails();
  });
  plot.append(track, markers, months);
  timeline.append(status, plot, details);
  return timeline;
}
