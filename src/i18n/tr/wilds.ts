import type { WildId, WildInstance } from '../../core/types';
import { SUIT_NAME, SUIT_SYMBOL } from '../../core/cards';

export interface WildTr {
  name: string;
  text: string;
  flavor: string;
  status?: (inst: WildInstance) => string | null;
}

const chips = (i: WildInstance) => `Şu an +${i.counter} Fiş`;

/** Turkish Wild Card (Joker) names, rules and flavour lines. */
export const WILDS_TR: Record<WildId, WildTr> = {
  velvet_oracle: {
    name: 'Kadife Kâhin',
    text: 'Her tur yeni bir takım görür. Görülen takımdan puanlanan kartlar [m:+5 Çarpan] verir.',
    status: (i) => (i.suit ? `Görülen: ${SUIT_SYMBOL[i.suit]} ${SUIT_NAME[i.suit]}` : 'Tur başlayınca bir takım görür'),
    flavor: 'Kristal asla yalan söylemez. Kedi bazen söyler.',
  },
  brass_tempo: {
    name: 'Pirinç Tempo',
    text: 'En az 3 puanlanan kart soldan sağa artan sırayla dizilmişse [x:×2 Çarpan].',
    flavor: 'Tik. Tak. Check. Raise.',
  },
  clover_rook: {
    name: 'Yonca Kale',
    text: 'Mağaza yenilemeleri [$:$2] daha ucuz. Puanlanan her kartın [$:$1] verme şansı [k:4\'te 1].',
    flavor: 'Parlak şeyler bir şekilde onu bulur.',
  },
  neon_pip_colossus: {
    name: 'Neon Zar Devi',
    text: 'Her el iki zar atar: toplam kadar [m:+Çarpan]. Çift gelirse bunun yerine [x:×2 Çarpan].',
    flavor: 'Masaya düşmüş her şanslı zardan yapıldı.',
  },
  deepwater_hustler: {
    name: 'Derin Su Üçkağıtçısı',
    text: 'Attığın her kart için [c:+4 Fiş] kazanır.',
    status: chips,
    flavor: 'Senin çöpün. Onun hazinesi.',
  },
  crescent_trickster: {
    name: 'Hilal Hilebaz',
    text: 'Her el, puanlanan rastgele bir kart [k:iki kez tetiklenir].',
    flavor: 'Şimdi görüyorsun. Şimdi yine görüyorsun.',
  },
  gilded_hoarder: {
    name: 'Yaldızlı İstifçi',
    text: 'Faiz sınırını [$:$5] artırır; $50\'ye kadar faiz kazanırsın.',
    flavor: 'Her sikke bir pul. Her pul bir zırh.',
  },
  knights_table: {
    name: 'Şövalye Masası',
    text: 'El bir Kent içeriyorsa [c:+100 Fiş] ve [m:+8 Çarpan].',
    flavor: 'Hep iki sıra ileriyi düşünür.',
  },
  spectral_dealer: {
    name: 'Hayalet Krupiye',
    text: 'Tur başına bir kez, bir el körün %25\'inden az puan alırsa [k:o eli geri alırsın].',
    flavor: 'Bazı krupiyeler masadan hiç kalkmaz.',
  },
  lodestone_lure: {
    name: 'Mıknatıs Yem',
    text: 'Başka bir puanlanan kartla aynı değeri ya da takımı paylaşan her puanlanan kart [m:+3 Çarpan] verir.',
    flavor: 'Benzer benzeri çeker. Çiftler fişi çeker.',
  },
  sandglass_sorceress: {
    name: 'Kum Saati Büyücüsü',
    text: 'Her tur [k:+1 el] ve [k:+1 atma].',
    flavor: 'Kumun düşmesini engeller. Bedeli karşılığında.',
  },
  ashen_phoenix: {
    name: 'Küllü Anka',
    text: 'Yendiğin her Boss Körü için [x:×0,5 Çarpan] kazanır. Bir turu kaybedecek olursan [k:yanıp küle döner] ve oyunu kurtarır.',
    status: (i) => `Şu an ×${(1 + 0.5 * i.counter).toFixed(1).replace('.', ',')} Çarpan`,
    flavor: 'Her şeyi ortaya koy. Yine de küllerinden doğ.',
  },
  copper_charm: { name: 'Bakır Uğur', text: '[m:+4 Çarpan].', flavor: 'Kumarhane halısında yazı tura üstü buldum.' },
  heartbreaker: {
    name: 'Kalp Kırıcı',
    text: 'Puanlanan ♥ kartlar [m:+3 Çarpan] verir.',
    flavor: 'Kalbinle oynar. Yine de kazanır.',
  },
  prospector: {
    name: 'Maden Arayıcı',
    text: 'Puanlanan ♦ kartlar [$:$1] verir.',
    flavor: 'Bu karolarda altın var, altın!',
  },
  gravedigger: {
    name: 'Mezar Kazıcı',
    text: 'Puanlanan ♠ kartlar [c:+40 Fiş] verir.',
    flavor: 'Maçaya maça der. Sonra gömer.',
  },
  clubhouse: {
    name: 'Kulüp Evi',
    text: 'Puanlanan ♣ kartlar [c:+15 Fiş] ve [m:+2 Çarpan] verir.',
    flavor: 'Sadece üyeler. Üyelik: bir sinek.',
  },
  double_vision: {
    name: 'Çift Görüş',
    text: 'El bir Çift içeriyorsa [m:+8 Çarpan].',
    flavor: 'İki papaz mı, yoksa çok yorgun tek bir papaz mı?',
  },
  hat_trick: {
    name: 'Hat-trick',
    text: 'El bir Üçlü içeriyorsa [x:×2 Çarpan].',
    flavor: 'Üç tavşan. Bir şapka. İade yok.',
  },
  riptide: {
    name: 'Anafor',
    text: 'El bir Renk içeriyorsa [x:×2 Çarpan].',
    flavor: 'Tek takım. Tek akıntı. Dönüş yok.',
  },
  courtiers: {
    name: 'Saray Erkânı',
    text: 'Puanlanan resimli kartlar [c:+30 Fiş] verir.',
    flavor: 'Eğilirler, yaltaklanırlar, puan yaparlar.',
  },
  small_fry: {
    name: 'Ufak Balık',
    text: 'Puanlanan 2, 3, 4 ve 5\'ler [m:+4 Çarpan] verir.',
    flavor: 'Hafife alınmış. Değeri düşük. Beklenenden fazlası.',
  },
  snowball: {
    name: 'Kartopu',
    text: 'Her el oynadığında [m:+1 Çarpan] kazanır.',
    status: (i) => `Şu an +${i.counter} Çarpan`,
    flavor: 'Küçük başlar. Hiç durmaz.',
  },
  minimalist: {
    name: 'Minimalist',
    text: '3 ya da daha az kart oynarsan [x:×2 Çarpan].',
    flavor: 'Daha az kalabalık. Daha çok çarpan.',
  },
  glass_cannon: {
    name: 'Cam Top',
    text: '[x:×3 Çarpan]. Her tur [k:1 el eksik] alırsın.',
    flavor: 'Kamyon gibi vurur. Şarap kadehi gibi kırılır.',
  },
  deep_pockets: { name: 'Derin Cepler', text: '[k:+1 el boyutu].', flavor: 'Bir kişilik daha yer var. Her zaman.' },
  last_call: {
    name: 'Son Sipariş',
    text: 'Turun son elinde [x:×2,5 Çarpan].',
    flavor: 'Bar kapanır. Bahisler kapanmaz.',
  },
  high_roller: {
    name: 'Büyük Oyuncu',
    text: 'Elindeki her [$:$5] için [m:+1 Çarpan].',
    flavor: 'Para konuşur. Çoğunlukla "Çarpan" der.',
  },
  tip_jar: {
    name: 'Bahşiş Kavanozu',
    text: 'Bir turu kazandığında kullanmadığın her atma için [$:$2] kazan.',
    flavor: 'Ortalığı dağıtmadığın için teşekkürler.',
  },
  curator: {
    name: 'Küratör',
    text: 'Geliştirilmiş kartlar puanlandığında [m:+5 Çarpan] verir.',
    flavor: 'İnce şeylerden anlar. Çarpan gibi.',
  },
  corner_cutter: {
    name: 'Kestirmeci',
    text: 'Renk ve Kent [k:4 kartla] yapılabilir.',
    flavor: 'Dört adım yetiyorsa neden beş adım yürüyesin?',
  },
  throne_room: {
    name: 'Taht Odası',
    text: '[k:Elde tutulan] her Papaz [x:×1,5 Çarpan] verir.',
    flavor: 'Papaz oynamaz. Papaz başkanlık eder.',
  },
  blue_chip: { name: 'Mavi Fiş', text: '[c:+25 Fiş].', flavor: 'Kumarhanedeki türden değil. Yani, çoğunlukla.' },
  red_shift: { name: 'Kızıla Kayma', text: '[m:+3 Çarpan].', flavor: 'Kızıl camın ardından her şey daha güzel görünür.' },
  ace_high: {
    name: 'As Yüksek',
    text: 'Puanlanan Aslar [c:+50 Fiş] verir.',
    flavor: 'Destenin zirvesi. Puanın zirvesi.',
  },
  pair_bond: {
    name: 'Çift Bağı',
    text: 'El bir Çift içeriyorsa [m:+12 Çarpan].',
    flavor: 'İki kişi arkadaşlıktır. On iki çarpandır.',
  },
  misers_mint: {
    name: 'Cimrinin Darphanesi',
    text: 'Hiç atma hakkın kalmamışken bir el oynarsan [$:$1] kazan.',
    flavor: 'Kuruş kuruş biriktir. Çarpan bas.',
  },
  coin_flip: {
    name: 'Yazı Tura',
    text: 'Her el: [k:2\'de 1] şansla [x:×2 Çarpan], yoksa [c:+15 Fiş].',
    flavor: 'Havadayken söyle.',
  },
  twin_suns: {
    name: 'İkiz Güneşler',
    text: 'El bir İki Çift içeriyorsa [x:×2 Çarpan].',
    flavor: 'İki yıldız. İki çift. Çok sıcak bir masa.',
  },
  straight_arrow: {
    name: 'Dosdoğru Ok',
    text: 'El bir Kent içeriyorsa [x:×2 Çarpan].',
    flavor: 'Asla eğilmez. Nadiren ıskalar.',
  },
  flush_fund: {
    name: 'Renk Fonu',
    text: 'El bir Renk içeriyorsa [$:$3] kazan.',
    flavor: 'Likidite olayı.',
  },
  house_band: {
    name: 'Ful Orkestrası',
    text: 'El bir Ful içeriyorsa [x:×2,5 Çarpan].',
    flavor: 'Üç ve iki. Davul ve bas.',
  },
  blood_moon: {
    name: 'Kanlı Ay',
    text: '[k:Elde tutulan] her ♥ [m:+4 Çarpan] verir.',
    flavor: 'Çuhanın üstünde asılı durur ve bekler.',
  },
  mirror_ace: {
    name: 'Ayna As',
    text: '[k:Elde tutulan] her As [x:×1,5 Çarpan] verir.',
    flavor: 'Büyüklüğü yansıtır. Para üstünü alır.',
  },
  stone_mason: {
    name: 'Taş Ustası',
    text: 'Kazınmış kartlar puanlandığında fazladan [c:+40 Fiş] verir.',
    flavor: 'Her yüze değer kazır.',
  },
  spark_coil: {
    name: 'Kıvılcım Bobini',
    text: 'Yüklü kartlar puanlandığında fazladan [m:+6 Çarpan] verir.',
    flavor: 'Daha çok voltaj. Garanti yine geçersiz.',
  },
  prism_parade: {
    name: 'Prizma Geçidi',
    text: 'Prizma kartlar puanlandığında [m:+8 Çarpan] verir.',
    flavor: 'Bütün renkler aynı anda. Bağıra bağıra.',
  },
  suit_sync: {
    name: 'Takım Uyumu',
    text: 'Puanlanan tüm kartlar aynı takımdansa [c:+100 Fiş].',
    flavor: 'Uyumlu. Renk kodlu. Ödendi.',
  },
  snowdrift: {
    name: 'Kar Yığını',
    text: 'Her el oynadığında [c:+3 Fiş] kazanır.',
    status: chips,
    flavor: 'Yumuşak. Sessiz. Durdurulamaz.',
  },
  deck_diet: {
    name: 'Deste Diyeti',
    text: 'Destende 52\'nin altındaki her kart için [m:+3 Çarpan].',
    flavor: 'Daha az deste. Daha çok çarpan. Krupiyenize danışın.',
  },
  ante_scaler: {
    name: 'Ante Tırmanıcı',
    text: 'Mevcut Ante kadar [m:+Çarpan].',
    status: () => null,
    flavor: 'Körlerle büyür. Asla küçülmez.',
  },
  spare_burn: {
    name: 'Yedek Ateş',
    text: 'Her tur [k:+1 atma].',
    flavor: 'Yanlış kartı atmak için bir şans daha.',
  },
  iron_reserve: {
    name: 'Demir Rezerv',
    text: '[k:Elde tutulan] Demir kartlar ayrıca [m:+10 Çarpan] verir.',
    flavor: 'Soğuk çelik. Sıcak çarpan.',
  },
  crystal_chorus: {
    name: 'Kristal Koro',
    text: 'Puanlanan her Kristal kart [x:×1,5 Çarpan] verir.',
    flavor: 'Kırıklarla şarkı söylerler.',
  },
  quad_stack: {
    name: 'Kare Yığını',
    text: 'El bir Kare içeriyorsa [x:×3 Çarpan].',
    flavor: 'Dört aynı kart. Üç kat çarpan.',
  },
  spare_hand: {
    name: 'Yedek El',
    text: 'Her tur [k:+1 el].',
    flavor: 'Krupiye yanlış dağıttı. Sende kalsın.',
  },
  echo_chamber: {
    name: 'Yankı Odası',
    text: 'Puanlanan her kart [k:iki kez tetiklenir].',
    flavor: 'Ne oynarsan onu yeniden duyarsın.',
  },
  wild_stack: {
    name: 'Joker Yığını',
    text: 'Sahip olduğun her Joker için (bu dahil) [x:×1,2 Çarpan].',
    flavor: 'Ne kadar çok, o kadar neşeli. Ve ölümcül.',
  },
  felt_legend: {
    name: 'Çuha Efsanesi',
    text: '[x:×2 Çarpan]. [k:+1 el boyutu].',
    flavor: 'Bu kart hakkında hâlâ hikâyeler anlatılır.',
  },
  infinity_mirror: {
    name: 'Sonsuzluk Aynası',
    text: 'Puanlanan rastgele bir kart [k:üç kez tetiklenir]. Kazandığın her tur için [x:×0,15 Çarpan] kazanır.',
    status: (i) => `Şu an ×${(1 + 0.15 * i.counter).toFixed(2).replace('.', ',')} Çarpan`,
    flavor: 'Daha yakından bak. Daha yakından. İşte yine sensin.',
  },
  rainbow_hustle: {
    name: 'Gökkuşağı Vurgunu',
    text: 'El Renk değilse, puanlanan kartlardaki her farklı takım için [m:+4 Çarpan].',
    flavor: 'Dört renk, tek cep.',
  },
  kindred_ranks: {
    name: 'Akraba Değerler',
    text: 'Değeri başka bir puanlanan kartla aynı olan her puanlanan kart [c:+15 Fiş] ve [m:+2 Çarpan] verir.',
    flavor: 'Kan, takımdan koyudur.',
  },
  underdog: {
    name: 'Mazlum',
    text: 'El Çift, İki Çift ya da Üçlü ise [x:×1,75 Çarpan].',
    flavor: 'Kimse küçüğe oynamaz. Sen küçüğe oyna.',
  },
};
