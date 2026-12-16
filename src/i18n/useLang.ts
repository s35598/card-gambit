import { useSyncExternalStore } from 'react';
import { getLang, onLangChange, type Lang } from './lang';

export function useLang(): Lang {
  return useSyncExternalStore(onLangChange, getLang, () => 'en');
}
