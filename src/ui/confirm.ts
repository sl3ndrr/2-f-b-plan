import { element } from './dom';

export function confirmAction(title: string, message: string, action: string): Promise<boolean> {
  const dialog = element('dialog', 'schedule-dialog');
  const heading = element('h2', 'schedule-dialog-title', title);
  heading.id = 'confirm-title';
  const description = element('p', 'schedule-dialog-message', message);
  description.id = 'confirm-message';
  dialog.setAttribute('aria-labelledby', heading.id);
  dialog.setAttribute('aria-describedby', description.id);

  const cancel = element('button', 'btn schedule-dialog-button', 'Abbrechen');
  cancel.autofocus = true;
  cancel.type = 'button';
  const confirm = element(
    'button',
    'btn schedule-dialog-button schedule-dialog-destructive',
    action,
  );
  confirm.id = 'confirmAction';
  confirm.type = 'button';

  const actions = element('div', 'schedule-dialog-actions');
  actions.append(cancel, confirm);
  const content = element('div', 'schedule-dialog-form');
  content.append(heading, description, actions);
  dialog.append(content);

  return new Promise((resolve) => {
    function finish(accepted: boolean) {
      dialog.close();
      dialog.remove();
      resolve(accepted);
    }
    confirm.addEventListener('click', () => finish(true));
    cancel.addEventListener('click', () => finish(false));
    dialog.addEventListener('cancel', () => finish(false));
    document.body.append(dialog);
    dialog.showModal();
  });
}
