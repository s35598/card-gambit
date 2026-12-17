import type { BossId } from '../../core/blinds';
import type { Enhancement, Seal, Suit } from '../../core/cards';
import type { StartDeckId } from '../../core/decks';
import type { HandType } from '../../core/hands';
import type { TagId } from '../../core/tags';
import type { TarotId } from '../../core/tarot';
import type { PackFamily, PackSize, ServiceId, WildEdition } from '../../core/types';
import type { AchievementId } from '../../game/achievements';

export const SUIT_NAME_TR: Record<Suit, string> = { S: 'Maça', H: 'Kupa', D: 'Karo', C: 'Sinek' };

export const HAND_NAME_TR: Record<HandType, string> = {
  high_card: 'Yüksek Kart',
  pair: 'Çift',
  two_pair: 'İki Çift',
  three_kind: 'Üçlü',
  straight: 'Kent',
  flush: 'Renk',
  full_house: 'Ful',
  four_kind: 'Kare',
  straight_flush: 'Sıralı Renk',
  royal_flush: 'Floş Royal',
};

export const ENHANCEMENT_TR: Record<Enhancement, { name: string; text: string; rich: string }> = {
  etched: { name: 'Kazınmış', text: 'Puanlanınca +30 Fiş', rich: 'Puanlanınca [c:+30 Fiş]' },
  charged: { name: 'Yüklü', text: 'Puanlanınca +4 Çarpan', rich: 'Puanlanınca [m:+4 Çarpan]' },
  crystal: {
    name: 'Kristal',
    text: "Puanlanınca ×2 Çarpan. 4'te 1 kırılma şansı",
    rich: "Puanlanınca [x:×2 Çarpan]. [k:4'te 1] kırılma şansı",
  },
  gilded: { name: 'Yaldızlı', text: 'Puanlanınca $2 kazan', rich: 'Puanlanınca [$:$2] kazan' },
  prism: { name: 'Prizma', text: 'Her takım sayılır', rich: '[k:Her takım] sayılır' },
  iron: { name: 'Demir', text: 'Elde tutulurken ×1,5 Çarpan', rich: '[k:Elde tutulurken] [x:×1,5 Çarpan]' },
};

export const EDITION_TR: Record<WildEdition, { name: string; rich: string; short: string }> = {
  foil: { name: 'Folyo', rich: 'Bu Joker tetiklendiğinde [c:+50 Fiş]', short: '[c:+50 Fiş]' },
  holo: { name: 'Holografik', rich: 'Bu Joker tetiklendiğinde [m:+10 Çarpan]', short: '[m:+10 Çarpan]' },
  polychrome: { name: 'Polikrom', rich: 'Bu Joker tetiklendiğinde [x:×1,5 Çarpan]', short: '[x:×1,5 Çarpan]' },
  negative: { name: 'Negatif', rich: '[k:+1 Joker yuvası]: tepside yer kaplamaz', short: '[k:+1 yuva]' },
};

export const SEAL_TR: Record<Seal, { name: string; rich: string }> = {
  red: { name: 'Kırmızı Mühür', rich: 'Bu kartı bir kez [k:yeniden tetikler] (puanlanınca ya da elde tutulunca)' },
  gold: { name: 'Altın Mühür', rich: 'Bu kart puanlanınca [$:$3] kazan' },
  blue: {
    name: 'Mavi Mühür',
    rich: 'Tur bittiğinde elde tutuluyorsa: son oynadığın elin [k:Taktik Kitabını] al (yer varsa)',
  },
};

export const DECK_TR: Record<StartDeckId, { name: string; text: string }> = {
  standard: { name: 'Standart Deste', text: 'Klasik 52 kart. Hile yok.' },
  red: { name: 'Kırmızı Deste', text: 'Her tur +1 atma.' },
  gold: { name: 'Altın Deste', text: 'Oyuna +$5 ile başla.' },
  half: { name: 'Yarım Deste', text: 'Sadece Maça ve Kupa: 26 kart, Renk kolay gelir.' },
  ghost: { name: 'Hayalet Deste', text: 'İlk mağaza her zaman nadir bir Joker sunar.' },
};

