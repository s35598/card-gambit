/**
 * Boss dialogue for the portrait (character) bosses: a short pre-fight
 * exchange on the Boss Intro, a taunt when the player plays a weak hand, a
 * line when the boss is beaten and one when the boss wins the run.
 *
 * Pure data + deterministic pickers (same seed + ante → same lines), so a
 * replayed seed tells the same story.
 */
import { isFinalAnte, type BossId, type BossPortraitMood } from '../core/blinds';
import type { ChipWave } from '../audio/chiptune';
import { streamRng, type Rng } from '../core/rng';
import { BOSS_BANTER, PLAYER_BRAGS, PLAYER_GLOATS, PLAYER_RETORTS } from './bossBanter';
import { BOSS_BANTER_MORE } from './bossBanterMore';
import { BOSS_TALK_EXTRA } from './bossTalkExtra';
import { finalIntroPool } from './bossFinale';
import { lineKey, type LineMemory } from './dialogueMemory';

/** Who says a line: a boss, or the player's own character. */
export type Speaker = BossId | 'player';

/** An intro line: spoken by the boss, or by a guest (`speaker`) who drops in. */
export type IntroLine = string | { speaker: Speaker; text: string };

/** One turn of a mid-fight exchange. */
export interface SpeechTurn {
  speaker: Speaker;
  text: string;
}

/** The player's typewriter voice (between the deep and the squeaky bosses). */
export const PLAYER_VOICE = 1.2;

