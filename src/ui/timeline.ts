import { dayNumber, localDate } from '../domain/schedule';
import type { Appointment, Semester } from '../domain/schedule';
import { timelineView } from '../domain/timeline';
import { element } from './dom';
import {
  animateInteraction,
  canAnimateInteraction,
  createDisclosure,
  interactionDuration,
} from './motion';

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

type View = ReturnType<typeof timelineView>;
type Positions = Record<`--${string}`, string>;

interface TimelineItem {
  key: string;
  day: number;
  position: string;
  create: () => HTMLElement;
}

function positionOnAxis(day: number, view: View) {
  return `${(Math.max(day - view.axisStart, 0) / Math.max(view.axisEnd - view.axisStart, 1)) * 100}%`;
}

function monthItems(view: View, width: number): TimelineItem[] {
  const { axisStart, axisEnd } = view;
  const month = new Date(Math.ceil(axisStart) * millisecondsPerDay);
  month.setUTCDate(1);
  let lastLabel = -1;
  const items: TimelineItem[] = [];

  while (month.getTime() / millisecondsPerDay <= axisEnd) {
    const monthTime = month.getTime();
    const monthStart = monthTime / millisecondsPerDay;
    month.setUTCMonth(month.getUTCMonth() + 1);
    const monthEnd = month.getTime() / millisecondsPerDay - 1;
    const day = (Math.max(axisStart, monthStart) + Math.min(axisEnd, monthEnd)) / 2;
    const position = Math.min(
      0.94,
      Math.max(0.06, (day - axisStart) / Math.max(axisEnd - axisStart, 1)),
    );
    if ((position - lastLabel) * width < 32) continue;
    items.push({
      key: String(monthTime),
      day,
      position: `${position * 100}%`,
      create() {
        const label = element(
          'span',
          'semester-timeline__month',
          monthFormat.format(monthTime).replace(/\.$/, ''),
        );
        label.title = monthLongFormat.format(monthTime);
        return label;
      },
    });
    lastLabel = position;
  }
  return items;
}

function tickItems(view: View): TimelineItem[] {
  const dates = new Map<string, string>();
  for (const appointment of view.scheduled) {
    const kind = appointment.alternative ? 'alternative' : 'primary';
    const previous = dates.get(appointment.date);
    dates.set(appointment.date, previous && previous !== kind ? 'mixed' : kind);
  }
  return Array.from(dates, ([date, kind]) => {
    const day = dayNumber(date);
    return {
      key: date,
      day,
      position: positionOnAxis(day, view),
      create() {
        const tick = element('span', 'semester-timeline__tick');
        tick.dataset.kind = kind;
        return tick;
      },
    };
  });
}

// Sample the rendered positions before canceling any in-flight animations.
function createItemLayer(parent: HTMLElement, staggerFades = false) {
  const nodes = new Map<string, { node: HTMLElement; day: number; animation?: Animation }>();
  return (items: TimelineItem[], view: View, previous: View, duration?: number) => {
    const targets = new Map(items.map((item) => [item.key, item]));
    const keys = new Set([...targets.keys(), ...nodes.keys()]);
    const updates = Array.from(keys, (key) => {
      const current = nodes.get(key);
      const target = targets.get(key);
      const style = duration !== undefined && current ? getComputedStyle(current.node) : undefined;
      const day = target?.day ?? current!.day;
      return {
        key,
        current,
        target,
        day,
        start: style?.getPropertyValue('--timeline-position') ?? positionOnAxis(day, previous),
        end: target?.position ?? positionOnAxis(day, view),
        opacity: style ? Number(style.opacity) : 0,
      };
    });

    let previousNode: HTMLElement | null = null;
    for (const { key, current, target, day, start, end, opacity } of updates) {
      current?.animation?.cancel();
      if (!target && duration === undefined) {
        current?.node.remove();
        nodes.delete(key);
        continue;
      }

      const node = current?.node ?? target!.create();
      const entry = { node, day, animation: undefined as Animation | undefined };
      nodes.set(key, entry);
      node.style.setProperty('--timeline-position', end);
      node.style.opacity = target ? '1' : '0';
      node.inert =
        !target || (node instanceof HTMLButtonElement && duration !== undefined && opacity < 1);

      if (target) {
        const next: ChildNode | null = previousNode ? previousNode.nextSibling : parent.firstChild;
        if (next !== node) parent.insertBefore(node, next);
        previousNode = node;
      }

      if (duration === undefined || (start === end && opacity === 1 && target)) continue;
      const frames: Keyframe[] = [{ '--timeline-position': start, opacity }];
      if (staggerFades && (!target || opacity === 0)) {
        frames.push({ opacity: 0, offset: 0.45 });
      }
      frames.push({ '--timeline-position': end, opacity: target ? 1 : 0 });
      const animation = animateInteraction(node, frames, { duration });
      entry.animation = animation;
      animation.onfinish = () => {
        if (nodes.get(key) !== entry) return;
        if (target) node.inert = false;
        else {
          node.remove();
          nodes.delete(key);
        }
      };
    }
  };
}

