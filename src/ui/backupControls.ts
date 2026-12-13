// Owns the backup buttons and the file input for JSON progress transfers.
import { exportBackup, importBackup } from '../state/backup';
import type { Store } from '../state/store';
import { element, get } from './dom';

export function ignoredIdsLabel(count: number) {
  return count === 1 ? '1 unbekannte ID verworfen' : `${count} unbekannte IDs verworfen`;
}

export function connectBackup(store: Store, toast: (message: string) => void) {
  const fileInput = get<HTMLInputElement>('#backupFile');
  get('#bSave').addEventListener('click', () => {
    const { done, schedule } = store.get();
    const file = new Blob([exportBackup(done, schedule)], { type: 'application/json' });
    const url = URL.createObjectURL(file);
    const link = element('a');
    link.href = url;
    link.download = '2-f-b-plan-fortschritt.json';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Fortschritt und Termine gesichert');
  });

  get('#bLoad').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (!file) return;
    try {
      const backup = importBackup(await file.text(), store.knownIds);
      const schedule = 'schedule' in backup ? backup.schedule : undefined;
      if (schedule && !window.confirm('Haken, Semester und Termine durch die Sicherung ersetzen?'))
        return;
      store.restore(backup.done, schedule);
      const label = schedule ? 'Fortschritt und Termine geladen' : 'Fortschritt geladen';
      toast(
        !store.get().scheduleSaved
          ? 'Termine nur für diese Sitzung geladen'
          : backup.unknown
            ? `${label} · ${ignoredIdsLabel(backup.unknown)}`
            : label,
      );
    } catch (error) {
      const message =
        error instanceof SyntaxError
          ? 'Ungültiges JSON.'
          : 'Datei enthält keinen gültigen Fortschritt.';
      toast(`Laden nicht möglich. ${message}`);
    }
  });
}
