import { ICONS } from '../icons';
import type { CheckRecord, RoleId, TimerState } from '../game/types';
import { ROLES } from '../game/roles';
import { avatarArt } from './roleArt';

export type Child = Node | string | number | null | undefined | false;

type Props = {
  class?: string;
  text?: string;
  html?: string;
  dataset?: Record<string, string>;
  style?: string;
  [key: string]: unknown;
};

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props?: Props | null,
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (props) {
    for (const [key, value] of Object.entries(props)) {
      if (value === null || value === undefined || value === false) continue;
      if (key === 'class') {
        el.className = String(value);
      } else if (key === 'text') {
        el.textContent = String(value);
      } else if (key === 'html') {
        el.innerHTML = String(value);
      } else if (key === 'dataset' && typeof value === 'object') {
        Object.assign(el.dataset, value as Record<string, string>);
      } else if (key.startsWith('on') && typeof value === 'function') {
        el.addEventListener(key.slice(2).toLowerCase(), value as EventListener);
      } else if (key === 'value') {
        (el as HTMLInputElement).value = String(value);
      } else if (key === 'checked') {
        (el as HTMLInputElement).checked = Boolean(value);
      } else if (key === 'selected') {
        (el as HTMLOptionElement).selected = Boolean(value);
      } else if (value === true) {
        el.setAttribute(key, '');
      } else {
        el.setAttribute(key, String(value));
      }
    }
  }
  append(el, children);
  return el;
}

function append(el: HTMLElement, children: Child[]): void {
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
}

