import { appointmentKinds, validSemester } from '../domain/schedule';
import type { Appointment, Semester } from '../domain/schedule';
import type { Module } from '../domain/types';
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

function confirmDelete(onConfirm: () => void) {
  const { dialog, heading } = createDialog('Termin löschen?', 'schedule-delete-title');
  const content = element('div', 'schedule-dialog-form');
  const message = element('p', 'schedule-dialog-message', 'Der Termin wird dauerhaft gelöscht.');
  message.id = 'schedule-delete-message';
  dialog.setAttribute('aria-describedby', message.id);

  const actions = element('div', 'schedule-dialog-actions');
  const cancel = button('Abbrechen');
  cancel.autofocus = true;
  cancel.addEventListener('click', () => dialog.close());
  const remove = button('Termin löschen', 'schedule-dialog-destructive');
  remove.addEventListener('click', () => {
    dialog.close();
    onConfirm();
  });
  actions.append(cancel, remove);
  content.append(heading, message, actions);
  dialog.append(content);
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

  altDate.addEventListener('input', () => {
    altTime.disabled = !altDate.value;
  });
  altDate.addEventListener('invalid', () => {
    section.open = true;
  });
  remove.addEventListener('click', () => {
    altDate.value = '';
    altTime.value = '';
    altTime.disabled = true;
    section.open = false;
    summary.focus();
  });

  content.append(
    dates(field('Alternativdatum', altDate), field('Alternative Uhrzeit (optional)', altTime)),
    remove,
  );
  section.append(summary, content);
  return { section, altDate, altTime };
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
  modules: Module[],
  onSave: (appointment: Appointment) => void,
  onDelete: (id: string) => void,
): void {
  const { dialog, form, fields, actions } = formDialog(
    current ? 'Termin bearbeiten' : 'Termin hinzufügen',
  );
  const moduleSelect = element('select');
  moduleSelect.autofocus = current?.date !== '';
  moduleSelect.append(
    option('Ohne Modul', ''),
    ...modules.map((module) => option(`${module.code} · ${module.title}`, module.id)),
  );
  moduleSelect.value = current?.moduleId ?? '';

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
  fields.append(
    field('Modul', moduleSelect),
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
    remove.addEventListener('click', () =>
      confirmDelete(() => {
        dialog.close();
        onDelete(current.id);
      }),
    );
    actions.prepend(remove);
  }

  showDialog(dialog);
}
