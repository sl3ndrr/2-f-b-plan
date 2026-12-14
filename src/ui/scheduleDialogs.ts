import { confirmAction } from './confirm';
import { appointmentKinds, validSemester } from '../domain/schedule';
import type { Appointment, Semester } from '../domain/schedule';
import type { Data, Selection } from '../domain/types';
import { modulePicker } from './modulePicker';
import { element } from './dom';

function createDialog(title: string, titleId: string) {
  const dialog = element('dialog', 'schedule-dialog');
  const heading = element('h2', 'schedule-dialog-title', title);
  heading.id = titleId;
  dialog.setAttribute('aria-labelledby', titleId);
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  return { dialog, heading };
}

function showDialog(dialog: HTMLDialogElement) {
  document.body.append(dialog);
  dialog.showModal();
}

function button(text: string, variant = '') {
  const node = element('button', `btn schedule-dialog-button ${variant}`.trim(), text);
  node.type = 'button';
  return node;
}

function formDialog(title: string) {
  const { dialog, heading } = createDialog(title, 'schedule-dialog-title');
  const form = element('form', 'schedule-dialog-form');
  const fields = element('div', 'schedule-dialog-fields');
  const actions = element('div', 'schedule-dialog-actions');
  const cancel = button('Abbrechen');
  const save = button('Speichern', 'schedule-dialog-primary');
  cancel.addEventListener('click', () => dialog.close());
  save.type = 'submit';
  actions.append(cancel, save);
  form.append(heading, fields, actions);
  dialog.append(form);
  return { dialog, form, fields, actions };
}

function input(type: string, value: string, required = false) {
  const node = element('input');
  node.type = type;
  node.value = value;
  node.required = required;
  if (type === 'date') {
    node.min = '0001-01-01';
    node.max = '9999-12-31';
  }
  return node;
}

function field(label: string, control: HTMLInputElement | HTMLSelectElement) {
  const wrapper = element('label', 'schedule-dialog-field');
  wrapper.append(element('span', 'schedule-dialog-label', label), control);
  return wrapper;
}

function dates(...fields: HTMLElement[]) {
  const row = element('div', 'schedule-dialog-dates');
  row.append(...fields);
  return row;
}

export function editSemester(current: Semester, onSave: (semester: Semester) => void): void {
  const { dialog, form, fields } = formDialog('Semester bearbeiten');
  const start = input('date', current.start, true);
  const end = input('date', current.end, true);
  start.autofocus = true;
  fields.append(dates(field('Semesterbeginn', start), field('Semesterende', end)));

  function updateEndValidity() {
    const semester = { start: start.value, end: end.value };
    end.setCustomValidity(
      start.value && end.value && !validSemester(semester)
        ? 'Das Semesterende muss nach dem Semesterbeginn liegen.'
        : '',
    );
  }

  start.addEventListener('input', updateEndValidity);
  end.addEventListener('input', updateEndValidity);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    updateEndValidity();
    if (!form.reportValidity()) return;
    dialog.close();
    onSave({ start: start.value, end: end.value });
  });

  showDialog(dialog);
}

function option(label: string, value: string) {
  const node = element('option', '', label);
  node.value = value;
  return node;
}

function alternativeFields(current: Appointment | null) {
  const section = element('details', 'schedule-dialog-alternative');
  const summary = element('summary', 'schedule-dialog-summary', 'Alternativtermin');
  const content = element('div', 'schedule-dialog-alternative-content');
  const altDate = input('date', current?.altDate ?? '');
  const altTime = input('time', current?.altTime ?? '');
  const remove = button('Alternativtermin entfernen', 'schedule-dialog-alternative-remove');
  section.open = Boolean(altDate.value);
  altTime.disabled = !altDate.value;
  const hint = element(
    'p',
    'schedule-dialog-hint',
    'Wähle zuerst ein Alternativdatum, um eine Uhrzeit einzugeben.',
  );
  altTime.setAttribute('aria-describedby', 'schedule-alternative-hint');
  hint.id = 'schedule-alternative-hint';
  function updateAlternative() {
    hint.hidden = Boolean(altDate.value);
    remove.hidden = !altDate.value && !altTime.value;
  }
  updateAlternative();

  altDate.addEventListener('input', () => {
    altTime.disabled = !altDate.value;
    updateAlternative();
  });
  altDate.addEventListener('invalid', () => {
    section.open = true;
  });
  remove.addEventListener('click', () => {
    altDate.value = '';
    altTime.value = '';
    altTime.disabled = true;
    section.open = false;
    updateAlternative();
    summary.focus();
  });

  content.append(
    dates(field('Alternativdatum', altDate), field('Alternative Uhrzeit (optional)', altTime)),
    hint,
    remove,
  );
  section.append(summary, content);
  return { section, altDate, altTime, remove };
}