export interface BossDialogue {
  /** Alternative intro scripts; each is 2–3 lines shown one after another. */
  intro: IntroLine[][];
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
      ['Gencim buzdolabında bir kart vardı, ben yedim.', 'Eline bir kart eksik gelecek, kusura bakma.', 'Bulaşıklar da senin bu arada.'],
      ['Kira yarı yarıya demiştik ama...', 'Bu el de benden gencim.'],
    ],
    taunt: ['Gencim bu ne ya, ben uykumda daha iyi oynarım.', 'Çay koydum, sen de kendine gel.', 'Bir kartını daha yesem fark etmezdi.'],
    defeat: ['Tamam tamam, bulaşıkları ben yıkarım.', 'Gencim helal, faturalar benden.'],
    victory: ['Gencim sen git yat, ben oynarım senin yerine.', 'Kart da benim, kanepe de benim artık.'],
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
  mei: {
    intro: [
      ['Masaya hoş geldin.', 'Kurallar basit: aynı numarayı iki kere yutmam.', 'Kartlar dağıtılıyor.'],
      ['Bahisler kapandı.', 'Aynı eli tekrar oynarsan kasaya bağış yapmış olursun.'],
    ],
    taunt: ['Kasa bunu kabul etmiyor.', 'Bunu daha önce gördüm. Sıkıcı.', 'Bahsini düşür istersen.'],
    defeat: ['Hmm. Bu masa senindi.', 'Kasa bu eli kaybetti... bu seferlik.'],
    victory: ['Kasa her zaman kazanır, tatlım.', 'Fişlerini bırakıp kalkabilirsin.'],
  },
  audrey: {
    intro: [
      ['Hesap defterlerini kontrol ettim.', 'Oynadığın her kart için bir dolar kesiyorum.', 'Makbuz istersen ayrıca öde.'],
      ['Denetim başladı.', 'Her kartın bir bedeli var. Sende ne kadar var?'],
    ],
    taunt: ['Bu gider kalemi hiç verimli değil.', 'Bütçen açık veriyor.', 'Kırmızı kalemle işaretledim.'],
    defeat: ['Rakamlar... tutuyor. İnanılmaz.', 'Denetimden temiz çıktın. Şimdilik.'],
    victory: ['İflasın tescil edildi.', 'Borcun faiziyle birlikte dosyana işlendi.'],
  },
  gattozu: {
    intro: [
      ['Selam.', 'En iyi kartın bende artık, cebimde duruyor.', 'You are gooner.'],
      ['Elindeki o As var ya...', 'Benim oldu bile. You are gooner.'],
    ],
    taunt: ['You are gooner.', 'Bu ne, you are gooner.', 'Hahaha, gooner.'],
    defeat: ['Tamam tamam, cebimi boşalttım. Yine de gooner sensin.', 'Bu seferlik yakaladın beni, gooner.'],
    victory: ['Dedim sana. You are gooner.', 'You are gooner. Kartların da bende kaldı.'],
  },
  finn: {
    intro: [
      ['İsim listede yok.', 'Her elden sonra iki kartını kapı dışarı ederim.', 'Sorun çıkarma.'],
      ['Burası özel bir masa, ahbap.', 'Kartlarından bazıları içeri giremez.'],
    ],
    taunt: ['Dışarı!', 'Bu el kıyafet kurallarına uymuyor.', 'Bir daha deneme bile.'],
    defeat: ['Tamam, geçebilirsin. Sadece bu gece.', 'İyi dövüştün, ahbap.'],
    victory: ['Kapı orada. Bir daha gelme.', 'Seni de kapı dışarı ettim.'],
  },
  lola: {
    intro: [
      ['Son sipariş, canım!', 'Bu turda sadece iki elin var.', 'Ne içiyorsun?'],
      ['Bar kapanıyor.', 'Hızlı ol, iki elden sonra ışıklar sönüyor.'],
    ],
    taunt: ['Bu el çok sulandırılmış.', 'Buzu bile erimiş.', 'Hesabı isteyeyim mi?'],
    defeat: ['Bu benden, ikram.', 'Tamam, bir tur daha açıyorum.'],
    victory: ['Bar kapandı, tatlım.', 'Sandalyeleri masaya kaldırıyorum.'],
  },
  sal: {
    intro: [
      ['Borcunu hatırlıyorum, evlat.', 'Masayı geçemediğin her el, faiz yüzde on artar.', 'Sal amca hep alır.'],
      ['Bugün ödeme günü.', 'Gecikirsen faiz işler. Sonra da başka şeyler.'],
    ],
    taunt: ['Faiz işliyor, evlat.', 'Tık tık. Sayaç dönüyor.', 'Bu ödemeyi karşılamaz.'],
    defeat: ['Borcun... silindi. Bu kez.', 'Peki evlat. Ödeştik.'],
    victory: ['Senet imzalandı. Artık benimsin.', 'Faiz faizi doğurdu.'],
  },
  nia: {
    intro: [
      ['Destede kaç kart kaldığını biliyorum.', 'O yüzden bu turda atma yok.', 'Ne geliyorsa onunla oynayacaksın.'],
      ['Sayıyorum... bitti.', 'Atabileceğin bir kart yok. Hesapladım.'],
    ],
    taunt: ['Tahmin ettiğim gibi.', 'Olasılık senden yana değil.', 'Sayılara güvenmeliydin.'],
    defeat: ['Hesabımda bir hata var...', 'Bunu saymamıştım.'],
    victory: ['Her şey hesapladığım gibi.', 'Sayılar yalan söylemez.'],
  },
  kenji: {
    intro: [
      ['Örneklem küçükse sonuç anlamsızdır.', 'Her elde tam beş kart istiyorum.', 'Veri toplayalım.'],
      ['Hipotez: kaybedeceksin.', 'Beş kartlık örneklemlerle test edeceğim.'],
    ],
    taunt: ['İstatistiksel olarak anlamsız.', 'Standart sapma çok yüksek.', 'Bu bir aykırı değer.'],
    defeat: ['Hipotezim reddedildi...', 'Verilerimi yeniden gözden geçirmeliyim.'],
    victory: ['Sonuç anlamlı: kaybettin.', 'P-değeri sıfır. Kesin kayıp.'],
  },
  emil: {
    intro: [
      ['Yeni icadım hazır!', 'Her elde jokerlerinden birinin devresini yakacağım.', 'Bzzzt!'],
      ['Ah, bir denek!', 'Jokerlerin biraz kısa devre yapabilir. Bilim için!'],
    ],
    taunt: ['Bzzzt! Hata!', 'Deney başarısız. Senin için.', 'Voltaj yetersiz!'],
    defeat: ['Makinem... patladı!', 'Tekrar çizim masasına...'],
    victory: ['Eureka! Kaybettin!', 'Deney başarılı. Sen başarısız.'],
  },
  slim: {
    intro: [
      ['Bahisler açık, oranlar benden yana.', 'Elinden bir kart aldım. Komisyon.', 'Kim oynuyor?'],
      ['Sana bire on veriyorum.', 'Ama elin bir kart eksik başlıyor.'],
    ],
    taunt: ['Oranlar düşüyor.', 'Bu atı kimse oynamaz.', 'Kuponun yattı.'],
    defeat: ['Sürpriz sonuç! Kasa batırdı.', 'Bunu kimse tahmin etmemişti.'],
    victory: ['Favori kazandı: ben.', 'Kuponun yırtıldı.'],
  },
  zora: {
    intro: [
      ['Kartlarına baktım, çocuğum...', 'Bir renk lanetli. Hiç puan vermeyecek.', 'Kader böyle yazmış.'],
      ['Kristal küre bulanık...', 'Ama kötü bir alamet görüyorum.'],
    ],
    taunt: ['Gördüğüm gibi oldu.', 'Kader seni sevmiyor.', 'Yıldızlar ters dönmüş.'],
    defeat: ['Bunu... kürede görmemiştim.', 'Kader değişti. Nasıl?'],
    victory: ['Ben söylemiştim, çocuğum.', 'Kaderinden kaçamazsın.'],
  },
  lou: {
    intro: [
      ['Kırk yıldır bu masalardayım evlat.', 'Şansım paslandı ama seninkini de paslandırırım.', 'Her elin yarı değerde.'],
      ['Benim zamanımda eller tam sayılırdı.', 'Şimdi yarısı. Alış buna.'],
    ],
    taunt: ['Eskiden daha iyi oynarlardı.', 'Bu el benim emekli maaşımdan düşük.', 'Hah, acemi.'],
    defeat: ['Hâlâ öğrenecek çok şeyim varmış.', 'İyi oynadın evlat. Gerçekten.'],
    victory: ['Tecrübe her zaman kazanır.', 'Kırk bir yıl oldu.'],
  },
  valentino: {
    intro: [
      ['Sana reddedemeyeceğin bir teklif yapacağım.', 'Hedef üç katı. Tartışma yok.', 'Otur.'],
      ['Aile her şeydir.', 'Ve aile senden üç kat fazlasını bekliyor.'],
    ],
    taunt: ['Beni hayal kırıklığına uğratıyorsun.', 'Bu saygısızlık.', 'Aile bundan hoşlanmayacak.'],
    defeat: ['Saygı duyuyorum. Bu kez git.', 'Ailenin bir dostu oldun.'],
    victory: ['Bu iş, kişisel değil.', 'Teklifimi reddetmemeliydin.'],
  },
  wade: {
    intro: [
      ['Bu kasabada tek bir kral var, yabancı.', 'Senin papazların, kızların, valelerin burada sayılmaz.', 'Çek silahını.'],
      ['Öğlen vakti geldi.', 'Resimli kartlarını kasabanın dışında bırak.'],
    ],
    taunt: ['Çok yavaşsın, yabancı.', 'Iska.', 'Atını bile daha iyi oynar.'],
    defeat: ['Hızlıymışsın... bu kasaba senin.', 'Şapkamı çıkarıyorum.'],
    victory: ['Gün batımına yalnız gidiyorsun.', 'Bu kasaba ikimize dar.'],
  },
  marcus: {
    intro: [
      ['Kartlarına bir dokunayım...', 'Hmm. İşaretli, cilalı, süslü. Hepsi iptal.', 'Temiz oyun oynayacağız.'],
      ['Sahte kartla oynamam.', 'Güçlendirmelerin bu masada çalışmaz.'],
    ],
    taunt: ['Amatör hareket.', 'O kartı kolundan gördüm.', 'Ellerin titriyor.'],
    defeat: ['Temiz oynadın. Saygı.', 'Bir usta tanır ustayı.'],
    victory: ['Ustasına karşı oynadın.', 'El çabukluğu, marifet.'],
  },
  pemberton: {
    intro: [
      ['Ah, sıradan biri.', 'Çift sayılar avam işidir. Masamda puan vermezler.', 'Çay? Hayır mı? Peki.'],
      ['Tek sayılar asaletin işaretidir.', 'İkiler, dörtler... iğrenç.'],
    ],
    taunt: ['Ne kadar kaba.', 'Çatalı yanlış elinde tutuyorsun.', 'Hizmetçi, bunu kaldır.'],
    defeat: ['Pekâlâ... fena değildi.', 'Monokl düştü. Şaşırdım.'],
    victory: ['Beklendiği gibi. Avam.', 'Kapıyı uşak gösterecek.'],
  },
  henrik: {
    intro: [
      ['Adım Kaval. Henrik Kaval.', 'Bıyığım karizmatik, ama her elde biraz eriyor. Seninki gibi.', 'Görev başlasın.'],
      ['Bu görev çok gizli.', 'Her el bir öncekinden zayıf olacak. Bu bir emir.'],
    ],
    taunt: ['Bıyığımı bile bozmadın.', 'Bu el gizli bile değildi.', 'Ajan değil, amatörsün.'],
    defeat: ['Bıyığım... sarktı.', 'Görev iptal. Merkez, beni duyuyor musun?'],
    victory: ['Görev tamamlandı. Bıyık yerinde.', 'Karizma kazandı, yine.'],
  },
  toni: {
    intro: [
      ['Burası benim masam. Benim şehrim.', 'Her el iki dolar haraç. Paran yoksa yarısını alırım.', 'Anladın mı?'],
      ['Dünya benim, bilmiyor muydun?', 'Her elin bir payı var. Benim payım.'],
    ],
    taunt: ['Bu el benim payımı bile karşılamaz.', 'Bana saygısızlık mı yapıyorsun?', 'Çok küçüksün.'],
    defeat: ['İmkansız! Bu benim şehrimdi!', 'Bu yaraları boşuna mı aldım?'],
    victory: ['Dünya benim. Sen de benimsin.', 'Haracı ödedin. Tamamını.'],
  },
  pornolef: {
    intro: [
      ['Gümüş kılıcım hazır!', 'Her elde kartlarından birini ikiye bölerim.', 'Saçıma dikkat et.'],
      ['Bir şövalye asla geri çekilmez!', 'Kılıcım hangi kartı keseceğini bilir.'],
    ],
    taunt: ['Fazla yavaş!', 'Kılıcım bunu bile yormadı.', 'Saçım bozulmadı bile.'],
    defeat: ['Kılıcım... kırıldı mı?', 'Şövalye onuruyla yeniliyorum.'],
    victory: ['Gümüş kılıç kazandı!', 'Saçım hâlâ mükemmel.'],
  },
  avdol: {
    intro: [
      [{ speaker: 'pornolef', text: 'MUHAMMAD AVDOL!!' }, 'YES I AM!', 'Kehanetimi dinle: hangi eli oynayacağını şimdiden biliyorum.'],
      [{ speaker: 'pornolef', text: 'MUHAMMAD AVDOL!!' }, 'YES I AM!', 'Ateş geleceği gösterir. O eli oynarsan yanarsın.'],
    ],
    taunt: ['Kehanetim gerçekleşti.', 'Ateş yalan söylemez.', 'Bunu da gördüm.'],
    defeat: ['Ateşim... söndü mü?', 'Kehanetimde bir hata vardı.'],
    victory: ['Kehanetim gerçekleşti. Yandın.', 'YES I AM... kazandım.'],
  },
  cowboy: {
    intro: [
      ['Pekâlâ... bu masada da mı borçlu var?', 'Her elde en iyi iki kartını vururum.', 'Kişisel bir şey değil.'],
      ['Uzun yoldan geldim, atım yorgun.', 'Ölü gözüm değil. En yüksek kartların benim.'],
      ['Şapkamı çıkarmam, uzun sürmez.', 'İki kurşun, iki kart. Gerisi senin derdin.'],
    ],
    taunt: ['Pekâlâ. Bu bir şakaydı herhalde.', 'Bu elle at bile çalamazsın.', 'Senin gibileri çok gördüm. Çoğu gömüldü.'],
    defeat: ['Hah... iyi oynadın. Hakkını vereyim.', 'Belki de gerçekten yoruldum.', 'Pekâlâ... bu sefer sen kazandın.'],
    victory: ['Söylemiştim, uzun sürmeyecekti.', 'Bunu da günlüğüme yazarım.'],
  },
  the_house: {
    intro: [
      ['Ah, sonunda geldin.', 'Bu kumarhanenin sahibi benim. Her el, elin biraz daha küçülür.', 'Kasa her zaman kazanır.'],
      ['Yedi masayı geçtin. Etkileyici.', 'Ama sekizinci masa benim.'],
    ],
    taunt: ['Kasanın gücünü hafife alıyorsun.', 'Bu el, bahşiş bile değil.', 'Sıkıldım.'],
    defeat: ['Kasa... kaybetti. Bu hiç olmadı.', 'Anahtarlar senin. Kumarhane senin.'],
    victory: ['Kasa her zaman kazanır.', 'Kumarhaneme hoş geldin. Sonsuza dek.'],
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
  mei: 1.4,
  audrey: 1.3,
  gattozu: 1.05,
  finn: 0.75,
  lola: 1.45,
  sal: 0.6,
  nia: 1.35,
  kenji: 0.95,
  emil: 1.2,
  slim: 0.9,
  zora: 1.25,
  lou: 0.7,
  valentino: 0.65,
  wade: 0.8,
  marcus: 1,
  pemberton: 1.1,
  henrik: 0.85,
  toni: 0.9,
  pornolef: 1.15,
  avdol: 0.7,
  cowboy: 0.62,
  the_house: 0.6,
};

