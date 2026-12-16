/**
 * Boss dialogue for the portrait (character) bosses: a short pre-fight
 * exchange on the Boss Intro, a taunt when the player plays a weak hand, a
 * line when the boss is beaten and one when the boss wins the run.
 *
 * Pure data + deterministic pickers (same seed + ante → same lines), so a
 * replayed seed tells the same story.
 */
import type { BossId } from '../core/blinds';
import { streamRng } from '../core/rng';

export interface BossDialogue {
  /** Alternative intro scripts; each is 2–3 lines shown one after another. */
  intro: string[][];
  /** Mid-fight jabs when the player scores a weak hand. */
  taunt: string[];
  /** The player beat the boss. */
  defeat: string[];
  /** The boss ended the run. */
  victory: string[];
}

export const BOSS_DIALOGUE: Partial<Record<BossId, BossDialogue>> = {
  depo_canavari: {
    intro: [
      ['Depoya hoş geldin.', 'Burada her kart sayılır. Fazlalıklar rafa kalkar.', 'Sayım başlasın!'],
      ['Yine mi sen? Envanterinde bir eksik var gibi.', "Kicker'larını rafın en dibine koyacağım."],
    ],
    taunt: ['Bu el mi? Bunu iade bile almam.', 'Rafa kaldırıyorum bunu.', 'Stokta yok, kardeşim.'],
    defeat: ['Sayım... tutmadı. Depo kapandı.', 'Raflar boşaldı... nasıl olur?'],
    victory: ['Fazlalık olarak kaydedildin. Raf 7, en alt göz.', 'Sayım tamam. Sen eksik çıktın.'],
  },
  doktor: {
    intro: [
      ['Sakin ol. Bu sadece küçük bir operasyon.', 'En zayıf kartın... onu ben alacağım.', 'Neşter hazır.'],
      ['Her hayat eşit değerdedir.', 'Ama en düşük kartın? O masaya yatıyor.'],
    ],
    taunt: ['Nabız düşüyor...', 'Teşhis: zayıf el.', 'Hemşire, anestezi.'],
    defeat: ['Operasyon başarısız... Demek iyileşen sendin.', 'Elim titredi. Bu ilk kez oluyor.'],
    victory: ['Teşhis: kaybetmek. Tedavi yok.', 'Saat ölümü... şimdi.'],
  },
  ev_genci: {
    intro: [
      ['Kanka buzdolabında bir kart vardı, ben yedim.', 'Eline bir kart eksik gelecek, kusura bakma.', 'Bulaşıklar da senin bu arada.'],
      ['Kira yarı yarıya demiştik ama...', 'Bu el de benden kanka.'],
    ],
    taunt: ['Kanka bu ne ya, ben uykumda daha iyi oynarım.', 'Çay koydum, sen de kendine gel.', 'Bir kartını daha yesem fark etmezdi.'],
    defeat: ['Tamam tamam, bulaşıkları ben yıkarım.', 'Kanka helal, faturalar benden.'],
    victory: ['Kanka sen git yat, ben oynarım senin yerine.', 'Kart da benim, kanepe de benim artık.'],
  },
  bingol: {
    intro: [
      ['Göle hoş geldin.', 'Her elde bir renk suya düşer. Hangisi? Göl bilir.', 'Yüzmeyi biliyor musun?'],
      ['Bu göl kartları sever.', 'Bakalım bugün hangi renk boğulacak.'],
    ],
    taunt: ['Glu glu...', 'Kartların dibe çöküyor.', 'Su soğuk mu? Alışırsın.'],
    defeat: ['Göl sakinleşti... bu sefer kazandın.', 'Kıyıya vurdun. Tebrikler.'],
    victory: ['Glu glu. Kartların da sen de dipte.', 'Göl seni de aldı.'],
  },
  mega_depo: {
    intro: [
      ['Küçük depoyu geçtin diye sevinme.', 'Ben MEGA depoyum. Jokerlerini de rafa kaldırırım.', 'Envanter: SENSİN.'],
      ['Forkliftler hazır.', 'Her iki elde bir jokerin rafa gidiyor.'],
    ],
    taunt: ['Bunu paletlerim, merak etme.', 'İndirim reyonuna gidiyor bu el.', 'MEGA zayıf!'],
    defeat: ['İmkansız... stok sayımı... SIFIR!', 'Depo... boşaltıldı...'],
    victory: ['Seni de stoğa ekledim. Barkodun hazır.', 'Toptan kaybettin.'],
  },
  jojo: {
    intro: [
      ['Za Warudo!', 'Zaman durdu. İlk kartın donmuş halde.', 'Kıpırdayamıyorsun, değil mi?'],
      ['Yare yare...', 'İlk kartını çoktan dondurdum.'],
    ],
    taunt: ['Muda muda muda!', 'Zaman benim, el de benim.', 'Bu kadar mı?'],
    defeat: ['Zaman... yeniden akıyor... NANİ?!', 'Buz eridi... benim gururum da.'],
    victory: ['Ve zaman yeniden akar. Sen çoktan kaybettin.', 'Donmuş kaldın.'],
  },
  kopek: {
    intro: [
      ['Hav. Pardon, iyi akşamlar.', 'Kartlarınızdan ikisini ters çevirdim, beyefendi.', 'Hangisi hangisi? Tahmin edin bakalım.'],
      ['Şapkamı çıkarıyorum.', 'Kartlarınızı da ters çeviriyorum. Hav.'],
    ],
    taunt: ['Hav hav! Pardon, güldüm.', 'Kuyruğum bile sizden iyi oynar.', 'Beyefendi, bu el olmadı.'],
    defeat: ['Hav... Kılığım çözüldü. Tebrikler.', 'Kemiğimi hak ettiniz, beyefendi.'],
    victory: ['Kemik benim, masa benim. İyi geceler.', 'Hav. Oyun bitti, beyefendi.'],
  },
  emlakci: {
    intro: [
      ['Ah, yeni bir kiracı.', 'Bu masanın her santimi bana ait, evlat.', 'Ve kaçırdığın her el... faiziyle geri döner.'],
      ['Monoklümün ardından her şeyi görürüm.', 'Kira her elde yüzde on artar. Bileşik faiz, sevgili misafirim.'],
    ],
    taunt: ['Faiz işliyor, tik tak.', 'Borcun büyüyor, evlat.', 'Bu elle kiranı bile ödeyemezsin.'],
    defeat: ['İmkansız... Hesap defterim... sıfırlandı!', 'Bu kule... yıkılmaz sanıyordum.'],
    victory: ['Tahliye kararın hazır. Anahtarları bırak.', 'Senin de bir fiyatın vardı. Ödedim.'],
  },
  hoca: {
    intro: [
      ['Evren bir denklemdir.', 'Ve denklemimde tam beş kart vardır. Ne eksik, ne fazla.', 'Kanıtla bakalım.'],
      ['Gözlüklerim parlıyor, değil mi?', 'Çünkü sonucu çoktan hesapladım: kaybedeceksin.'],
    ],
    taunt: ['Yanlış. Baştan yaz.', 'Bu el bir hata payı bile değil.', 'Olasılığın sıfıra yaklaşıyor.'],
    defeat: ['Bu... bu teoremde bir hata var!', 'Gözlüğüm çatladı... hesabım da.'],
    victory: ['Q.E.D. Kanıt tamamlandı.', 'Sonuç: sen. Eksi sonsuz.'],
  },
  bekci: {
    intro: [
      ['Gece benimdir.', 'Karanlıkta bekleyen her kart... sokağa atılır.', 'Kargam izliyor. Kaçamazsın.'],
      ['Sokağa çıkma yasağı başladı.', 'Elinde tuttuğun ne varsa, bırak.'],
    ],
    taunt: ['Karga senin için öttü.', 'Fener sönüyor, sen de.', 'Bu saatte bu el mi?'],
    defeat: ['Şafak söktü... nöbetim bitti.', 'Fenerim söndü. Geç, yolcu.'],
    victory: ['Gece seni yuttu.', 'Karga da gördü. Herkes görecek.'],
  },
  okey_dayi: {
    intro: [
      ['Ciao, amico.', 'Masaya oturduğun anda en iyi kartın çoktan cebimdeydi.', 'Fark etmedin bile, değil mi?'],
      ['Eldivenlerim altın, parmaklarım ipek.', 'En yüksek kartın... artık benim.'],
    ],
    taunt: ['Bellissimo... ama benim için değil.', 'Bunu da çalsam mı? Değmez.', 'Cebin delik, amico.'],
    defeat: ['Mamma mia... beni soyan sen misin?!', 'Eldivenlerim... kirlendi.'],
    victory: ['Grazie. Cüzdanın da bende bu arada.', 'Arrivederci, amico.'],
  },
  kaynana: {
    intro: [
      ['Ah... sen misin? Beklediğimden de vasat.', 'Süslü kartların bu evde hiçbir şey ifade etmez.', 'Mirasımdan pay yok sana.'],
      ['Yelpazemi kapattığımda hükmüm kesinleşir.', 'Tüm geliştirmelerin... mirastan men edildi.'],
    ],
    taunt: ['Ne kadar... sıradan.', 'Annen bunu görse utanırdı.', 'Yelpazemle bile daha iyi oynarım.'],
    defeat: ['Hmph... Belki de vasiyetimi yeniden yazmalıyım.', 'Bu aile... seni hak etmiyordu.'],
    victory: ['Mirasın bu kadar. Kapı orada.', 'Ben demiştim. Hep derim.'],
  },
};

