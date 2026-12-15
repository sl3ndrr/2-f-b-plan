import { progress } from './progress';
import { activeModules, exclusiveChoice } from './rules';
import type { Appointment } from './schedule';
import type { Data, Selection } from './types';

export function studyForecast(
  data: Data,
  selection: Selection,
  appointments: readonly Appointment[],
) {
  const examModules = new Set(
    appointments
      .filter(
        ({ moduleId, kind, date, altDate }) =>
          moduleId !== null &&
          (date || altDate) &&
          (kind === 'Schriftliche Prüfung' || kind === 'Mündliche Prüfung'),
      )
      .map(({ moduleId }) => moduleId),
  );
  const active = activeModules(data, selection.mode);
  const candidates = active.filter(({ id }) => examModules.has(id));
  const exclusiveGroups = data.groups.filter(({ exclusive }) => exclusive);
  const exclusiveIds = new Set(exclusiveGroups.map(({ id }) => id));
  const done = new Set(selection.done);
  for (const { id, group } of candidates) {
    if (!exclusiveIds.has(group)) done.add(id);
  }
  for (const { id: group } of exclusiveGroups) {
    const saved = data.modules.some(
      ({ id, group: moduleGroup }) => moduleGroup === group && selection.done.has(id),
    );
    if (saved) continue;
    const scheduled = candidates.filter((module) => module.group === group);
    const choice = exclusiveChoice(scheduled, data.plan, selection.done) ?? scheduled[0];
    if (choice) done.add(choice.id);
  }
  return {
    status: progress(data, { mode: selection.mode, done }),
    additional: active.filter(({ id }) => done.has(id) && !selection.done.has(id)).length,
  };
}
