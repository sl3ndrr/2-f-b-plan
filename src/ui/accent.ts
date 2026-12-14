import { read, write } from '../state/storage';
import { element, get } from './dom';

const key = 'zfb2_accent';
const palettes = [
  ['Blau', '#0369a1', '#38bdf8'],
  ['Indigo', '#4338ca', '#a5b4fc'],
  ['Violett', '#7e22ce', '#c084fc'],
  ['Pink', '#be185d', '#f9a8d4'],
  ['Koralle', '#b42327', '#ff9284'],
  ['Orange', '#a64305', '#fdba74'],
  ['Grün', '#13713a', '#86efac'],
  ['Türkis', '#0f766e', '#5eead4'],
];

// Preserve the chosen hue while keeping text and filled controls legible on either surface.
export function legibleAccent(hex: string, dark: boolean) {
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  for (let step = 0; step < 100; step++) {
    const sample = rgb.map((c) => Math.round(c + (((dark ? 255 : 0) - c) * step) / 100));
    const luminance = sample.reduce((sum, c, i) => {
      const s = c / 255;
      return (
        sum +
        [0.2126, 0.7152, 0.0722][i] * (s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4)
      );
    }, 0);
    if (dark ? luminance >= 0.34 : luminance <= 0.104)
      return '#' + sample.map((v) => v.toString(16).padStart(2, '0')).join('');
  }
  return dark ? '#ffffff' : '#000000';
}

export function connectAccent(
  storage: () => Storage,
  dark: () => boolean,
  toast: (message: string) => void,
) {
  const button = get('#bAccent');
  const root = document.documentElement;
  const raw = read(storage, key) ?? '';
  let saved =
    palettes.some(([name]) => name === raw) || /^#[0-9a-f]{6}$/i.test(raw) ? raw : palettes[0][0];
  let selected = saved;
  const dialog = element('dialog', 'schedule-dialog accent-dialog');
  dialog.setAttribute('aria-labelledby', 'accent-title');
  const content = element('div', 'schedule-dialog-form');
  const heading = element('h2', 'schedule-dialog-title', 'Akzentfarbe');
  heading.id = 'accent-title';
  const swatches = element('div', 'accent-swatches');
  const custom = element('label', 'accent-custom');
  const input = element('input');
  input.type = 'color';
  input.setAttribute('aria-label', 'Eigene Farbe');
  const hex = element('span', 'mono');
  custom.append(input, element('b', '', 'Eigene Farbe'), hex);
  const hint = element(
    'p',
    'schedule-dialog-hint',
    'Die Helligkeit passt sich dem Hell- und Dunkelmodus an. Die Fachfarben bleiben gleich.',
  );
  const actions = element('div', 'schedule-dialog-actions');
  const cancel = element('button', 'btn schedule-dialog-button', 'Abbrechen');
  const save = element(
    'button',
    'btn schedule-dialog-button schedule-dialog-primary',
    'Übernehmen',
  );
  actions.append(cancel, save);
  content.append(heading, swatches, custom, hint, actions);
  dialog.append(content);

  const choices = palettes.map(([name, light, night]) => {
    const option = element('button', 'accent-choice', name);
    const dot = element('span');
    dot.setAttribute('aria-hidden', 'true');
    option.prepend(dot);
    option.addEventListener('click', () => {
      selected = name;
      update();
    });
    swatches.append(option);
    return { option, name, light, night };
  });

  function update() {
    const isDark = dark();
    const palette = choices.find((c) => c.name === selected);
    const value = palette
      ? isDark
        ? palette.night
        : palette.light
      : legibleAccent(selected, isDark);
    root.style.setProperty('--ac', value);
    for (const { option, name, night, light } of choices) {
      option.style.setProperty('--swatch', isDark ? night : light);
      option.setAttribute('aria-pressed', String(name === selected));
    }
    custom.classList.toggle('selected', !palette);
    if (input.value !== selected) input.value = palette ? value : selected;
    hex.textContent = input.value.toUpperCase();
  }
  input.addEventListener('input', () => {
    selected = input.value;
    update();
  });
  button.addEventListener('click', () => {
    document.body.append(dialog);
    dialog.showModal();
    (choices.find((c) => c.name === selected)?.option ?? input).focus();
  });
  cancel.addEventListener('click', () => dialog.close());
  save.addEventListener('click', () => {
    saved = selected;
    if (!write(storage, key, saved)) toast('Akzentfarbe nur für diese Sitzung gespeichert');
    dialog.close();
  });
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    dialog.remove();
    selected = saved;
    update();
  });
  update();
  return update;
}
