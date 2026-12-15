import { compareAppointments, dayNumber, type Appointment, type Semester } from './schedule';

export function timelineView(
  semester: Semester,
  appointments: Appointment[],
  today: string,
  hidePast: boolean,
) {
  const semesterStart = dayNumber(semester.start);
  const semesterEnd = dayNumber(semester.end);
  const todayDay = dayNumber(today);
  const scheduled: (Appointment & { alternative: boolean })[] = [];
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
  const axisEnd = Math.max(semesterEnd, dayNumber(lastDate));
  const ended = todayDay > axisEnd;
  const remaining = axisEnd - todayDay;
  // Keep the lead-in at most 1/12 of the visible dates. Retain one day of context at the end.
  const axisStart =
    hidePast && todayDay >= semesterStart && !ended
      ? Math.max(semesterStart, todayDay - (remaining === 0 ? 1 : remaining / 11))
      : semesterStart;
  return {
    semesterStart,
    semesterEnd,
    todayDay,
    lastDate,
    axisStart,
    axisEnd,
    showAxis: !hidePast || !ended,
    scheduled: hidePast ? scheduled.filter((entry) => entry.date >= today) : scheduled,
  };
}
