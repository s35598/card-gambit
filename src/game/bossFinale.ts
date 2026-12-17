/**
 * Final showdown scripts (Eren, 2026-12-17): there is no separate final boss
 * any more. Whichever favourite lands on Ante 8 opens with one of these
 * instead of its everyday intro, often with another favourite dropping in.
 */
import type { BossId } from '../core/blinds';
import type { IntroLine } from './bossDialogue';

export const FINAL_INTRO: Partial<Record<BossId, IntroLine[][]>> = {
  henrik: [
    [
      'Adım Kaval. Henrik Kaval. Ve bu son görevim.',
      { speaker: 'toni', text: 'Ajan! Bu masa benim şehrimde!' },
      'Bıyığım bu gece hiç sarkmayacak. Seninki gibi değil.',
    ],
    [
      'Merkez bana tek bir dosya verdi: senin dosyan.',
      { speaker: 'player', text: 'Kalın mı bari?' },
      'Sekiz ante kalınlığında. Bu gece kapanıyor.',
    ],
  ],
  toni: [
    [
      'Sekiz masa geçtin. Hepsi benim şehrimdeydi.',
      { speaker: 'cowboy', text: 'Bu adamın haracını ben de ödedim, evlat. Dikkat et.' },
      'Son masa, son haraç. Bu sefer tamamını alırım.',
    ],
    [
      'Dünya benim. Bu gece bunu sana da kanıtlayacağım.',
      { speaker: 'player', text: 'Dünyan bir kumarhane masası mı?' },
      'Benim olan her yer dünyadır.',
    ],
  ],
  pornolef: [
    [
      'Son düelloya hoş geldin!',
      { speaker: 'avdol', text: 'Pornolef, bu sefer acele etme.' },
      'Etmeyeceğim! Gümüş kılıcım bu gece her kartını tek tek keser!',
    ],
    [
      'Bir şövalye son savaşa saçını tarayarak gelir.',
      { speaker: 'player', text: 'Ben de kartlarımı karıştırarak geldim.' },
      'O halde onurlu bir son olsun!',
    ],
  ],
  avdol: [
    [
      { speaker: 'pornolef', text: 'MUHAMMAD AVDOL!!' },
      'YES I AM!',
      'Ateş bana bu masayı çoktan gösterdi. Son elini bile biliyorum.',
    ],
    [
      { speaker: 'pornolef', text: 'MUHAMMAD AVDOL!!' },
      'YES I AM!',
      'Sekizinci kehanet en sıcağıdır. Yanmaya hazır ol.',
    ],
  ],
  cowboy: [
    [
      'Pekâlâ... uzun bir yoldu. Sonunda bu masaya geldik.',
      { speaker: 'henrik', text: 'Kovboy, bu benim görevim olmalıydı.' },
      'Sıraya gir, bıyıklı. Son kurşunlar benim.',
    ],
    [
      'Bu kasabada son bir hesap kaldı. Seninle benim aramda.',
      { speaker: 'player', text: 'Kartlarım hazır.' },
      'Benim tabancam da. En iyi iki kartın, son kez.',
    ],
  ],
  depo_canavari: [
    [
      'Yıl sonu sayımı! En büyük sayım bu!',
      { speaker: 'doktor', text: 'Depocu, sakin ol. Nabzın çok yükseldi.' },
      'Raflar dolu, Doktor. Bu oyuncu en alt göze gidiyor!',
    ],
    [
      'Sekiz ante boyunca seni stoktan düşmeye çalıştım.',
      { speaker: 'player', text: 'Ben hâlâ buradayım.' },
      'O zaman son sayım. Kicker kalmayacak.',
    ],
  ],
  doktor: [
    [
      'Son ameliyat. En zor vaka sensin.',
      { speaker: 'depo_canavari', text: 'Doktor, kestiğin kartları bana gönder, rafa koyarım.' },
      'Bu gece hiçbir şey rafa kalkmıyor. Hepsi masada kalacak.',
    ],
    [
      'Sekiz ante. Nabzın hâlâ güçlü.',
      { speaker: 'player', text: 'Hiç bu kadar sağlıklı olmamıştım.' },
      'Bunu son operasyondan sonra konuşalım.',
    ],
  ],
  ev_genci: [
    [
      'Gencim sekizinci ante oldu, kira günü geldi.',
      { speaker: 'gattozu', text: 'Kira mı? Bu gooner kiranı bile ödeyemez.' },
      'gattozu0 sus. Gencim bu gece bulaşıklar kimdeyse ev onun.',
    ],
    [
      'Gencim son el bu. Buzdolabında tek kart kaldı.',
      { speaker: 'player', text: 'Onu da yiyeceksin değil mi?' },
      'Yemek değil gencim, final yemeği bu.',
    ],
  ],
  gattozu: [
    [
      'Son masa, gooner. Ceplerim hazır.',
      { speaker: 'ev_genci', text: 'Gencim yine kimin kartlarını cebe attın?' },
      'Bu gooner\'ın. En iyi kartı, son kez. You are gooner.',
    ],
    [
      'Sekiz ante geldin, gooner. Etkilendim. Biraz.',
      { speaker: 'player', text: 'Kartlarımı geri ver.' },
      'Vermem. You are gooner.',
    ],
  ],
};

/** The final-showdown scripts for a boss (empty when it has none). */
export function finalIntroPool(boss: BossId): IntroLine[][] {
  return FINAL_INTRO[boss] ?? [];
}
