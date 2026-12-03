import { DifficultyTier, LevelDef } from '../types/game';
import { TIER1_BEGINNER } from './tier1Beginner';
import { TIER2_EASY } from './tier2Easy';
import { TIER3_MEDIUM } from './tier3Medium';
import { TIER4_HARD } from './tier4Hard';
import { TIER5_VERY_HARD } from './tier5VeryHard';
import { TIER6_EXTREME } from './tier6Extreme';
import { TIER7_PRO_TROLL } from './tier7ProTroll';

export const ALL_LEVELS: LevelDef[] = [
  ...TIER1_BEGINNER,
  ...TIER2_EASY,
  ...TIER3_MEDIUM,
  ...TIER4_HARD,
  ...TIER5_VERY_HARD,
  ...TIER6_EXTREME,
  ...TIER7_PRO_TROLL,
];

export function getLevelById(id: number): LevelDef {
  return ALL_LEVELS.find((lvl) => lvl.id === id) ?? ALL_LEVELS[0];
}

export const TIER_ORDER: DifficultyTier[] = [
  'Beginner',
  'Easy',
  'Medium',
  'Hard',
  'Very Hard',
  'Extreme',
  'Professional Troll',
];

export interface TierTheme {
  tier: DifficultyTier;
  range: string;
  bgTop: string;
  bgBottom: string;
  tileMain: string;
  tileTop: string;
  tileBorder: string;
  accent: string;
}

export const TIER_THEMES: Record<DifficultyTier, TierTheme> = {
  Beginner: {
    tier: 'Beginner',
    range: 'Levels 1–10',
    bgTop: '#241F1C',
    bgBottom: '#181412',
    tileMain: '#C89B6E',
    tileTop: '#E6BA8A',
    tileBorder: '#8D6642',
    accent: '#F59E0B',
  },
  Easy: {
    tier: 'Easy',
    range: 'Levels 11–20',
    bgTop: '#172320',
    bgBottom: '#101816',
    tileMain: '#4F7A65',
    tileTop: '#76A98E',
    tileBorder: '#315041',
    accent: '#10B981',
  },
  Medium: {
    tier: 'Medium',
    range: 'Levels 21–35',
    bgTop: '#17212C',
    bgBottom: '#0F161E',
    tileMain: '#4E6E8E',
    tileTop: '#759BC0',
    tileBorder: '#2E465E',
    accent: '#38BDF8',
  },
  Hard: {
    tier: 'Hard',
    range: 'Levels 36–50',
    bgTop: '#27171B',
    bgBottom: '#180E11',
    tileMain: '#9D4452',
    tileTop: '#C96877',
    tileBorder: '#692833',
    accent: '#F43F5E',
  },
  'Very Hard': {
    tier: 'Very Hard',
    range: 'Levels 51–70',
    bgTop: '#1E182E',
    bgBottom: '#130F1F',
    tileMain: '#6D5299',
    tileTop: '#9577C7',
    tileBorder: '#473369',
    accent: '#A855F7',
  },
  Extreme: {
    tier: 'Extreme',
    range: 'Levels 71–90',
    bgTop: '#271612',
    bgBottom: '#160B09',
    tileMain: '#A64B2A',
    tileTop: '#D96B43',
    tileBorder: '#6B2C16',
    accent: '#FB923C',
  },
  'Professional Troll': {
    tier: 'Professional Troll',
    range: 'Levels 91–100',
    bgTop: '#191418',
    bgBottom: '#0D0A0D',
    tileMain: '#38323B',
    tileTop: '#E11D48',
    tileBorder: '#1E1920',
    accent: '#E11D48',
  },
};