/**
 * Each boss's vocal timbre for laughs, growls, gasps and wails, so two bosses
 * with a similar pitch still sound like different people.
 */
const BOSS_TIMBRE: Partial<Record<BossId, ChipWave>> = {
  depo_canavari: 'square',
  mega_depo: 'square',
  doktor: 'triangle',
  ev_genci: 'pulse12',
  bingol: 'square',
  jojo: 'pulse25',
  kopek: 'pulse12',
  mei: 'triangle',
  audrey: 'pulse12',
  gattozu: 'pulse12',
  finn: 'square',
  lola: 'triangle',
  sal: 'square',
  nia: 'pulse12',
  kenji: 'triangle',
  emil: 'metal',
  slim: 'pulse25',
  zora: 'triangle',
  lou: 'pulse25',
  valentino: 'square',
  wade: 'pulse25',
  marcus: 'pulse12',
  pemberton: 'triangle',
  henrik: 'square',
  toni: 'pulse25',
  pornolef: 'metal',
  avdol: 'square',
  cowboy: 'triangle',
  the_house: 'square',
};

export type BossReaction = 'laugh' | 'angry' | 'shock' | 'defeat';

export function bossTimbre(boss: Speaker | null | undefined): ChipWave {
  if (!boss || boss === 'player') return 'pulse25';
  return BOSS_TIMBRE[boss] ?? 'pulse25';
}

