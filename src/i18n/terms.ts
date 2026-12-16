import type { Rarity } from '../core/wildcards';
import { getLang, t } from './lang';

const RARITY_TR: Record<Rarity, string> = {
  common: 'yaygın',
  uncommon: 'sıradışı',
  rare: 'nadir',
  legendary: 'efsanevi',
};

/** Lower-case rarity word ("rare" / "nadir"). */
export function rarityLabel(r: Rarity): string {
  return getLang() === 'tr' ? RARITY_TR[r] : r;
}

/** "rare wild card" / "nadir joker". */
export function rarityKind(r: Rarity): string {
  return t('{rarity} wild card', { rarity: rarityLabel(r) });
}

/**
 * Score popup labels come from the rules engine in English ("+4 Mult",
 * "×2 Tempo", "Red Seal!"). Translate them for display.
 */
const LABEL_WORDS: Record<string, string> = {
  Mult: 'Çarpan',
  Chips: 'Fiş',
  Mirror: 'Ayna',
  Diet: 'Diyet',
  Ante: 'Ante',
  Quads: 'Kare',
  'Last Call': 'Son Sipariş',
  'House Band': 'Ful Orkestrası',
  'Twin Suns': 'İkiz Güneş',
  Tempo: 'Tempo',
  Straight: 'Kent',
  Legend: 'Efsane',
  Stack: 'Yığın',
  Crystal: 'Kristal',
  Ace: 'As',
  Prism: 'Prizma',
  Charged: 'Yüklü',
  Etched: 'Kazınmış',
  'Suit Sync': 'Takım Uyumu',
  Iron: 'Demir',
  Flush: 'Renk',
  Miser: 'Cimri',
  Lucky: 'Şans',
  Gilded: 'Yaldız',
  Gold: 'Altın',
  Foil: 'Folyo',
  Holo: 'Holo',
  Polychrome: 'Polikrom',
  'Gold Seal': 'Altın Mühür',
};

const LABEL_WHOLE: Record<string, string> = {
  Operated: 'Ameliyat',
  Frozen: 'Donduruldu',
  'Okey!': 'Okey!',
  Debuffed: 'Etkisiz',
  'Red Seal!': 'Kırmızı Mühür!',
  'Again!': 'Tekrar!',
  'Repeated hand ×0': 'Tekrar el ×0',
  'Shattered!': 'Kırıldı!',
  'Sliced!': 'Kesildi!',
  'Shot!': 'Vuruldu!',
  'Broke ×0.5': 'Meteliksiz ×0.5',
  'Foreseen ×0': 'Kehanet ×0',
};

export function scoreLabel(label: string): string {
  if (getLang() !== 'tr' || !label) return label;
  if (LABEL_WHOLE[label]) return LABEL_WHOLE[label];
  let m = /^Rolled (\d+)\+(\d+): (.*)$/.exec(label);
  if (m) return `Zar ${m[1]}+${m[2]}: ${scoreLabel(m[3])}`;
  m = /^Audit: (.*)$/.exec(label);
  if (m) return `Denetim: ${m[1]}`;
  m = /^Protection: (.*)$/.exec(label);
  if (m) return `Haraç: ${m[1]}`;
  m = /^Doubles (.*)$/.exec(label);
  if (m) return `Çift zar ${m[1]}`;
  m = /^Heads (.*)$/.exec(label);
  if (m) return `Yazı ${m[1]}`;
  m = /^Tails (.*)$/.exec(label);
  if (m) return `Tura ${m[1]}`;
  m = /^([+×$\-−\d.,\s]+)(.+)$/.exec(label);
  if (m && LABEL_WORDS[m[2].trim()]) return `${m[1]}${LABEL_WORDS[m[2].trim()]}`;
  return label;
}