export function createTimeline(
  semester: Semester,
  appointments: Appointment[],
  now: Date,
  onSelect: (id: string) => void,
  hidePast: boolean,
) {
  const today = localDate(now);
  const full = timelineView(semester, appointments, today, false);
  const zoomed = timelineView(semester, appointments, today, true);
  const { semesterStart, semesterEnd, todayDay, lastDate, axisStart, axisEnd } = full;
  let view = hidePast && zoomed.showAxis ? zoomed : full;
  const days = semesterEnd - semesterStart;
  const extended = axisEnd > semesterEnd;
  const todayOffset = todayDay - semesterStart;
  const inSemester = todayOffset >= 0 && todayOffset <= days;
  const progress =
    days === 0 ? Number(todayOffset >= 0) : Math.min(1, Math.max(0, todayOffset / days));

  const timeline = element('div', 'semester-timeline');
  const status = element('div', 'semester-timeline__status');
  status.append(element('span', '', `${Math.floor(progress * 100)} % des Semesters vergangen`));
  if (!inSemester) {
    status.append(
      element(
        'span',
        '',
        todayOffset < 0
          ? 'Heute vor Semesterbeginn'
          : todayDay <= axisEnd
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
  timeline.append(status);
  const axis = element('div');
  const body = element('div');
  const setAxisOpen = createDisclosure(axis, body, !hidePast || zoomed.showAxis);
  timeline.append(axis);

  const plot = element('div', 'semester-timeline__plot');
  if (todayDay >= axisStart && todayDay <= axisEnd) {
    const todayLine = element('span', 'semester-timeline__today-line');
    todayLine.setAttribute('aria-hidden', 'true');
    plot.append(todayLine, element('span', 'semester-timeline__today', 'Heute'));
  }

  const key = element('div', 'semester-timeline__legend');
  if (extended) {
    const extension = element('span', 'semester-timeline__extension');
    extension.setAttribute('aria-hidden', 'true');
    plot.append(extension);
    const firstExtraDay = dateFormat.format((semesterEnd + 1) * millisecondsPerDay);
    const range =
      axisEnd === semesterEnd + 1
        ? firstExtraDay
        : `${firstExtraDay} – ${dateFormat.format(new Date(lastDate))}`;
    const legend = element('div', 'semester-timeline__extension-label');
    legend.append(element('strong', '', 'Nachschreibezeitraum'), element('span', '', range));
    key.append(legend);
  }
  const hasAlternatives = (state: View) => state.scheduled.some((entry) => entry.alternative);
  let setSymbolsOpen: ((open: boolean) => void) | undefined;
  if (hasAlternatives(full)) {
    const symbols = element('div', 'semester-timeline__symbols');
    const slot = element('div');
    symbols.append(
      element('span', '', '●  Haupttermin'),
      element('span', '', '◆  Alternativtermin'),
    );
    setSymbolsOpen = createDisclosure(slot, symbols, hasAlternatives(view));
    key.append(slot);
  }
  if (key.childElementCount) body.append(key);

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

  const setTicks = createItemLayer(track);
  const setMarkers = createItemLayer(markers, true);
  const setMonths = createItemLayer(months, true);

  const details = element('div', 'semester-timeline__details');
  details.hidden = true;
  let expanded: HTMLButtonElement | undefined;

  function closeDetails() {
    expanded?.setAttribute('aria-expanded', 'false');
    expanded = undefined;
    details.hidden = true;
    details.replaceChildren();
  }

  function markerItem(group: TimelineAppointment[], position: number): TimelineItem {
    const first = group[0];
    return {
      key: JSON.stringify(group.map(({ id, alternative }) => [id, alternative])),
      day: dayNumber(first.date),
      position: `${position * 100}%`,
      create: () => createMarker(group),
    };
  }

  function createMarker(group: TimelineAppointment[]) {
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
    return marker;
  }

  function plotPositions(state: View): Positions {
    const end = positionOnAxis(semesterEnd, state);
    return {
      '--timeline-today-position': positionOnAxis(todayDay, state),
      '--timeline-progress': positionOnAxis(semesterStart + days * progress, state),
      '--timeline-semester-end': end,
      '--timeline-extension-overhang': semesterEnd < state.axisStart ? '0.875rem' : '0px',
    };
  }

  let plotWidth = 0;
  let zoom: Animation | undefined;
  function renderLabels(previous: View, duration?: number) {
    if (!plotWidth) return;
    const markerWidth = parseFloat(getComputedStyle(document.documentElement).fontSize) * 1.8;
    const groups = groupByPosition(
      view.scheduled,
      view.axisStart,
      view.axisEnd - view.axisStart,
      plotWidth,
      markerWidth,
    );
    setMonths(monthItems(view, plotWidth), view, previous, duration);
    setMarkers(
      groups.map(({ position, entries }) => markerItem(entries, position)),
      view,
      previous,
      duration,
    );
  }

  function renderAxis(next: View, animate: boolean) {
    const previous = view;
    const positions = plotPositions(next);
    const start: Positions = {};
    if (animate) {
      const style = getComputedStyle(plot);
      for (const name of Object.keys(positions) as (keyof Positions)[]) {
        start[name] = style.getPropertyValue(name);
      }
    }
    zoom?.cancel();
    for (const [name, value] of Object.entries(positions)) plot.style.setProperty(name, value);
    view = next;
    zoom = animate ? animateInteraction(plot, [start, positions]) : undefined;
    const duration = animate ? interactionDuration : undefined;
    setTicks(tickItems(view), view, previous, duration);
    renderLabels(previous, duration);
  }

  markers.observer = new ResizeObserver(([{ contentRect }]) => {
    if (!contentRect.width || contentRect.width === plotWidth) return;
    plotWidth = contentRect.width;
    closeDetails();
    const duration =
      canAnimateInteraction() && zoom?.playState === 'running'
        ? Math.max(1, interactionDuration - Number(zoom.currentTime))
        : undefined;
    renderLabels(view, duration);
  });

  timeline.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !expanded) return;
    event.stopPropagation();
    expanded.focus();
    closeDetails();
  });
  plot.append(track, markers, months);
  body.append(plot, details);
  renderAxis(view, false);

  return {
    node: timeline,
    setHidePast(hidden: boolean) {
      const next = hidden ? zoomed : full;
      const animate = canAnimateInteraction();
      closeDetails();
      setAxisOpen(next.showAxis);
      if (!next.showAxis) return;
      setSymbolsOpen?.(hasAlternatives(next));
      if (next !== view) renderAxis(next, animate);
    },
  };
}