/** The out-loud reaction a boss makes when a line starts in this mood (null = none). */
export function moodReaction(mood: BossPortraitMood): BossReaction | null {
  if (mood === 'laughing' || mood === 'smug') return 'laugh';
  if (mood === 'angry') return 'angry';
  if (mood === 'shocked' || mood === 'nervous') return 'shock';
  if (mood === 'defeated') return 'defeat';
  return null;
}

export function bossVoice(boss: Speaker | null | undefined): number {
  if (boss === 'player') return PLAYER_VOICE;
  return (boss && BOSS_VOICE[boss]) || 1;
}

export function bossDialogue(boss: BossId | null | undefined): BossDialogue | null {
  if (!boss) return null;
  return BOSS_DIALOGUE[boss] ?? null;
}

/** Text of an intro line. */
export function introText(line: IntroLine): string {
  return typeof line === 'string' ? line : line.text;
}

/** Who says an intro line (the boss unless a guest speaks). */
export function introSpeaker(line: IntroLine, boss: BossId): Speaker {
  return typeof line === 'string' ? boss : line.speaker;
}

/**
 * Pick from `pool`. Without `memo` this is a plain seeded pick (same seed +
 * ante → same line). With `memo`, lines shown lately in `bucket` are skipped
 * until the whole pool has been used, oldest coming back first.
 */