export const TAROT_TR: Record<TarotId, { name: string; text: string }> = {
  the_smith: {
    name: 'Demirci',
    text: 'Seçili en fazla [k:2] kartı [k:Demir] yap: elde tutulurken [x:×1,5 Çarpan].',
  },
  the_alchemist: {
    name: 'Simyacı',
    text: 'Seçili en fazla [k:2] kartı [k:Yaldızlı] yap: puanlanınca [$:$2] kazan.',
  },
  the_lantern: {
    name: 'Fener',
    text: "Seçili [k:1] kartı [k:Kristal] yap: puanlanınca [x:×2 Çarpan], [k:4'te 1] kırılır.",
  },
  the_spark: {
    name: 'Kıvılcım',
    text: 'Seçili en fazla [k:2] kartı [k:Yüklü] yap: puanlanınca [m:+4 Çarpan].',
  },
  the_painter: {
    name: 'Ressam',
    text: '[k:2 ya da 3] kart seç: diğerleri [k:en soldakinin] takımını alır.',
  },
  the_ladder: {
    name: 'Merdiven',
    text: "Seçili en fazla [k:2] kartın değerini [k:1] artır (As 2'ye döner).",
  },
  the_mirror: {
    name: 'Ayna',
    text: '[k:2] kart seç: soldaki, [k:sağdakinin] kopyası olur (geliştirmesi dahil).',
  },
  the_pyre: {
    name: 'Odun Yığını',
    text: 'Seçili en fazla [k:2] kartı kalıcı olarak yok et. Elin yeniden [k:doldurulmaz].',
  },
  the_purse: { name: 'Kese', text: 'Paranı ikiye katla ([$:en fazla +$8]).' },
  the_well: { name: 'Kuyu', text: 'Mevcut kör için [k:+1 atma].' },
};

export const TAG_TR: Record<TagId, { name: string; text: string }> = {
  windfall: { name: 'Beklenmedik Kazanç Etiketi', text: 'Hemen [$:$12] kazan.' },
  sale: { name: 'İndirim Etiketi', text: 'Sonraki mağaza: her şey [k:%50 indirimli] (yenilemeler hariç).' },
  joker_pack: { name: 'Joker Etiketi', text: 'Sonraki mağaza: [k:bedava Jumbo Joker Paketi] ekler.' },
  arcana_pack: { name: 'Arkana Etiketi', text: 'Sonraki mağaza: [k:bedava Mega Arkana Paketi] ekler.' },
  rare_wild: { name: 'Nadir Etiket', text: 'Sonraki mağaza: [k:yarı fiyatına] bir [k:Nadir Joker] ekler.' },
  free_rerolls: { name: 'Yenileme Etiketi', text: 'Sonraki mağaza: ilk [k:2 yenileme] bedava.' },
  overtime: { name: 'Uzatma Etiketi', text: 'Oynadığın sonraki kör: [k:+1 el].' },
  scholar: { name: 'Âlim Etiketi', text: '[k:En çok oynadığın] poker elini hemen bir seviye yükselt.' },
};

