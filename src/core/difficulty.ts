import { t } from '../i18n/lang';

export type DifficultyId = 'easy' | 'normal' | 'hard';

export interface DifficultyDef {
  id: DifficultyId;
  /** Multiplies every blind's score target. */
  targetMult: number;
  /** Extra starting money. */
  moneyBonus: number;
}

export const DIFFICULTIES: Record<DifficultyId, DifficultyDef> = {
  easy: { id: 'easy', targetMult: 0.75, moneyBonus: 3 },
  normal: { id: 'normal', targetMult: 1, moneyBonus: 0 },
  hard: { id: 'hard', targetMult: 1.3, moneyBonus: 0 },
};

export const DIFFICULTY_LIST: readonly DifficultyId[] = ['easy', 'normal', 'hard'];

export function isDifficultyId(value: unknown): value is DifficultyId {
  return typeof value === 'string' && value in DIFFICULTIES;
}

/** Old saves have no difficulty: they count as normal. */
export function difficultyOf(state: { difficulty?: DifficultyId | null }): DifficultyDef {
  return DIFFICULTIES[state.difficulty ?? 'normal'] ?? DIFFICULTIES.normal;
}

export function difficultyName(id: DifficultyId): string {
  if (id === 'easy') return t('Easy');
  if (id === 'hard') return t('Hard');
  return t('Normal');
}