function pickFresh<T>(rng: Rng, pool: readonly T[], bucket: string, keyOf: (item: T) => string, memo?: LineMemory): T {
  if (!memo) return rng.pick(pool);
  const unique = [...new Map(pool.map((item) => [keyOf(item), item])).values()];
  const order = rng.shuffle(unique);
  const recent = memo.recent(bucket);
  const fresh = order.find((item) => !recent.includes(keyOf(item)));
  const chosen = fresh ?? [...order].sort((a, b) => recent.indexOf(keyOf(a)) - recent.indexOf(keyOf(b)))[0];
  memo.remember(bucket, keyOf(chosen), unique.length - 1);
  return chosen;
}

const scriptKey = (script: readonly IntroLine[]): string => lineKey(script.map(introText).join('|'));
const pairKey = (pair: readonly [string, string]): string => lineKey(pair.join('|'));

/**
 * A line some characters always open with, before whatever script follows
 * (Ev Genci's inside joke).
 */
export const INTRO_OPENER: Partial<Record<BossId, IntroLine>> = {
  ev_genci: 'PİŞŞT...BENİ SİK',
};

/** Every intro script a boss can open with. */
export function introPool(boss: BossId): IntroLine[][] {
  const d = bossDialogue(boss);
  if (!d || d.intro.length === 0) return [];
  // Scripts where the player answers back are twice as likely as each solo one.
  const talkBack = [BOSS_BANTER[boss]?.intro, BOSS_BANTER_MORE[boss]?.intro, ...(BOSS_TALK_EXTRA[boss]?.intro ?? [])].filter(
    (s): s is IntroLine[] => !!s?.length,
  );
  return [...d.intro, ...talkBack, ...talkBack];
}

