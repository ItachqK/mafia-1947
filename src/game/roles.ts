import type { RoleId, RoleDef, Team, NightStepKey } from './types';

export const ROLES: Record<RoleId, RoleDef> = {
  citizen: {
    id: 'citizen',
    name: 'Мирный житель',
    team: 'city',
    teamLabel: 'Город',
    tagline: 'Голос города',
    description:
      'Ночью спит. Днём ищет мафию по поведению, вопросам и голосу. Главное оружие мирного — слово.',
    icon: 'user',
    unique: false,
  },
  mafia: {
    id: 'mafia',
    name: 'Мафия',
    team: 'mafia',
    teamLabel: 'Мафия',
    tagline: 'Чёрная семья',
    description:
      'Ночью вместе с семьёй выбирает жертву. Днём притворяется своим. Побеждает, когда мафии становится не меньше, чем остальных за столом.',
    icon: 'venetian-mask',
    unique: false,
  },
  don: {
    id: 'don',
    name: 'Дон',
    team: 'mafia',
    teamLabel: 'Мафия',
    tagline: 'Глава семьи',
    description:
      'Решает, кого убить, и раз в ночь проверяет, не комиссар ли перед ним. Если дон погибает, стреляет старший из оставшейся мафии.',
    icon: 'crown',
    unique: true,
  },
  sheriff: {
    id: 'sheriff',
    name: 'Комиссар',
    team: 'city',
    teamLabel: 'Город',
    tagline: 'Ночной следователь',
    description:
      'Проверяет одного игрока за ночь и узнаёт, мафия он или нет. Маньяк для комиссара выглядит как мирный.',
    icon: 'shield-check',
    unique: true,
  },
  doctor: {
    id: 'doctor',
    name: 'Доктор',
    team: 'city',
    teamLabel: 'Город',
    tagline: 'Ночная сиделка',
    description:
      'Лечит одного игрока за ночь, спасая от любого выстрела. Может лечить себя, но не одного и того же игрока две ночи подряд.',
    icon: 'stethoscope',
    unique: true,
  },
  harlot: {
    id: 'harlot',
    name: 'Путана',
    team: 'city',
    teamLabel: 'Город',
    tagline: 'Ночной визит',
    description:
      'Блокирует одного игрока на ночь: его ход не срабатывает. Себя блокировать нельзя. Если заблокирован дон, выстрела мафии не будет.',
    icon: 'key',
    unique: true,
  },
  maniac: {
    id: 'maniac',
    name: 'Маньяк',
    team: 'maniac',
    teamLabel: 'Маньяк',
    tagline: 'Одиночка',
    description:
      'Ночью убивает любого, кроме себя. Играет сам за себя: чтобы победить, должен остаться один против одного. Его выстрел тоже можно вылечить.',
    icon: 'skull',
    unique: true,
  },
};

export const ROLE_LIST: RoleId[] = [
  'citizen',
  'mafia',
  'don',
  'sheriff',
  'doctor',
  'harlot',
  'maniac',
];

export const TEAM_LABEL: Record<Team, string> = {
  city: 'Город',
  mafia: 'Мафия',
  maniac: 'Маньяк',
};

export const NIGHT_STEPS: NightStepKey[] = [
  'harlot',
  'mafia',
  'donCheck',
  'doctor',
  'sheriff',
  'maniac',
];

export const STEP_ROLE: Record<NightStepKey, RoleId> = {
  harlot: 'harlot',
  mafia: 'mafia',
  donCheck: 'don',
  doctor: 'doctor',
  sheriff: 'sheriff',
  maniac: 'maniac',
};

export const STEP_META: Record<
  NightStepKey,
  { title: string; hint: string; short: string }
> = {
  harlot: {
    title: 'Визит путаны',
    hint: 'Разбудите путану. Она выбирает, кого заблокировать на эту ночь.',
    short: 'Путана',
  },
  mafia: {
    title: 'Выстрел мафии',
    hint: 'Разбудите мафию. Дон выбирает жертву. Своих не стреляют.',
    short: 'Мафия',
  },
  donCheck: {
    title: 'Проверка дона',
    hint: 'Дон проверяет одного игрока: комиссар он или нет.',
    short: 'Дон',
  },
  doctor: {
    title: 'Ночной обход',
    hint: 'Разбудите доктора. Он выбирает, кого лечить. Одного и того же игрока нельзя лечить две ночи подряд.',
    short: 'Доктор',
  },
  sheriff: {
    title: 'Проверка комиссара',
    hint: 'Разбудите комиссара. Он проверяет одного игрока: мафия он или нет.',
    short: 'Комиссар',
  },
  maniac: {
    title: 'Нож маньяка',
    hint: 'Разбудите маньяка. Он выбирает жертву. Себя убить нельзя.',
    short: 'Маньяк',
  },
};

export function isMafiaRole(role: RoleId | null): boolean {
  return role === 'mafia' || role === 'don';
}

export function roleName(role: RoleId | null): string {
  return role ? ROLES[role].name : 'Роль скрыта';
}

export function teamOf(role: RoleId | null): Team | null {
  return role ? ROLES[role].team : null;
}

export function teamLabel(team: Team): string {
  return TEAM_LABEL[team];
}
