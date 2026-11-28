import type { ExpenseCategory } from './enums.js';

/**
 * Identidade visual, a mesma na web e no app. O app usa estes valores direto; a web os repete em
 * variáveis CSS, e um teste dela garante que continuam iguais.
 */
export const PALETTE = {
  light: {
    background: '#f3f6f4',
    surface: '#ffffff',
    surfaceMuted: '#eaf0ed',
    border: '#d9e3de',
    text: '#10201a',
    muted: '#51635b',
    primary: '#0b7a55',
    primaryStrong: '#075e41',
    primarySoft: '#daf2e6',
    onPrimary: '#ffffff',
    negative: '#b93a24',
    negativeSoft: '#fce8e3',
    warning: '#855608',
    heroFrom: '#08503a',
    heroTo: '#0b7050',
    onHero: '#ffffff',
    onHeroMuted: '#d3f1e4',
  },
  dark: {
    background: '#0b1310',
    surface: '#141f1b',
    surfaceMuted: '#1d2b25',
    border: '#2a3d35',
    text: '#e9f2ee',
    muted: '#9db3a9',
    primary: '#3acb93',
    primaryStrong: '#62dcab',
    primarySoft: '#17392c',
    onPrimary: '#04231a',
    negative: '#ff927b',
    negativeSoft: '#3c2019',
    warning: '#f2b84b',
    heroFrom: '#0d3f2f',
    heroTo: '#12694c',
    onHero: '#ffffff',
    onHeroMuted: '#c4eadb',
  },
} as const;

export type ColorName = keyof typeof PALETTE.light;

/** Séries dos gráficos, validadas para daltonismo e contraste sobre os cartões de cada tema. */
export const CHART_SERIES = {
  light: ['#2a78d6', '#eb6834'],
  dark: ['#3987e5', '#d95926'],
} as const;

interface Tint {
  /** Cor do ícone. */
  ink: string;
  /** Fundo atrás dele. */
  background: string;
}

const tint = (ink: string, background: string): Tint => ({ ink, background });

/** Cada categoria tem a sua cor; o ícone e o nome também a identificam. */
export const CATEGORY_TINTS: Record<ExpenseCategory, { light: Tint; dark: Tint }> = {
  FOOD: { light: tint('#a84a0a', '#fdeadb'), dark: tint('#ffb078', '#3a2516') },
  GROCERIES: { light: tint('#3b730f', '#e6f4d8'), dark: tint('#a8e06b', '#23341a') },
  HOUSING: { light: tint('#3b4bab', '#e5e8fb'), dark: tint('#aab6ff', '#222850') },
  UTILITIES: { light: tint('#7a5d00', '#faefc4'), dark: tint('#f0cf4d', '#352e10') },
  TRANSPORT: { light: tint('#115a9e', '#deedfc'), dark: tint('#7cc0ff', '#142e46') },
  ACCOMMODATION: { light: tint('#73399e', '#f0e3fa'), dark: tint('#d3a6f5', '#301f40') },
  LEISURE: { light: tint('#a52663', '#fce2ee'), dark: tint('#ff9cc7', '#3f1b2d') },
  HEALTH: { light: tint('#aa2a37', '#fce3e5'), dark: tint('#ff9aa3', '#401c21') },
  SHOPPING: { light: tint('#0d666a', '#daf1f1'), dark: tint('#6fd8dc', '#133332') },
  OTHER: { light: tint('#4a5c55', '#e7edea'), dark: tint('#afc0b9', '#25322d') },
};

/** Nome do ícone na biblioteca Lucide, usada pelas duas interfaces. */
export const CATEGORY_ICONS = {
  FOOD: 'Utensils',
  GROCERIES: 'ShoppingBasket',
  HOUSING: 'House',
  UTILITIES: 'Lightbulb',
  TRANSPORT: 'Car',
  ACCOMMODATION: 'BedDouble',
  LEISURE: 'PartyPopper',
  HEALTH: 'HeartPulse',
  SHOPPING: 'ShoppingBag',
  OTHER: 'Receipt',
} as const satisfies Record<ExpenseCategory, string>;

/** Fundos de avatar, todos com contraste suficiente para texto branco. */
export const AVATAR_COLORS = [
  '#0b7a55',
  '#1565b0',
  '#7b3fa8',
  '#b02a6b',
  '#a84a0a',
  '#0f6f73',
  '#3f51b5',
  '#855608',
] as const;

/** A mesma pessoa tem sempre a mesma cor, em qualquer tela. */
export function avatarColor(id: string): string {
  let sum = 0;
  for (const char of id) sum = (sum * 31 + char.codePointAt(0)!) % 100_003;
  return AVATAR_COLORS[sum % AVATAR_COLORS.length]!;
}

/** `Ana Souza` vira `AS`; um nome só, a primeira letra. */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const picked = words.length > 1 ? [words[0]!, words.at(-1)!] : words;
  return picked.map((word) => [...word][0]!.toLocaleUpperCase('pt-BR')).join('') || '?';
}