/** Intro script for this fight (stable for seed + ante unless `memo` is given). */
export function pickBossIntro(boss: BossId, seed: string, ante: number, memo?: LineMemory): IntroLine[] {
  // Ante 8 is the final showdown: the favourite there gets a script of its own.
  const finale = isFinalAnte(ante) ? finalIntroPool(boss) : [];
  const pool = finale.length ? finale : introPool(boss);
  if (!pool.length) return [];
  const script = pickFresh(streamRng(seed, 'boss-dialogue', ante), pool, `${boss}:${finale.length ? 'final' : 'intro'}`, scriptKey, memo);
  const opener = INTRO_OPENER[boss];
  return opener ? [opener, ...script] : script;
}

/** All [boss jab, player answer] pairs a boss trades after a weak hand. */
export function banterPool(boss: BossId): [string, string][] {
  return [...(BOSS_BANTER[boss]?.banter ?? []), ...(BOSS_BANTER_MORE[boss]?.banter ?? []), ...(BOSS_TALK_EXTRA[boss]?.banter ?? [])];
}

/** All [player brag, boss reaction] pairs after a strong hand. */
export function hurtPool(boss: BossId): [string, string][] {
  return [...(BOSS_BANTER[boss]?.hurt ?? []), ...(BOSS_BANTER_MORE[boss]?.hurt ?? []), ...(BOSS_TALK_EXTRA[boss]?.hurt ?? [])];
}

/** All [boss pressure, player answer] pairs on the last hand. */
export function lastHandPool(boss: BossId): [string, string][] {
  return [...(BOSS_BANTER_MORE[boss]?.lastHand ?? []), ...(BOSS_TALK_EXTRA[boss]?.lastHand ?? [])];
}