/** Typewriter blip pitch per boss (1 = neutral). */
const BOSS_VOICE: Partial<Record<BossId, number>> = {
  depo_canavari: 0.7,
  mega_depo: 0.55,
  doktor: 0.9,
  ev_genci: 1.15,
  bingol: 0.85,
  jojo: 1,
  kopek: 1.35,
  emlakci: 1.1,
  hoca: 0.95,
  bekci: 0.8,
  okey_dayi: 0.65,
  kaynana: 1.45,
};

export function bossVoice(boss: BossId | null | undefined): number {
  return (boss && BOSS_VOICE[boss]) || 1;
}

export function bossDialogue(boss: BossId | null | undefined): BossDialogue | null {
  if (!boss) return null;
  return BOSS_DIALOGUE[boss] ?? null;
}

/** Intro script for this fight (stable for seed + ante). */
export function pickBossIntro(boss: BossId, seed: string, ante: number): string[] {
  const d = bossDialogue(boss);
  if (!d || d.intro.length === 0) return [];
  return streamRng(seed, 'boss-dialogue', ante).pick(d.intro);
}

export type BossLineKind = 'taunt' | 'defeat' | 'victory';

/** One line of the given kind; `n` lets repeated taunts in a fight differ. */
export function pickBossLine(boss: BossId, kind: BossLineKind, seed: string, ante: number, n = 0): string | null {
  const d = bossDialogue(boss);
  const pool = d?.[kind];
  if (!pool || pool.length === 0) return null;
  return streamRng(seed, `boss-${kind}`, ante, n).pick(pool);
}

/** Typewriter: how many characters are visible after `elapsedMs`. */
export function typedChars(line: string, elapsedMs: number, msPerChar = 28): number {
  if (elapsedMs <= 0) return 0;
  return Math.min(Array.from(line).length, Math.floor(elapsedMs / msPerChar));
}