export const BOSS_TR: Record<BossId, { name?: string; title?: string; rule: string }> = {
  the_miser: { name: 'Cimri', rule: 'Bu tur atma yok.' },
  the_blackout: { name: 'Karartma', rule: 'Resimli kartlar etkisiz.' },
  the_taxman: { name: 'Vergici', rule: 'Oynadığın her kart için $1 kaybet.' },
  the_squeeze: { name: 'Mengene', rule: 'El boyutu 1 azalır.' },
  the_monolith: { name: 'Monolit', rule: 'Devasa bir kör: taban puanın 3 katı.' },
  the_static: { name: 'Parazit', rule: 'Her el rastgele bir Joker devre dışı kalır.' },
  the_hourglass: { name: 'Kum Saati', rule: 'Bu tur sadece 2 el.' },
  the_contrarian: { name: 'Muhalif', rule: 'Bu tur aynı el türünü tekrar oynamak hiç puan vermez (×0 Çarpan).' },
  the_lowball: { name: 'Yarılayıcı', rule: 'Her elin taban Fiş ve Çarpanı yarıya iner.' },
  the_shade: { name: 'Gölge', rule: '{suit} kartları etkisiz.' },
  depo_canavari: {
    rule: 'Stok Sayımı: her elde ilk atma bedava. Puan almayan kartlar destenin dibine kaldırılır.',
  },
  doktor: { rule: 'Her el, puanlamadan önce oynadığın en düşük kart ameliyata alınır ve puandan çıkar.' },
  ev_genci: { rule: 'Bu kör boyunca el boyutu 1 azalır (ev arkadaşın kartlarından birini yedi).' },
  bingol: { rule: 'Her el {suit} kartları göle düşer ve etkisiz kalır (puan vermez).' },
  mega_depo: {
    rule: 'Stok Sayımı, ayrıca her 2. elde rastgele bir Joker rafa kaldırılır (sadece o el devre dışı).',
  },
  jojo: { rule: 'Za Warudo: her elde oynanan ilk kart donar ve fiş vermez.' },
  kopek: {
    rule: 'Kılık Değiştirme: her el, elindeki rastgele 2 kart kapalı dağıtılır (oynanınca ya da atılınca açılır).',
  },
  emlakci: { rule: 'Kira Zammı: körü geçemeyen her el hedefi %10 artırır.' },
  hoca: { rule: 'Yoklama: her elde tam 5 kart kullanmalısın (daha az kartın varsa elinin tamamını).' },
  bekci: { rule: 'Düdük: her elden sonra elinde tuttuğun rastgele 2 kart kovalanır (atılır).' },
  okey_dayi: { rule: 'Okey!: her el, oynadığın en yüksek kart alınır ve puan vermez.' },
  kaynana: { rule: 'Çeyiz Kontrolü: bu kör boyunca kart geliştirmeleri işe yaramaz.' },
  mei: { title: 'Krupiye', rule: 'Kasa Kuralı: bu tur aynı el türünü tekrar oynamak hiç puan vermez (×0 Çarpan).' },
  audrey: { title: 'Denetçi', rule: 'Denetim: oynadığın her kart için $1 kaybet.' },
  gattozu: { title: 'Yankesici', rule: 'Yapışkan Parmaklar: her el, oynadığın en yüksek kart cebe atılır ve puan vermez.' },
  finn: { title: 'Fedai', rule: 'Kapı Dışarı: her elden sonra elinde tuttuğun rastgele 2 kart atılır.' },
  lola: { title: 'Barmen', rule: 'Son Sipariş: bu tur sadece 2 el.' },
  sal: { title: 'Tefeci', rule: 'Faiz: körü geçemeyen her el hedefi %10 artırır.' },
  nia: { title: 'Kart Sayan', rule: 'Sayıldın: bu tur atma yok.' },
  kenji: { title: 'İstatistikçi', rule: 'Örneklem: her elde tam 5 kart kullanmalısın (daha az kartın varsa elinin tamamını).' },
  emil: { title: 'Mucit', rule: 'Kısa Devre: her el rastgele bir Joker devre dışı kalır.' },
  slim: { title: 'Bahisçi', rule: 'El boyutu 1 azalır.' },
  zora: { title: 'Falcı', rule: 'Kötü Alamet: {suit} kartları etkisiz.' },
  lou: { title: 'Emektar Kumarbaz', rule: 'Paslı Şans: her elin taban Fiş ve Çarpanı yarıya iner.' },
  valentino: { title: 'Mafya Babası', rule: 'Reddedemeyeceğin bir teklif: taban puanın 3 katı.' },
  wade: { title: 'Kovboy', rule: 'Bu Kasabada Kral Yok: resimli kartlar etkisiz.' },
  marcus: { title: 'Kart Ustası', rule: 'İşaretli Kart Yok: bu kör boyunca kart geliştirmeleri işe yaramaz.' },
  pemberton: { title: 'Aristokrat', rule: 'Tek Sayı Merakı: çift sayılı kartlar (2, 4, 6, 8, 10) etkisiz.' },
  henrik: { title: 'Bıyıklı Süper Ajan', rule: 'Karizma Erimesi: bu tur oynadığın her elin Çarpanı bir öncekinden 1 düşük (−1, −2, …).' },
  toni: { title: 'Yaralı Yüz', rule: 'Haraç: her el $2 alır. Paran yoksa o elin Çarpanı yarıya iner.' },
  pornolef: { title: 'Gümüş Şövalye', rule: 'Kılıç Ustalığı: her el, oynadığın kartlardan rastgele biri kesilir ve puan vermez.' },
  avdol: { title: 'Ateşin Falcısı', rule: 'Kehanet: her elden önce bir el türü söyler. O eli oynarsan puan sıfır (×0 Çarpan).' },
  cowboy: { title: 'Kanun Kaçağı', rule: 'Ölü Göz: her el, oynadığın en yüksek iki kart vurulur ve puan vermez.' },
  the_house: { title: 'Kumarhanenin Sahibi', rule: 'Final boss: oynadığın her el, el boyutunu 1 küçültür.' },
};

