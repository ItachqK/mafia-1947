import type { App } from '../app';
import { h, icon } from '../ui/dom';

export function createRoomOverlay(app: App): HTMLElement {
  const submit = (form: HTMLFormElement) => {
    const code = (form.elements.namedItem('roomCode') as HTMLInputElement).value;
    const pin = (form.elements.namedItem('hostCode') as HTMLInputElement).value;
    void app.createRoomWith(code, pin);
  };

  return h(
    'div',
    {
      class: 'overlay overlay--center overlay--create',
      onclick: (event: Event) => {
        if (event.target === event.currentTarget) app.closeCreateRoom();
      },
    },
    h(
      'form',
      {
        class: 'create-room night-card',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': 'Создание комнаты',
        onsubmit: (event: Event) => {
          event.preventDefault();
          submit(event.currentTarget as HTMLFormElement);
        },
      },
      h(
        'div',
        { class: 'create-room-head' },
        h('span', { class: 'night-kicker' }, icon('fingerprint', 14), 'Новое дело'),
        h('h2', { class: 'create-room-title', text: 'Открыть комнату' }),
        h(
          'p',
          { class: 'create-room-lead' },
          'Игроки заходят по короткому коду. Код ведущего остаётся у вас: он нужен, чтобы вернуться к партии после перезагрузки.',
        ),
      ),
      h(
        'div',
        { class: 'create-field' },
        h(
          'label',
          { class: 'create-label', for: 'room-code' },
          h('span', { text: 'Код игроков' }),
          h('i', { text: '5 символов · латиница и цифры' }),
        ),
        h(
          'div',
          { class: 'create-input-row' },
          h('input', {
            id: 'room-code',
            class: 'field field--code',
            name: 'roomCode',
            value: app.createCode,
            maxlength: 5,
            autocomplete: 'off',
            spellcheck: 'false',
            'data-focus': 'create-code',
            oninput: (event: Event) => {
              const input = event.currentTarget as HTMLInputElement;
              input.value = input.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
              app.createCode = input.value;
            },
          }),
          h(
            'button',
            {
              class: 'create-dice',
              type: 'button',
              title: 'Сгенерировать код',
              'aria-label': 'Сгенерировать код игроков',
              onclick: () => app.regenerateCreateCode(),
            },
            icon('rotate-cw', 17),
          ),
        ),
      ),
      h(
        'div',
        { class: 'create-field' },
        h(
          'label',
          { class: 'create-label', for: 'host-code' },
          h('span', { text: 'Код ведущего' }),
          h('i', { text: '4–6 цифр · только для вас' }),
        ),
        h(
          'div',
          { class: 'create-input-row' },
          h('input', {
            id: 'host-code',
            class: 'field field--code field--pin',
            name: 'hostCode',
            value: app.createPin,
            maxlength: 6,
            inputmode: 'numeric',
            autocomplete: 'off',
            'data-focus': 'create-pin',
            oninput: (event: Event) => {
              const input = event.currentTarget as HTMLInputElement;
              input.value = input.value.replace(/\D/g, '').slice(0, 6);
              app.createPin = input.value;
            },
          }),
          h(
            'button',
            {
              class: 'create-dice',
              type: 'button',
              title: 'Сгенерировать код ведущего',
              'aria-label': 'Сгенерировать код ведущего',
              onclick: () => app.regenerateCreatePin(),
            },
            icon('rotate-cw', 17),
          ),
        ),
      ),
      app.createError ? h('p', { class: 'create-error', role: 'alert', text: app.createError }) : null,
      h(
        'div',
        { class: 'create-actions' },
        h(
          'button',
          { class: 'btn btn--ghost btn--night', type: 'button', onclick: () => app.closeCreateRoom() },
          'Отмена',
        ),
        h(
          'button',
          { class: 'btn btn--red', type: 'submit', disabled: app.busy },
          icon('door-open', 17),
          app.busy ? 'Открываю…' : 'Создать комнату',
        ),
      ),
      h(
        'p',
        { class: 'create-fine' },
        icon('lock', 13),
        'Код ведущего хранится только в этом браузере в виде хеша. Он не отправляется игрокам.',
      ),
    ),
  );
}