/** The player's last words over this boss. */
export function gloatPool(boss: BossId): string[] {
  const own = [...(BOSS_BANTER[boss]?.gloat ?? []), ...(BOSS_TALK_EXTRA[boss]?.gloat ?? [])];
  return own.length ? own : PLAYER_GLOATS;
}

/** After a weak hand: the boss jabs, the player answers. */
export function pickBanter(boss: BossId, seed: string, ante: number, n = 0, memo?: LineMemory): SpeechTurn[] {
  const rng = streamRng(seed, 'boss-banter', ante, n);
  const own = banterPool(boss);
  if (own.length) {
    const [jab, answer] = pickFresh(rng, own, `${boss}:banter`, pairKey, memo);
    return [
      { speaker: boss, text: jab },
      { speaker: 'player', text: answer },
    ];
  }
  const jab = pickBossLine(boss, 'taunt', seed, ante, n, memo);
  return jab ? [{ speaker: boss, text: jab }, { speaker: 'player', text: rng.pick(PLAYER_RETORTS) }] : [];
}

/** After a strong hand: the player brags, the boss flinches. */
export function pickHurt(boss: BossId, seed: string, ante: number, n = 0, memo?: LineMemory): SpeechTurn[] {
  if (!bossDialogue(boss)) return [];
  const rng = streamRng(seed, 'boss-hurt', ante, n);
  const own = hurtPool(boss);
  if (own.length) {
    const [brag, reaction] = pickFresh(rng, own, `${boss}:hurt`, pairKey, memo);
    return [
      { speaker: 'player', text: brag },
      { speaker: boss, text: reaction },
    ];
  }
  return [{ speaker: 'player', text: rng.pick(PLAYER_BRAGS) }];
}

/** The boss falls: its defeat line, then the player's last word. */
export function pickDefeat(boss: BossId, seed: string, ante: number, memo?: LineMemory): SpeechTurn[] {
  const line = pickBossLine(boss, 'defeat', seed, ante, 0, memo);
  if (!line) return [];
  const gloat = pickFresh(streamRng(seed, 'boss-gloat', ante), gloatPool(boss), `${boss}:gloat`, lineKey, memo);
  return [
    { speaker: boss, text: line },
    { speaker: 'player', text: gloat },
  ];
}

/** Player down to the last hand: the boss piles on, the player stands firm. */
export function pickLastHand(boss: BossId, seed: string, ante: number, memo?: LineMemory): SpeechTurn[] {
  const pool = lastHandPool(boss);
  if (!pool.length) return [];
  const [push, answer] = pickFresh(streamRng(seed, 'boss-last-hand', ante), pool, `${boss}:lastHand`, pairKey, memo);
  return [
    { speaker: boss, text: push },
    { speaker: 'player', text: answer },
  ];
}

export type BossLineKind = 'taunt' | 'defeat' | 'victory';

/** Every line of one kind a boss can say. */
export function linePool(boss: BossId, kind: BossLineKind): string[] {
  const d = bossDialogue(boss);
  if (!d) return [];
  return [...d[kind], ...(BOSS_TALK_EXTRA[boss]?.[kind] ?? [])];
}

/** One line of the given kind; `n` lets repeated taunts in a fight differ. */
export function pickBossLine(
  boss: BossId,
  kind: BossLineKind,
  seed: string,
  ante: number,
  n = 0,
  memo?: LineMemory,
): string | null {
  const pool = linePool(boss, kind);
  if (pool.length === 0) return null;
  return pickFresh(streamRng(seed, `boss-${kind}`, ante, n), pool, `${boss}:${kind}`, lineKey, memo);
}

/** Typewriter: how many characters are visible after `elapsedMs`. */
export function typedChars(line: string, elapsedMs: number, msPerChar = 28): number {
  if (elapsedMs <= 0) return 0;
  return Math.min(Array.from(line).length, Math.floor(elapsedMs / msPerChar));
}