export const PACK_FAMILY_TR: Record<PackFamily, { name: string; blurb: string }> = {
  joker: { name: 'Joker Paketi', blurb: 'Tepsin için Jokerler' },
  standard: { name: 'Standart Paket', blurb: 'Destene oyun kartları' },
  playbook: { name: 'Taktik Paketi', blurb: 'El türü geliştirmeleri' },
  enhancement: { name: 'Geliştirme Seti', blurb: 'Destene geliştirilmiş kartlar' },
  arcana: { name: 'Arkana Paketi', blurb: 'Tur ortasında kullanılan Tarot kartları' },
  upgrade: { name: 'Deste Yükseltme Paketi', blurb: 'Destendeki kartlara yükseltme' },
};

export const PACK_SIZE_TR: Record<PackSize, string> = { normal: '', jumbo: 'Jumbo ', mega: 'Mega ' };

export const SERVICE_TR: Partial<Record<ServiceId, { name: string; text?: string }>> = {
  'kit:etched': { name: 'Kazıma Seti' },
  'kit:charged': { name: 'Şarj Bobini' },
  'kit:crystal': { name: 'Kristal Mercek' },
  'kit:gilded': { name: 'Altın Varak' },
  'kit:prism': { name: 'Prizma Boyası' },
  'kit:iron': { name: 'Demir Kaplama' },
  shredder: {
    name: 'Kâğıt Öğütücü',
    text: 'Destenden rastgele 5 kart: 1 tanesini yok et. İnce bir deste en iyi kartlarını daha sık çeker.',
  },
  copier: { name: 'Fotokopi Makinesi', text: 'Destenden rastgele 5 kart: 1 tanesini geliştirmesiyle birlikte çoğalt.' },
};

