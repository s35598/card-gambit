/**
 * More back-and-forth for every character boss, on top of `bossBanter.ts`:
 * a second talk-back intro, extra jabs and flinches, and a "last hand"
 * exchange the boss starts when the player is down to their final hand.
 *
 * Pure data; `bossDialogue.ts` merges it with `BOSS_BANTER`.
 */
import type { BossId } from '../core/blinds';
import type { IntroLine } from './bossDialogue';

export interface BossBanterMore {
  /** Another intro script where the player talks back. */
  intro: IntroLine[];
  /** More [boss jab, player answer] after a weak hand. */
  banter: [boss: string, player: string][];
  /** More [player brag, boss reaction] after a strong hand. */
  hurt: [player: string, boss: string][];
  /** Down to the last hand: [boss pressure, player answer]. */
  lastHand: [boss: string, player: string][];
}

const P = (text: string): IntroLine => ({ speaker: 'player', text });

export const BOSS_BANTER_MORE: Partial<Record<BossId, BossBanterMore>> = {
  depo_canavari: {
    intro: ['Barkodun okunmuyor.', P('Çünkü ben indirimde değilim.'), 'Rafa kaldırırım seni!'],
    banter: [
      ['Bu el son kullanma tarihini geçmiş.', 'Tazesi arkada, bekle.'],
      ['Koliyi yanlış bantladın.', 'Bantı sana saklıyorum.'],
    ],
    hurt: [['Raflar sallanıyor mu?', 'DİKKAT! Raf devriliyor!']],
    lastHand: [
      ['Son el. Depo kapanıyor.', 'Kapanmadan son siparişim gelsin.'],
      ['Bir hakkın kaldı, müşteri.', 'Bir hak, tam bir sepet.'],
    ],
  },
  mega_depo: {
    intro: ['Burada her şey MEGA.', P('Kaybın da MEGA olacak.'), 'MEGA küstahlık!'],
    banter: [
      ['Senin el mini boy.', 'Mini ama etkili.'],
      ['Forkliftim seni ezer.', 'Forkliftinin ehliyeti var mı?'],
    ],
    hurt: [['Toptan geldi, toptan gidiyor.', 'MEGA ACI! MEGA!']],
    lastHand: [
      ['Son el! MEGA son!', 'MEGA final, MEGA zafer.'],
      ['Kepenkler iniyor!', 'Önce kasaya uğrarım.'],
    ],
  },
  doktor: {
    intro: ['Ateşin var gibi.', P('Kazanma ateşi, doktor.'), 'Bunun ilacı yok.'],
    banter: [
      ['Bu el kronik.', 'Kronik kazanan derler bana.'],
      ['Röntgende hiçbir şey yok.', 'Sürpriz içerde saklı.'],
    ],
    hurt: [['Şok tedavisi, doktor.', 'Defibrilatör! Hemen!']],
    lastHand: [
      ['Son doz. Sonra taburcu.', 'Taburcu olan sen olacaksın.'],
      ['Kalp atışın hızlandı.', 'Heyecandan, doktor.'],
    ],
  },
  ev_genci: {
    intro: ['Kanka benim odama girme.', P('Kartlarım girdi bile.'), 'Ya ayakkabını çıkar bari.'],
    banter: [
      ['Kanka bu el annem gibi oynuyor.', 'Annene selam söyle kanka.'],
      ['Wifi şifresini vermem.', 'Ben 4G ile kazanırım.'],
    ],
    hurt: [['Kanka bulaşıklar sende.', 'Ya hayır ya, her seferinde ben!']],
    lastHand: [
      ['Son el kanka, sonra uyuyorum.', 'Uyumadan kaybını izle.'],
      ['Kanka bitti bu iş.', 'Bitmeden bitti deme kanka.'],
    ],
  },
  bingol: {
    intro: ['Gölde bir şey kıpırdıyor.', P('O benim, yüzmeye geldim.'), 'Glu... cesur.'],
    banter: [
      ['Kartların ıslandı.', 'Kurutur, yine oynarım.'],
      ['Dalga seni götürdü.', 'Sörf tahtam vardı.'],
    ],
    hurt: [['Çapa atıyorum, Bingöl.', 'Glu glu! Su çekiliyor!']],
    lastHand: [
      ['Son nefesin kaldı.', 'Ciğerlerim sağlam.'],
      ['Dibe in artık.', 'Dipte hazine var.'],
    ],
  },
  jojo: {
    intro: ['Bu kadar yakına gelmen...', P('Seni yenmek için, evet.'), 'O zaman gel bakalım!'],
    banter: [
      ['Pozun bile zayıf.', 'Pozum yükleniyor.'],
      ['Bu bir standın gücü değil.', 'Standım yolda.'],
    ],
    hurt: [['ORA!', 'Bu... bir standdan mı?!']],
    lastHand: [
      ['Zaman doluyor, son el.', 'Zamanı ben durdururum.'],
      ['Muda! Son şansın!', 'Son şans, ilk zafer.'],
    ],
  },
  kopek: {
    intro: ['Hav. Kapıyı kapatır mısınız?', P('Arkamdan kapanacak.'), 'Hav. Kendinizden eminsiniz.'],
    banter: [
      ['Bu el pek sıradan, hav.', 'Sıradan ama sadık.'],
      ['Koklayınca anladım. Blöf.', 'Burnun yanılıyor bu sefer.'],
    ],
    hurt: [['Getir topu!', 'Hav hav! Yani... hayır!']],
    lastHand: [
      ['Son el, beyefendi. Hav.', 'Son el, son kemik.'],
      ['Kuyruğum sakin. Sizinki?', 'Benim kuyruğum yok, şansım var.'],
    ],
  },
  mei: {
    intro: ['Kartları ben dağıtırım.', P('Kazancı ben toplarım.'), 'İddialı. Hoşuma gitti.'],
    banter: [
      ['Bu el masa limitinin altında.', 'Limiti ısınınca aşarım.'],
      ['Kasa gülümsüyor.', 'Kasa yakında ağlar.'],
    ],
    hurt: [['Limit yükseldi mi?', 'Müdür! Müdürü çağırın!']],
    lastHand: [
      ['Son el. Bahsini koy.', 'Hepsini koydum.'],
      ['Masa kapanıyor.', 'Kapanış primini ben alırım.'],
    ],
  },
  audrey: {
    intro: ['Makbuzların eksik.', P('Kazanınca hepsini getiririm.'), 'Hesabı ben keserim.'],
    banter: [
      ['Bu el vergiden düşmez.', 'Bağış olarak yaz.'],
      ['Defterin karışık.', 'Kazancım düzenli ama.'],
    ],
    hurt: [['Bunu da beyan et.', 'Bu... beyannamede yok!']],
    lastHand: [
      ['Son el. Bilanço kapanıyor.', 'Kapanış kârla olacak.'],
      ['Son kalem, son şans.', 'En iyi kalem sona kalır.'],
    ],
  },
  gattozu: {
    intro: ['Kanka yine mi sen?', P('Yine ben. Yine kazanacağım.'), 'You are gooner kanka.'],
    banter: [
      ['Gooner sen hep böyle mi oynarsın?', 'Sadece sana özel kanka.'],
      ['Gooner gooner gooner.', 'Bir daha de, kulağım duymadı.'],
    ],
    hurt: [['Gooner bu eli yapabilir mi?', 'Kanka bu hile ya! Gooner hilesi!']],
    lastHand: [
      ['Son el kanka, you are gooner.', 'Son el kanka, sen de gidiyorsun.'],
      ['Hahaha, bitti gooner.', 'Gülmeyi bırak, izle.'],
    ],
  },
  finn: {
    intro: ['Davetiyeni göster.', P('Davetiye bu elim.'), 'Kapı kolay açılmaz.'],
    banter: [
      ['Kuyruğun sonuna geç.', 'Kuyruk bana kısa geliyor.'],
      ['Burası özel bölge.', 'Ben de özelim.'],
    ],
    hurt: [['Kapıyı kırdım, Finn.', 'Patron beni kovacak!']],
    lastHand: [
      ['Son şans, sonra dışarı.', 'Dışarı çıkan sen olacaksın.'],
      ['Saat doldu.', 'Ek mesai yapıyorum.'],
    ],
  },
  lola: {
    intro: ['Ne içiyorsun, tatlım?', P('Rakibimin gözyaşlarını.'), 'Ooh, sert içkiler.'],
    banter: [
      ['Bu el ılık kaldı.', 'Mikrodalgaya at.'],
      ['Buzu fazla koydun.', 'Soğukkanlıyım.'],
    ],
    hurt: [['Shaker sallandı mı?', 'Bardaklar! Bardaklar kırılıyor!']],
    lastHand: [
      ['Son sipariş, tatlım.', 'Çift olsun.'],
      ['Bar kapanıyor.', 'Kapatmadan hesabı öde.'],
    ],
  },
  sal: {
    intro: ['Ödeme günü geldi, evlat.', P('Ödeyen sen olacaksın.'), 'Hah. Faiz ekliyorum.'],
    banter: [
      ['Faize faiz bindi.', 'Matematiğin bozuk, Sal.'],
      ['Kefilin var mı?', 'Kefilim şansım.'],
    ],
    hurt: [['Borcumu kapattım.', 'Bu... kâr marjım!']],
    lastHand: [
      ['Son taksit, evlat.', 'Son taksit, son faiz.'],
      ['Tahsilat zamanı.', 'Tahsil eden ben olacağım.'],
    ],
  },
  nia: {
    intro: ['Kaç kart kaldı biliyor musun?', P('Bilmem gerekmiyor.'), 'Bu yüzden kaybedeceksin.'],
    banter: [
      ['Bu kartı bekliyordum.', 'Ben de seni bekliyordum.'],
      ['Sayım tutarlı.', 'Ben tutarsızım, sürprizim.'],
    ],
    hurt: [['Say bakalım bunu.', 'Bir, iki... bu çok fazla!']],
    lastHand: [
      ['Son el. Olasılık sıfır.', 'Sıfırdan büyük bir şey çekeceğim.'],
      ['Destede kurtarıcı yok.', 'Ben buldum bile.'],
    ],
  },
  kenji: {
    intro: ['Veri setin çok küçük.', P('Kalitesi yüksek ama.'), 'Analiz edeceğim.'],
    banter: [
      ['Korelasyon yok.', 'Sebebi benim.'],
      ['Ortalama altı bir el.', 'Ortalamayı sonra yükseltirim.'],
    ],
    hurt: [['Regresyona sok bunu.', 'Model... çöktü!']],
    lastHand: [
      ['Son veri noktası.', 'En önemlisi bu olacak.'],
      ['Sonuç belli: kayıp.', 'Hakem değerlendirmesi bekle.'],
    ],
  },
  emil: {
    intro: ['Yeni icadımı gör!', P('Patlamadan önce mi?'), 'Patlamaz! Bzzt... sanırım.'],
    banter: [
      ['Devreyi yanlış bağladın!', 'Kısa devre sende.'],
      ['Teori basit, sen değilsin.', 'Pratikte göreceğiz.'],
    ],
    hurt: [['Volt mu, amper mi?', 'İKİSİ DE! Bzzzt!']],
    lastHand: [
      ['Son deney! Bzzt!', 'Sonuçlar seni şaşırtacak.'],
      ['Pil bitiyor!', 'Benim pilim tam dolu.'],
    ],
  },
  slim: {
    intro: ['Bahsini koy, sonra konuşuruz.', P('Hepsini sana karşı koydum.'), 'Oranlar bunu sevmez.'],
    banter: [
      ['Favori ben, sen sürpriz bile değilsin.', 'Sürprizi sonra görürsün.'],
      ['Kupon yine patladı.', 'Yeni kupon yazıyorum.'],
    ],
    hurt: [['Sürpriz! Bire yüz!', 'Kasa! Kasa öder mi bunu?!']],
    lastHand: [
      ['Son yarış, evlat.', 'Son düzlükte hızlanırım.'],
      ['Bahisler kapandı.', 'Benimki çoktan oynandı.'],
    ],
  },
  zora: {
    intro: ['Elini ver, falına bakayım.', P('Elim masada, bak istersen.'), 'Görüyorum... kayıp.'],
    banter: [
      ['Tarot kötü konuştu.', 'Tarot bana iyi konuşur.'],
      ['Ruhlar gülüyor.', 'Ruhlar benimle güldü.'],
    ],
    hurt: [['Kahve fincanın çatladı.', 'Bu... işaret değil!']],
    lastHand: [
      ['Son kart açılıyor.', 'Kader kartı bende.'],
      ['Fal kapandı.', 'Fincanı ters çevirdim.'],
    ],
  },
  lou: {
    intro: ['Sana bir hikâye anlatayım...', P('Kısa kes Lou, oynayalım.'), 'Gençler, hep acele.'],
    banter: [
      ['Benim zamanımda böyle oynanmazdı.', 'Zaman değişti, Lou.'],
      ['Şansım hâlâ sağlam.', 'Şansın da emekli oldu.'],
    ],
    hurt: [['Bu el bir efsane, Lou.', 'Efsaneyi ben yazardım!']],
    lastHand: [
      ['Son el, evlat. Her şey bunda.', 'Kırk yılın bir eli.'],
      ['Şansın tükeniyor.', 'Benimki yeni doldu.'],
    ],
  },
  valentino: {
    intro: ['Ailemle tanışmak ister misin?', P('Kartlarımla tanış önce.'), 'Cesursun. Şimdilik.'],
    banter: [
      ['Bir iyilik yapacağım: bırak.', 'İyiliği sakla, Don.'],
      ['Aile sabırsız.', 'Ben sabırlıyım.'],
    ],
    hurt: [['Bu teklifi reddedemezsin.', 'Bu... ailemi utandırdı!']],
    lastHand: [
      ['Son el. Sonra çocuklar gelir.', 'Çocuklar alkışlayacak.'],
      ['Son teklifim, evlat.', 'Son cevabım: hayır.'],
    ],
  },
  wade: {
    intro: ['Kasabada yeni yüz.', P('Kasabanın yeni şerifi.'), 'Şerif mi? Görelim.'],
    banter: [
      ['Atını yanlış bağlamışsın.', 'Atım bağlanmayı sevmez.'],
      ['Kurşunun yok mu?', 'Doldurdum bile.'],
    ],
    hurt: [['Öğlen vakti, kovboy.', 'Bu... çok hızlıydı!']],
    lastHand: [
      ['Son kurşun, yabancı.', 'Tek kurşun yeter.'],
      ['Güneş batıyor.', 'Batarken ben vururum.'],
    ],
  },
  marcus: {
    intro: ['Kartını bil, yeter.', P('Bildim: kazanan kart.'), 'Göreceğiz, amatör.'],
    banter: [
      ['Kart kolundan düştü.', 'Kolumda değildi, cebimdeydi.'],
      ['Hilen bile özensiz.', 'Hile değil, yetenek.'],
    ],
    hurt: [['Bu numarayı bilir misin?', 'Bu... ustalar sınıfı!']],
    lastHand: [
      ['Son numara.', 'En iyisi sona kalır.'],
      ['Perde iniyor, amatör.', 'Alkışlar benim için.'],
    ],
  },
  pemberton: {
    intro: ['Ayakkabılarını sildin mi?', P('Senin halına sildim.'), 'Ne kabalık! Hizmetçi!'],
    banter: [
      ['Çay saati geldi bile.', 'Bisküvimi ben getirdim.'],
      ['Tavırların bayağı.', 'Kazancım asil ama.'],
    ],
    hurt: [['Malikâneni satın alırım.', 'Sat... satılık değil!']],
    lastHand: [
      ['Son el. Kapı orada.', 'Kapıyı ben açtırırım.'],
      ['Çay soğuyor.', 'Zaferle ısıtırım.'],
    ],
  },
  henrik: {
    intro: ['Martini, çalkalanmış.', P('Ben kartları çalkalarım.'), 'Bu repliği ben kullanırım!'],
    banter: [
      ['Göreviniz başarısız, ajan.', 'Görev daha bitmedi.'],
      ['Bıyığım titremedi bile.', 'Bekle, titreyecek.'],
    ],
    hurt: [['Lisansım iptal mi?', 'Bıyığımın lisansı var!']],
    lastHand: [
      ['Son görev, amatör.', 'Son görev, büyük final.'],
      ['Bomba patlamak üzere.', 'Kabloyu ben keserim.'],
    ],
  },
  toni: {
    intro: ['Bu masada kural benim.', P('Kuralı da yeneceğim.'), 'Bana bak, evlat.'],
    banter: [
      ['Paranı bana ver.', 'Cüzdanım kilitli.'],
      ['Kimse bana hayır demez.', 'Ben derim, Toni.'],
    ],
    hurt: [['Haracı ödedim, Toni.', 'Bu para... sahte mi?!']],
    lastHand: [
      ['Son el. İki dolarını hazırla.', 'Son iki dolar, son zafer.'],
      ['Şehir seni yutar.', 'Şehrin sahibini ben yutarım.'],
    ],
  },
  pornolef: {
    intro: ['Saçlarımı fark ettin mi?', P('Ayna kadar parlak.'), 'Biliyorum! Teşekkürler!'],
    banter: [
      ['Kılıcım parladı, sen söndün.', 'Parlaklığın jöleden.'],
      ['Gümüş daima kazanır!', 'Altın da var bu dünyada.'],
    ],
    hurt: [['Saçında bir tutam düştü.', 'TUTAMIM! AVDOL, YARDIM!']],
    lastHand: [
      ['Son vuruş! Kılıcım hazır!', 'Makasım da hazır.'],
      ['Saçım bile yorulmadı!', 'Şimdi yorulacak.'],
    ],
  },
  avdol: {
    intro: [{ speaker: 'pornolef', text: 'MUHAMMAD AVDOL!!' }, 'YES I AM!', P('Yine mi bağırıyorsunuz?'), 'Ateş falın: yanacaksın.'],
    banter: [
      ['Kehanet hiç yanılmaz.', 'Bugün yanılacak.'],
      ['Ateşim seni ısıttı mı?', 'Sadece biraz terledim.'],
    ],
    hurt: [['Bunu kehanet etmedin!', 'YES I AM... değilim!']],
    lastHand: [
      ['Son el. Kehanet tamam.', 'Kehanetin yanlış tarihli.'],
      ['Ateşim seni yakacak.', 'Ben ateşe dayanıklıyım.'],
    ],
  },
  cowboy: {
    intro: ['Planı olan adamlara güvenmem artık.', P('Benim planım basit: kazanmak.'), 'Hepsi böyle der. Hepsi.'],
    banter: [
      ['Kamp ateşinde bundan iyi el oynanır.', 'Ateşi de ben yakarım.'],
      ['Kartların tozlu, dostum.', 'Toz kalkınca görürsün.'],
    ],
    hurt: [['Mahmuzların titriyor, kovboy.', 'Titremiyor! Sadece... yorgunum.']],
    lastHand: [
      ['Son mermi. Son el.', 'Son mermi bende.'],
      ['Güneş batıyor, dostum.', 'Gün doğumunu ben görürüm.'],
    ],
  },
  the_house: {
    intro: ['Buraya kadar geldin.', P('Buradan da gideceğim. Kasayla.'), 'Kasa yerinden oynamaz.'],
    banter: [
      ['Bütün oyunlar benim.', 'Bu oyunu ben kuruyorum.'],
      ['Kumarhane hiç kaybetmez.', 'Her şeyin bir ilki var.'],
    ],
    hurt: [['Kasanın anahtarı bu mu?', 'Bu... imkânsız. İMKÂNSIZ!']],
    lastHand: [
      ['Son el. Kasa her zaman kazanır.', 'Bugün kasa benim.'],
      ['Işıklar sönüyor, oyuncu.', 'Son ışık benim için yanar.'],
    ],
  },
};
