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

type TimelineAppointment = Appointment & { alternative: boolean };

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
  appointments: TimelineAppointment[],
  start: number,
  days: number,
  width: number,
  markerWidth: number,
) {
  const groups: { position: number; left: number; entries: TimelineAppointment[] }[] = [];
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

function describeAppointment(appointment: TimelineAppointment) {
  const date = dateFormat.format(new Date(appointment.date));
  const time = appointment.time ? ` · ${appointment.time} Uhr` : '';
  const alternative = appointment.alternative ? 'Alternative · ' : '';
  return `${alternative}${date}${time} · ${appointment.title || appointment.kind}`;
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
  const scheduled: TimelineAppointment[] = [];
  for (const appointment of appointments) {
    if (appointment.date && appointment.date >= semester.start) {
      scheduled.push({ ...appointment, alternative: false });
    }
    if (appointment.altDate && appointment.altDate >= semester.start) {
      scheduled.push({
        ...appointment,
        date: appointment.altDate,
        time: appointment.altTime ?? '',
        alternative: true,
      });
    }
  }
  scheduled.sort(compareAppointments);
  const lastDate = scheduled.at(-1)?.date ?? semester.end;
  const extended = lastDate > semester.end;
  const axisDays = extended ? dayNumber(lastDate) - start : days;
  const axisPosition = (offset: number) => `${(offset / Math.max(axisDays, 1)) * 100}%`;
  const todayOffset = dayNumber(localDate(now)) - start;
  const inSemester = todayOffset >= 0 && todayOffset <= days;
  const progress =
    days === 0 ? Number(todayOffset >= 0) : Math.min(1, Math.max(0, todayOffset / days));

  const timeline = element('div', 'semester-timeline');
  const plot = element('div', 'semester-timeline__plot');
  plot.style.setProperty('--progress', axisPosition(days * progress));

  const status = element('div', 'semester-timeline__status');
  status.append(element('span', '', `${Math.floor(progress * 100)} % des Semesters vergangen`));
  if (!inSemester) {
    status.append(
      element(
        'span',
        '',
        todayOffset < 0
          ? 'Heute vor Semesterbeginn'
          : todayOffset <= axisDays
            ? 'Heute im Nachschreibezeitraum'
            : 'Heute nach Semesterende',
      ),
    );
  } else {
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
  if (todayOffset >= 0 && todayOffset <= axisDays) {
    plot.style.setProperty('--today', axisPosition(todayOffset));
    const todayLine = element('span', 'semester-timeline__today-line');
    todayLine.setAttribute('aria-hidden', 'true');
    plot.append(todayLine, element('span', 'semester-timeline__today', 'Heute'));
  }

  timeline.append(status);
  const key = element('div', 'semester-timeline__legend');
  if (extended) {
    plot.style.setProperty('--semester-end', axisPosition(days));
    const extension = element('span', 'semester-timeline__extension');
    extension.setAttribute('aria-hidden', 'true');
    plot.append(extension);
    const firstExtraDay = dateFormat.format((start + days + 1) * millisecondsPerDay);
    const range =
      axisDays === days + 1
        ? firstExtraDay
        : `${firstExtraDay} – ${dateFormat.format(new Date(lastDate))}`;
    const legend = element('div', 'semester-timeline__extension-label');
    legend.append(element('strong', '', 'Nachschreibezeitraum'), element('span', '', range));
    key.append(legend);
  }
  if (scheduled.some((entry) => entry.alternative)) {
    const symbols = element('span', 'semester-timeline__symbols');
    symbols.append(
      element('span', '', '●  Haupttermin'),
      element('span', '', '◆  Alternativtermin'),
    );
    key.append(symbols);
  }
  if (key.childElementCount) timeline.append(key);

  const track = element('div', 'semester-timeline__track');
  track.setAttribute('aria-hidden', 'true');
  const months = element('div', 'semester-timeline__months');

  const markers = document.createElement('timeline-markers') as TimelineMarkers;
  markers.className = 'semester-timeline__markers';
  markers.setAttribute('role', 'group');
  markers.setAttribute(
    'aria-label',
    extended ? 'Termine bis zum Ende des Nachschreibezeitraums' : 'Termine im Semester',
  );

  const ticks = new Map<string, HTMLElement>();
  for (const appointment of scheduled) {
    const existing = ticks.get(appointment.date);
    const kind = appointment.alternative ? 'alternative' : 'primary';
    if (existing) {
      if (existing.dataset.kind !== kind) existing.dataset.kind = 'mixed';
      continue;
    }
    const tick = element('span', 'semester-timeline__tick');
    tick.dataset.kind = kind;
    tick.style.setProperty('--position', axisPosition(dayNumber(appointment.date) - start));
    track.append(tick);
    ticks.set(appointment.date, tick);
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
      axisDays,
      width,
      markerWidth,
    )) {
      const first = group[0];
      const alternativeCount = group.filter((entry) => entry.alternative).length;
      const alternatives =
        alternativeCount === 1 ? '1 Alternative' : `${alternativeCount} Alternativen`;
      const label = alternativeCount
        ? `${group.length} Zeitpunkte, davon ${alternatives}`
        : `${group.length} Zeitpunkte`;
      const marker = button(
        'semester-timeline__marker',
        group.length === 1 ? (first.alternative ? '◆' : '•') : String(group.length),
      );
      if (group.length > 99) marker.textContent = '99+';
      marker.style.setProperty('--position', `${position * 100}%`);
      const last = group[group.length - 1];
      const range =
        first.date === last.date
          ? dateFormat.format(new Date(first.date))
          : `${dateFormat.format(new Date(first.date))} – ${dateFormat.format(new Date(last.date))}`;
      marker.title = group.length === 1 ? describeAppointment(first) : `${label} · ${range}`;
      marker.setAttribute('aria-label', marker.title);
      marker.dataset.count = group.length === 1 ? 'single' : 'multiple';
      marker.dataset.kind =
        alternativeCount === 0
          ? 'primary'
          : alternativeCount === group.length
            ? 'alternative'
            : 'mixed';
      if (group.length > 1) marker.setAttribute('aria-expanded', 'false');
      marker.addEventListener('click', () => {
        const wasExpanded = expanded === marker;
        closeDetails();
        if (group.length === 1) {
          onSelect(first.id);
        } else if (!wasExpanded) {
          expanded = marker;
          marker.setAttribute('aria-expanded', 'true');
          details.append(
            element('p', 'semester-timeline__range', range + ' · ' + group.length + ' Zeitpunkte'),
          );
          const list = element('ul', 'semester-timeline__choices');
          for (const appointment of group) {
            const item = element('li');
            const choice = button('semester-timeline__choice', describeAppointment(appointment));
            if (appointment.alternative) choice.dataset.kind = 'alternative';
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
    addMonthLabels(months, semester, start, axisDays, plotWidth);
    renderMarkers(plotWidth);
  });

  timeline.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !expanded) return;
    event.stopPropagation();
    expanded.focus();
    closeDetails();
  });
  plot.append(track, markers, months);
  timeline.append(plot, details);
  return timeline;
}