function checkableField(current: Appointment | null) {
  const control = element('input');
  control.type = 'checkbox';
  control.checked = current?.checkable ?? true;
  control.disabled = current?.done ?? false;
  const wrapper = element('div', 'schedule-dialog-checkable');
  const label = element('label', 'schedule-dialog-checkbox');
  label.append(control, element('span', 'schedule-dialog-label', 'Termin abhakbar'));
  wrapper.append(label);

  if (control.disabled) {
    const help = element(
      'p',
      'schedule-dialog-hint',
      'Markiere den Termin zuerst wieder als offen, um diese Einstellung zu ändern.',
    );
    help.id = 'schedule-dialog-checkable-hint';
    control.setAttribute('aria-describedby', help.id);
    wrapper.append(help);
  }

  return { wrapper, control };
}

export function editAppointment(
  current: Appointment | null,
  data: Data,
  selection: Selection,
  onSave: (appointment: Appointment) => void,
  onDelete: (id: string) => void,
): void {
  const { dialog, form, fields, actions } = formDialog(
    current ? 'Termin bearbeiten' : 'Termin hinzufügen',
  );
  const { wrapper: moduleGroup, control: moduleSelect } = modulePicker(
    dialog,
    form,
    data,
    selection,
    current?.moduleId ?? null,
  );
  moduleSelect.autofocus = current?.date !== '';
  const kind = element('select');
  kind.append(...appointmentKinds.map((value) => option(value, value)));
  kind.value = current?.kind ?? 'Termin';

  const title = input('text', current?.title ?? '');
  const titleLabel = field('Titel', title);
  const date = input('date', current?.date ?? '');
  date.autofocus = current?.date === '';
  const time = input('time', current?.time ?? '');
  const dateFields = element('div', 'schedule-dialog-date-group');
  const dateHint = element(
    'p',
    'schedule-dialog-hint',
    'Ohne Datum steht der Termin unter „Datum offen“.',
  );
  dateHint.id = 'schedule-dialog-date-hint';
  date.setAttribute('aria-describedby', dateHint.id);
  dateHint.hidden = Boolean(date.value);
  date.addEventListener('input', () => {
    dateHint.hidden = Boolean(date.value);
  });
  dateFields.append(dates(field('Datum', date), field('Uhrzeit (optional)', time)), dateHint);
  const alternative = alternativeFields(current);
  const checkable = checkableField(current);
  const scope = element(
    'p',
    'schedule-dialog-hint',
    'Ein Haken erledigt Haupt- und Alternativtermin gemeinsam.',
  );
  function updateScope() {
    scope.hidden = !checkable.control.checked || !alternative.altDate.value;
  }
  checkable.wrapper.append(scope);
  checkable.control.addEventListener('change', updateScope);
  alternative.altDate.addEventListener('input', updateScope);
  alternative.remove.addEventListener('click', updateScope);
  updateScope();
  fields.append(
    moduleGroup,
    field('Art', kind),
    titleLabel,
    dateFields,
    alternative.section,
    checkable.wrapper,
  );

  function updateTitleValidity() {
    title.required = !moduleSelect.value;
    title.setCustomValidity(
      title.required && !title.value.trim() ? 'Bitte gib einen Titel ein.' : '',
    );
  }

  function updateTitleLabel() {
    const label = titleLabel.firstElementChild;
    if (label) label.textContent = moduleSelect.value ? 'Titel (optional)' : 'Titel';
    updateTitleValidity();
  }

  updateTitleLabel();
  moduleSelect.addEventListener('change', updateTitleLabel);
  title.addEventListener('input', updateTitleValidity);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    updateTitleValidity();
    if (!form.reportValidity()) return;
    const appointment: Appointment = {
      id: current?.id ?? crypto.randomUUID(),
      moduleId: moduleSelect.value || null,
      kind: kind.value,
      title: title.value.trim(),
      date: date.value,
      time: time.value,
      done: current?.done ?? false,
      checkable: checkable.control.checked,
    };
    if (alternative.altDate.value) {
      appointment.altDate = alternative.altDate.value;
      if (alternative.altTime.value) appointment.altTime = alternative.altTime.value;
    }
    dialog.close();
    onSave(appointment);
  });

  if (current) {
    const remove = button('Löschen', 'schedule-dialog-remove');
    remove.addEventListener('click', async () => {
      const name =
        current.title || data.modules.find((m) => m.id === current.moduleId)?.title || current.kind;
      const format = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeZone: 'UTC' });
      const dates = [current.date, current.altDate]
        .flatMap((day) => (day ? [format.format(new Date(day))] : []))
        .join(' und ');
      if (
        await confirmAction(
          'Termin löschen?',
          '„' + name + '“' + (dates ? ' (' + dates + ')' : '') + ' dauerhaft löschen?',
          'Termin löschen',
        )
      ) {
        dialog.close();
        onDelete(current.id);
      }
    });
    actions.prepend(remove);
  }

  showDialog(dialog);
}
