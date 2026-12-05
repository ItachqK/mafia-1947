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
    voice:
      'Вы — мирный житель. У вас нет ночного хода. Слушайте, задавайте вопросы и голосуйте. Ваше оружие — слово.',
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
    voice:
      'Вы — мафия. Ночью ваша семья выбирает жертву. Днём вы — свой среди чужих. Побеждайте, пока город не вычислил вас.',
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
    voice:
      'Вы — дон. Глава семьи. Ночью вы решаете, кто не доживёт до утра, и проверяете, не комиссар ли перед вами. Город должен бояться вашего имени.',
    icon: 'crown',
    unique: true,
  },
  consigliere: {
    id: 'consigliere',
    name: 'Консильере',
    team: 'mafia',
    teamLabel: 'Мафия',
    tagline: 'Советник семьи',
    description:
      'Каждую ночь узнаёт точную роль одного игрока. Семья слушает его советы: он знает, кто в городе опасен.',
    voice:
      'Вы — консильере, советник семьи. Каждую ночь вы узнаете точную роль одного игрока. Передавайте знания семье — и не светите себя.',
    icon: 'eye',
    unique: true,
  },
  blackmailer: {
    id: 'blackmailer',
    name: 'Шантажист',
    team: 'mafia',
    teamLabel: 'Мафия',
    tagline: 'Зашитый рот',
    description:
      'Ночью выбирает жертву: на следующий день тот не может голосовать. Семья знает, что компромат уже в кармане.',
    voice:
      'Вы — шантажист. Ночью вы выбираете того, кого город лишит голоса. Завтра этот игрок не сможет голосовать.',
    icon: 'send',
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
    voice:
      'Вы — комиссар. Каждую ночь вы проверяете одного игрока и узнаёте, мафия он или нет. Маньяк для вас выглядит как мирный. Ищите чёрную семью.',
    icon: 'shield-check',
    unique: true,
  },
  sergeant: {
    id: 'sergeant',
    name: 'Сержант',
    team: 'city',
    teamLabel: 'Город',
    tagline: 'Сменщик комиссара',
    description:
      'Ночью спит как мирный. Если комиссар выбывает, сержант занимает его место и начинает проверки.',
    voice:
      'Вы — сержант. Пока комиссар жив, вы просто мирный. Если город потеряет комиссара, проверки перейдут к вам.',
    icon: 'badge-check',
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
    voice:
      'Вы — доктор. Каждую ночь вы спасаете одного игрока от смерти. Можно лечить себя, но одного и того же человека нельзя лечить две ночи подряд.',
    icon: 'stethoscope',
    unique: true,
  },
  nurse: {
    id: 'nurse',
    name: 'Медсестра',
    team: 'city',
    teamLabel: 'Город',
    tagline: 'Сменщик доктора',
    description:
      'Ночью спит как мирный. Если доктор выбывает, медсестра продолжает его обходы и спасает от выстрела.',
    voice:
      'Вы — медсестра. Пока доктор жив, вы просто мирный. Если город потеряет доктора, ночные обходы перейдут к вам.',
    icon: 'cross',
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
    voice:
      'Вы — путана. Ночью вы приходите к одному игроку, и его ход не срабатывает. Если вы заблокируете дона, мафия не выстрелит.',
    icon: 'key',
    unique: true,
  },
  bodyguard: {
    id: 'bodyguard',
    name: 'Телохранитель',
    team: 'city',
    teamLabel: 'Город',
    tagline: 'Живой щит',
    description:
      'Ночью охраняет одного игрока. Если его попытаются убить, телохранитель погибает вместо него. Себя охранять нельзя. Доктор может спасти и телохранителя.',
    voice:
      'Вы — телохранитель. Ночью вы охраняете одного человека. Если его попытаются убить, вы погибнете вместо него. Себя охранять нельзя.',
    icon: 'shield',
    unique: true,
  },
  vigilante: {
    id: 'vigilante',
    name: 'Мститель',
    team: 'city',
    teamLabel: 'Город',
    tagline: 'Два патрона',
    description:
      'Ночью может стрелять в любого, кроме себя. Всего два патрона на партию: промах убивает невинного — и стрелка выдадут.',
    voice:
      'Вы — мститель. У вас два патрона на всю партию. Ночью вы можете убить любого, кроме себя. Помните: вы промахнуться не имеете права.',
    icon: 'target',
    unique: true,
  },
  hunter: {
    id: 'hunter',
    name: 'Охотник',
    team: 'city',
    teamLabel: 'Город',
    tagline: 'Выстрел после смерти',
    description:
      'Ночью помечает жертву. Если охотник погибнет за эту ночь, меченый уходит с ним. Помеченный жив — охотник стреляет в следующий раз.',
    voice:
      'Вы — охотник. Каждую ночь вы выбираете жертву. Если этой ночью умрёте вы, умрёт и он. Живы оба — ищите новую цель.',
    icon: 'scan-eye',
    unique: true,
  },
  lawyer: {
    id: 'lawyer',
    name: 'Адвокат',
    team: 'city',
    teamLabel: 'Город',
    tagline: 'Одна отмена приговора',
    description:
      'Раз за партию защищает игрока от казни: если город выберет его, приговор отменяется. Нельзя защитить себя. После использования роль ночью не просыпается.',
    voice:
      'Вы — адвокат. Один раз за партию вы защищаете игрока от казни. Если город выберет его, приговор будет отменён. Себя защитить нельзя.',
    icon: 'scale',
    unique: true,
  },
  mayor: {
    id: 'mayor',
    name: 'Мэр',
    team: 'city',
    teamLabel: 'Город',
    tagline: 'Двойной голос',
    description:
      'Ночью спит. На голосовании его голос считается за два. Город не знает, кто мэр, пока голоса не начнут сходиться.',
    voice:
      'Вы — мэр. У вас нет ночного хода, но ваш голос на голосовании считается за два. Используйте этот вес, чтобы город не ошибся.',
    icon: 'landmark',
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
    voice:
      'Вы — маньяк. Вы играете сами за себя. Ночью вы убиваете любого, кроме себя. Останьтесь один против одного — и город ваш.',
    icon: 'skull',
    unique: true,
  },
  jester: {
    id: 'jester',
    name: 'Шут',
    team: 'jester',
    teamLabel: 'Шут',
    tagline: 'Смерть на площади',
    description:
      'Играет сам за себя. Побеждает, если город казнит его днём. Ночью спит. Его смерть от мафии или маньяка — поражение.',
    voice:
      'Вы — шут. Вы играете сами за себя. Ваша цель — чтобы город казнил вас. Если вы погибнете ночью, вы проиграете. Смейтесь, путайте следы и ведите город к своей казни.',
    icon: 'drama',
    unique: true,
  },
};