export const ACHIEVEMENT_TR: Record<AchievementId, { title: string; description: string; hint: string }> = {
  first_blind: { title: 'İlk Kan', description: 'İlk körünü geç.', hint: 'Herhangi bir Küçük ya da Büyük Körü yen.' },
  first_boss: { title: 'Boss Kıran', description: 'İlk boss körünü yen.', hint: 'Bir Boss Körünü atlat.' },
  ante_champion: {
    title: 'Ante Şampiyonu',
    description: "Ante 8'i geçerek bir oyunu kazan.",
    hint: "Ante 8'deki final hesaplaşmasını kazan.",
  },
  boss_depo: { title: 'Depo Boşaldı', description: "Depo Canavarı'nı yen.", hint: 'Stok Sayımı bossunu yen.' },
  boss_doktor: { title: 'Ameliyattan Sağ Çıkanlar', description: "Doktor'u yen.", hint: "Doktor'u yen." },
  boss_ev_genci: { title: 'Ev Arkadaşı Tahliye', description: "Ev Genci'ni yen.", hint: "Ev Genci'ni yen." },
  boss_bingol: { title: 'Göl Kurudu', description: "Bingöl'ü yen.", hint: "Bingöl'ü yen." },
  boss_mega_depo: {
    title: 'Mega Tasfiye',
    description: "Mega Depo Canavarı'nı yen.",
    hint: "Mega Depo Canavarı'nı yen.",
  },
  boss_jojo: { title: 'Zaman Akıyor', description: "JoJo'yu yen.", hint: "JoJo'yu yen." },
  boss_kopek: { title: 'Uslu Köpek Gitti', description: "Beyefendi Köpek'i yen.", hint: "Beyefendi Köpek'i yen." },
  boss_static: { title: 'Sinyal Geri Geldi', description: "Emil Sprocket'ı yen.", hint: "Emil Sprocket'ı yen." },
  ten_grand: { title: 'On Bin', description: 'Tek elde 10.000+ puan yap.', hint: 'Tek oyunda 10.000 puan yap.' },
  endless_deep: {
    title: 'Sonsuz Derinlik',
    description: "Sonsuz modda Ante 12'ye ulaş.",
    hint: "Ante 8'i geçip sonsuzun derinlerine in.",
  },
  full_tray: { title: 'Dolu Tepsi', description: 'Aynı anda 5 Joker tut.', hint: 'Bütün Joker yuvalarını doldur.' },
  pack_rat: { title: 'Paket Faresi', description: '10 paket aç.', hint: 'Mağazada paket aç.' },
  royalty: { title: 'Kraliyet', description: 'Bir Floş Royal oyna.', hint: 'Kraliyet muamelesini yakala.' },
  flush_royalty: { title: 'Sıralı Ateş', description: 'Bir Sıralı Renk oyna.', hint: 'Aynı takımdan beşli sıra.' },
  fat_stacks: {
    title: 'Para Babası',
    description: 'Elinde $50 ya da fazlasıyla bir oyunu kazan.',
    hint: "Ante 8'i dolu ceplerle bitir.",
  },
  clean_sweep: { title: 'Tertemiz', description: 'Hiç atmadan bir bossu yen.', hint: 'Sıfır atmayla bir Boss Körü geç.' },
  high_roller: {
    title: 'Büyük Oyuncu',
    description: 'Tüm oyunlarda toplam $1.000 kazan.',
    hint: 'Toplamda $1.000 biriktir.',
  },
  favourite_nine: {
    title: 'Tam Kadro',
    description: 'Ana kadrodaki dokuz bossun hepsini yen.',
    hint: 'Henrik, Toni, Pornolef, Avdol, Cowboy, Depo, Doktor, Ev Genci ve gattozu0 seni bekliyor.',
  },
  lucky_break: {
    title: 'Şans Yüzüne Güldü',
    description: 'Arka odadaki tek bir yan oyunda $20 ya da fazla kazan.',
    hint: 'Zarda ya da slotta kasayı büyük yen.',
  },
};

export const TUTORIAL_TR: Record<string, { title: string; body: string }> = {
  blinds: {
    title: 'Körünü seç',
    body: 'Her antede üç kör var: Küçük, Büyük ve bir Boss. Her biri bir puan hedefi koyar. Hedefi tuttur, para kazan. Masaya oturmak için Oyna\'ya bas.',
  },
  select: {
    title: 'Kart seç',
    body: 'Seçmek için en fazla 5 karta dokun. Çift, kent, renk: her poker eli sayılır. Puan = Fiş × Çarpan.',
  },
  play: {
    title: 'Eli oyna',
    body: 'Eli Oyna seçili kartları puanlar. Her körde el sayısı sınırlı, her birini iyi değerlendir.',
  },
  discard: {
    title: 'At',
    body: 'At, seçili kartları atar ve yenilerini çeker. El harcamaz ama atma hakkı da sınırlı.',
  },
  target: {
    title: 'Hedefi geç',
    body: 'Puanın bu çubuğu doldurur. Elin bitmeden körün hedefine ulaş, yoksa oyun biter.',
  },
  shop: {
    title: 'Mağaza',
    body: "Her körden sonra $'ını burada harcayabilirsin: Jokerler, elleri geliştiren Taktik Kitapları, paketler ve deste hizmetleri. Artan para faiz getirir.",
  },
  wilds: {
    title: 'Jokerler',
    body: 'Satın aldığın Jokerler bu tepside durur ve her elde soldan sağa tetiklenir. Sıralamak için sürükle. Satmak için birine dokun. En fazla 5 tane tutabilirsin.',
  },
};