export function icon(name: string, size = 18, extraClass = ''): HTMLElement {
  const span = h('span', {
    class: `icon ${extraClass}`.trim(),
    'aria-hidden': 'true',
  });
  const body = ICONS[name] ?? ICONS['circle-dot'] ?? '';
  span.innerHTML = `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  return span;
}

export function stamp(text: string, tone: 'red' | 'green' | 'brass' = 'red', extra = ''): HTMLElement {
  return h('span', { class: `stamp stamp--${tone} ${extra}`.trim(), text });
}

export function portrait(name: string, size: 'sm' | 'md' | 'lg' = 'md', seed = name): HTMLElement {
  return h(
    'span',
    { class: `portrait portrait--${size}`, 'aria-hidden': 'true' },
    h('span', { class: 'portrait-art', html: avatarArt(seed) }),
  );
}

export function silhouette(): HTMLElement {
  return h(
    'span',
    { class: 'silhouette', 'aria-hidden': 'true' },
    h('span', {
      class: 'silhouette-svg',
      html: `<svg viewBox="0 0 80 96" fill="currentColor"><ellipse cx="40" cy="31" rx="31" ry="6"/><path d="M17 30c2-15 12-23 23-23s21 8 23 23z"/><ellipse cx="40" cy="61" rx="17" ry="20"/><path d="M6 96c0-20 15-32 34-32s34 12 34 32z"/></svg>`,
    }),
  );
}

export function roleChip(role: RoleId | null, hidden = false): HTMLElement {
  if (!role || hidden) {
    return h('span', { class: 'role-chip role-chip--hidden' }, icon('lock', 13), 'Роль скрыта');
  }
  const def = ROLES[role];
  return h(
    'span',
    { class: `role-chip role-chip--${def.team}` },
    icon(def.icon, 14),
    def.name,
  );
}

export function pluralRu(n: number, forms: [string, string, string]): string {
  const abs = Math.abs(n) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return forms[2];
  if (last > 1 && last < 5) return forms[1];
  if (last === 1) return forms[0];
  return forms[2];
}

export function fmtClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function fmtTime(timestamp: number): string {
  const date = new Date(timestamp);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function timerNode(timer: TimerState | null): HTMLElement {
  const el = h('span', {
    class: `timer-value${timer ? '' : ' is-off'}`,
    text: timer ? fmtClock(timer.remaining) : '--:--',
  });
  if (timer) {
    el.dataset.timer = '';
    el.dataset.ends = String(timer.endsAt);
    el.dataset.remaining = String(timer.remaining);
    el.dataset.running = timer.running ? '1' : '0';
  }
  return el;
}

export function tickTimers(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>('[data-timer]').forEach((el) => {
    const running = el.dataset.running === '1';
    const remaining = running
      ? Number(el.dataset.ends) - Date.now()
      : Number(el.dataset.remaining);
    el.textContent = fmtClock(remaining);
    el.classList.toggle('is-low', remaining > 0 && remaining < 30000);
    el.classList.toggle('is-over', remaining <= 0);
  });
  root.querySelectorAll<HTMLElement>('[data-timer-dial]').forEach((el) => {
    const running = el.dataset.running === '1';
    const remaining = running
      ? Number(el.dataset.ends) - Date.now()
      : Number(el.dataset.remaining);
    const duration = Number(el.dataset.duration) || 1;
    const fraction = Math.max(0, Math.min(1, remaining / duration));
    el.style.setProperty('--p', String(fraction));
    el.classList.toggle('is-low', remaining > 0 && remaining < 30000);
    el.classList.toggle('is-over', remaining <= 0);
  });
}

export function checkText(check: CheckRecord): string {
  if (check.result === 'blocked') return 'ход заблокирован';
  if (check.kind === 'consigliere') {
    return check.role ? ROLES[check.role].name : 'роль скрыта';
  }
  if (check.kind === 'sheriff') {
    return check.result === 'mafia' ? 'мафия' : 'не мафия';
  }
  return check.result === 'sheriff' ? 'комиссар' : 'не комиссар';
}

export function causeLabel(cause: string | null): string {
  switch (cause) {
    case 'mafia':
      return 'убит мафией';
    case 'maniac':
      return 'убит маньяком';
    case 'bodyguard':
      return 'погиб, защищая';
    case 'vigilante':
      return 'застрелен мстителем';
    case 'hunter':
      return 'ушёл с охотником';
    case 'lynch':
      return 'казнён городом';
    case 'admin':
      return 'выведен ведущим';
    default:
      return 'выбыл';
  }
}

export function kindLabel(kind: string): string {
  if (kind === 'bot') return 'бот';
  if (kind === 'guest') return 'гость';
  if (kind === 'local') return 'за столом';
  return 'онлайн';
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.append(area);
      area.select();
      const result = document.execCommand('copy');
      area.remove();
      return result;
    } catch {
      return false;
    }
  }
}

export function downloadText(filename: string, text: string): void {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function toast(message: string, tone: 'info' | 'error' | 'success' = 'info'): void {
  let root = document.getElementById('toasts');
  if (!root) {
    root = h('div', { id: 'toasts', class: 'toasts', 'aria-live': 'polite' });
    document.body.append(root);
  }
  const node = h('div', { class: `toast toast--${tone}` }, message);
  root.append(node);
  window.setTimeout(() => node.classList.add('is-out'), 3600);
  window.setTimeout(() => node.remove(), 4100);
}

export function confirmDialog(opts: {
  title: string;
  text?: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
}): Promise<boolean> {
  return new Promise((resolve) => {
    const root = document.getElementById('modal-root');
    if (!root) {
      resolve(window.confirm(opts.text ?? opts.title));
      return;
    }
    let done = false;
    const finish = (value: boolean) => {
      if (done) return;
      done = true;
      document.removeEventListener('keydown', onKey);
      overlay.remove();
      resolve(value);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') finish(false);
    };
    const overlay = h(
      'div',
      {
        class: 'overlay overlay--center',
        onclick: (event: Event) => {
          if (event.target === overlay) finish(false);
        },
      },
      h(
        'div',
        { class: 'dialog paper', role: 'dialog', 'aria-modal': 'true' },
        h('span', { class: 'dialog-kicker', text: 'Подтверждение' }),
        h('h2', { class: 'dialog-title', text: opts.title }),
        opts.text ? h('p', { class: 'dialog-text', text: opts.text }) : null,
        h(
          'div',
          { class: 'dialog-actions' },
          h(
            'button',
            {
              class: 'btn btn--ghost',
              onclick: () => finish(false),
              'data-focus': 'dialog-cancel',
            },
            opts.cancelLabel ?? 'Отмена',
          ),
          h(
            'button',
            {
              class: `btn ${opts.danger ? 'btn--red' : 'btn--primary'}`,
              onclick: () => finish(true),
              'data-focus': 'dialog-confirm',
            },
            opts.confirmLabel,
          ),
        ),
      ),
    );
    root.append(overlay);
    document.addEventListener('keydown', onKey);
    window.setTimeout(() => {
      const target = overlay.querySelector<HTMLElement>('[data-focus="dialog-confirm"]');
      target?.focus();
    }, 30);
  });
}

export function promptDialog(opts: {
  title: string;
  label: string;
  value?: string;
  confirmLabel: string;
  maxLength?: number;
  placeholder?: string;
  hint?: string;
  type?: string;
  inputmode?: string;
}): Promise<string | null> {
  return new Promise((resolve) => {
    const root = document.getElementById('modal-root');
    if (!root) {
      resolve(window.prompt(opts.label, opts.value ?? ''));
      return;
    }
    let done = false;
    const finish = (value: string | null) => {
      if (done) return;
      done = true;
      overlay.remove();
      resolve(value);
    };
    const input = h('input', {
      class: 'field',
      value: opts.value ?? '',
      maxlength: opts.maxLength ?? 24,
      placeholder: opts.placeholder ?? '',
      type: opts.type ?? 'text',
      inputmode: opts.inputmode ?? 'text',
      autocomplete: 'off',
      'data-focus': 'prompt-input',
    });
    const submit = () => {
      const value = input.value.trim();
      if (!value) {
        input.focus();
        return;
      }
      finish(value);
    };
    const overlay = h(
      'div',
      {
        class: 'overlay overlay--center',
        onclick: (event: Event) => {
          if (event.target === overlay) finish(null);
        },
      },
      h(
        'form',
        {
          class: 'dialog paper',
          onsubmit: (event: Event) => {
            event.preventDefault();
            submit();
          },
        },
        h('span', { class: 'dialog-kicker', text: 'Новая запись' }),
        h('h2', { class: 'dialog-title', text: opts.title }),
        h('label', { class: 'field-label', text: opts.label }, input),
        opts.hint ? h('p', { class: 'dialog-hint', text: opts.hint }) : null,
        h(
          'div',
          { class: 'dialog-actions' },
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn--ghost',
              onclick: () => finish(null),
            },
            'Отмена',
          ),
          h('button', { type: 'submit', class: 'btn btn--primary' }, opts.confirmLabel),
        ),
      ),
    );
    root.append(overlay);
    window.setTimeout(() => input.focus(), 30);
  });
}