export const ROLE_LIST: RoleId[] = [
  'citizen',
  'mafia',
  'don',
  'consigliere',
  'blackmailer',
  'sheriff',
  'sergeant',
  'doctor',
  'nurse',
  'harlot',
  'bodyguard',
  'vigilante',
  'hunter',
  'lawyer',
  'mayor',
  'maniac',
  'jester',
];

export const TEAM_LABEL: Record<Team, string> = {
  city: 'Город',
  mafia: 'Мафия',
  maniac: 'Маньяк',
  jester: 'Шут',
};

export const NIGHT_STEPS: NightStepKey[] = [
  'harlot',
  'bodyguard',
  'mafia',
  'donCheck',
  'consigliere',
  'blackmailer',
  'doctor',
  'lawyer',
  'sheriff',
  'vigilante',
  'hunter',
  'maniac',
];

export const STEP_ROLE: Record<NightStepKey, RoleId> = {
  harlot: 'harlot',
  bodyguard: 'bodyguard',
  mafia: 'mafia',
  donCheck: 'don',
  consigliere: 'consigliere',
  blackmailer: 'blackmailer',
  doctor: 'doctor',
  lawyer: 'lawyer',
  sheriff: 'sheriff',
  vigilante: 'vigilante',
  hunter: 'hunter',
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
  bodyguard: {
    title: 'Ночная охрана',
    hint: 'Разбудите телохранителя. Он выбирает, кого прикрыть собой. Себя охранять нельзя.',
    short: 'Телохранитель',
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
  consigliere: {
    title: 'Совет консильере',
    hint: 'Консильере узнаёт точную роль одного игрока.',
    short: 'Консильере',
  },
  blackmailer: {
    title: 'Компромат',
    hint: 'Шантажист выбирает жертву: завтра она не сможет голосовать.',
    short: 'Шантажист',
  },
  doctor: {
    title: 'Ночной обход',
    hint: 'Разбудите доктора. Он выбирает, кого лечить. Одного и того же игрока нельзя лечить две ночи подряд.',
    short: 'Доктор',
  },
  lawyer: {
    title: 'Защита адвоката',
    hint: 'Разбудите адвоката. Раз за партию он выбирает игрока, которого город не сможет казнить следующим днём.',
    short: 'Адвокат',
  },
  sheriff: {
    title: 'Проверка комиссара',
    hint: 'Разбудите комиссара. Он проверяет одного игрока: мафия он или нет.',
    short: 'Комиссар',
  },
  vigilante: {
    title: 'Пистолет мстителя',
    hint: 'Мститель выбирает цель. Патронов всего два — промах убивает мирного.',
    short: 'Мститель',
  },
  hunter: {
    title: 'Метка охотника',
    hint: 'Охотник помечает жертву. Если этой ночью он погибнет, жертва умрёт вместе с ним.',
    short: 'Охотник',
  },
  maniac: {
    title: 'Нож маньяка',
    hint: 'Разбудите маньяка. Он выбирает жертву. Себя убить нельзя.',
    short: 'Маньяк',
  },
};

export function isMafiaRole(role: RoleId | null): boolean {
  return role === 'mafia' || role === 'don' || role === 'consigliere' || role === 'blackmailer';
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
