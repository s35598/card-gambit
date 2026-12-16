/**
 * Back-and-forth between the bosses and the player's character: an extra
 * intro script where the player answers back, mid-fight exchanges after a
 * weak hand (boss jabs, player answers) and after a strong one (player
 * brags, boss flinches), and the player's last word when the boss falls.
 *
 * Pure data; `bossDialogue.ts` picks from it deterministically.
 */
import type { BossId } from '../core/blinds';
import type { IntroLine } from './bossDialogue';

export interface BossBanter {
  /** Intro script where the player talks back (2–4 lines). */
  intro: IntroLine[];
  /** After a weak hand: [boss jab, player answer]. */
  banter: [boss: string, player: string][];
  /** After a strong hand: [player brag, boss reaction]. */
  hurt: [player: string, boss: string][];
  /** Player's line after beating this boss. */
  gloat: string[];
}

const P = (text: string): IntroLine => ({ speaker: 'player', text });

export const BOSS_BANTER: Partial<Record<BossId, BossBanter>> = {
  depo_canavari: {
    intro: ['Yine sen. Envanterde kayıtlı değilsin.', P('Kaydet o zaman. Bugün depoyu boşaltıyorum.'), 'Hah! Raflar seni yutar.'],
    banter: [
      ['Bu el iade reyonuna gidiyor.', 'Fişini sakla, geri gelecek.'],
      ['Stokta sana yer yok.', 'Ben stok değilim, müşteriyim.'],
      ['Rafın en dibi seni bekliyor.', 'Önce sen in bakalım.'],
    ],
    hurt: [
      ['Bu el raflara sığmaz!', 'Hey! Kim izin verdi buna?!'],
      ['Sayımı tekrar yap istersen.', 'Bu... sayımda yoktu!'],
    ],
    gloat: ['Depo kapandı. Anahtar bende.', 'Envanter: bir eksik canavar.'],
  },
  doktor: {
    intro: ['Nabzın hızlı. Korkuyor musun?', P('Heyecanlıyım doktor. Arada fark var.'), 'Görelim bakalım.'],
    banter: [
      ['Teşhis: zayıf el.', 'İkinci bir görüş alacağım.'],
      ['Hemşire, anestezi.', 'Uyumuyorum, doktor.'],
      ['Bu el yoğun bakımlık.', 'Taburcu olmaya geliyorum.'],
    ],
    hurt: [
      ['Bu el ameliyatsız iyileşti.', 'Bu... tıbben imkânsız.'],
      ['Nabzını kontrol et, doktor.', 'Tansiyonum çıktı...'],
    ],
    gloat: ['Taburcu oldum doktor.', 'Reçeteyi ben yazıyorum artık.'],
  },
  ev_genci: {
    intro: ['Kanka kartını yedim, kusura bakma.', P('Bulaşıkları da sen yıkıyorsun o zaman.'), 'Ya tamam ya, oyna hadi.'],
    banter: [
      ['Kanka ben uykumda daha iyi oynarım.', 'Uyu o zaman kanka, sıra bende.'],
      ['Çay koydum, sen de kendine gel.', 'Çayı da kazanınca içerim.'],
      ['Bir kartını daha yesem fark etmez.', 'Dokun da gör kanka.'],
    ],
    hurt: [
      ['Kanka bu el kiranı öder.', 'Kanka... sen bana bunu yapmazsın.'],
      ['Faturalar bugün senden.', 'Ya dur bi dakika ya!'],
    ],
    gloat: ['Faturalar senden kanka.', 'Kanepe artık benim.'],
  },
  bingol: {
    intro: ['Göl bugün aç.', P('Yüzmeyi bilirim. Sen balık tutmayı bil.'), 'Glu glu... göreceğiz.'],
    banter: [
      ['Kartların dibe çöküyor.', 'Dalgıç gönderirim.'],
      ['Su soğuk mu?', 'Ferahlatıcı.'],
      ['Glu glu...', 'Boğazına mı kaçtı?'],
    ],
    hurt: [
      ['Bu el gölü taşırır.', 'Dalgalar... nereden geldi bunlar?'],
      ['Kıyıya çıktım bile.', 'Göl seni tutamadı mı?!'],
    ],
    gloat: ['Göl kurudu.', 'Bir dahaki sefere havuzda oynarım.'],
  },
  mega_depo: {
    intro: ['MEGA depoya hoş geldin.', P('Küçüğünü de yenmiştim. Büyümen işe yaramaz.'), 'Forkliftler! Saldırın!'],
    banter: [
      ['Bunu paletlerim.', 'Paletleri ben taşırım.'],
      ['MEGA zayıf!', 'MEGA geveze.'],
      ['İndirim reyonuna gidiyor bu el.', 'İndirim sevenler kazanır.'],
    ],
    hurt: [
      ['Bu el toptan satış.', 'İMKANSIZ! Stok taştı!'],
      ['Forkliftin bozuldu galiba.', 'Bakım ekibi! Acil!'],
    ],
    gloat: ['MEGA depo, MEGA kayıp.', 'Barkodunu okuttum: kaybeden.'],
  },
  jojo: {
    intro: ['Za Warudo!', P('Zaman durunca ben de dinlenirim.'), 'Yare yare... küstah.'],
    banter: [
      ['Muda muda muda!', 'Ora ora ora!'],
      ['Zaman benim.', 'Saatini ileri al.'],
      ['Bu kadar mı?', 'Daha ısınıyorum.'],
    ],
    hurt: [
      ['Zaman yeniden akıyor, ve sen kaybediyorsun.', 'NANİ?!'],
      ['Bu elin pozu bile güzel.', 'Bu... benim pozumdu!'],
    ],
    gloat: ['Yare yare daze.', 'Zaman benden yana aktı.'],
  },
  kopek: {
    intro: ['Hav. İyi akşamlar, beyefendi.', P('İyi akşamlar. Mama getirdim.'), 'Hav! Rüşvet kabul etmem.'],
    banter: [
      ['Hangisi hangisi? Hav.', 'Kokundan bulurum.'],
      ['Beyefendi, bu el pek kaba.', 'Pardon, mendil ister misin?'],
      ['Hav hav.', 'Otur. Aferin.'],
    ],
    hurt: [
      ['Kemik ister misin?', 'Hav?! Yani... hayır, teşekkürler.'],
      ['Kuyruğun sallanıyor.', 'Sallanmıyor! Hav!'],
    ],
    gloat: ['Aferin oğlum. Otur.', 'Tasmayı ben takarım artık.'],
  },
  mei: {
    intro: ['Masaya hoş geldin. Bahsin ne?', P('Hepsi. Bugün kasayı patlatacağım.'), 'Kasa bunu çok duydu.'],
    banter: [
      ['Kasa bunu kabul etmiyor.', 'Kasaya sor bakalım bir de.'],
      ['Bunu daha önce gördüm.', 'Tekrarlar klasiktir.'],
      ['Bahsini düşür istersen.', 'Ben bahis yükseltirim.'],
    ],
    hurt: [
      ['Bu el kasayı zorlar.', 'Bu... masadaki limit üstünde.'],
      ['Kartları sen mi dağıttın?', 'Dağıttım, ama böyle değil!'],
    ],
    gloat: ['Masa benim, krupiye.', 'Fişlerimi bozdur lütfen.'],
  },
  audrey: {
    intro: ['Hesaplarını inceledim.', P('Bulabildin mi bir şey?'), 'Daha yeni başlıyorum.'],
    banter: [
      ['Bütçen açık veriyor.', 'Açığı bir elde kapatırım.'],
      ['Bu gider kalemi verimsiz.', 'Yatırım diyelim.'],
      ['Kırmızı kalemle işaretledim.', 'Yeşil kalemin yok mu?'],
    ],
    hurt: [
      ['Bunu da deftere yaz.', 'Bu... kâr marjı imkânsız.'],
      ['Denetimde temiz çıktım mı?', 'Rakamlar... tutuyor. Nasıl?'],
    ],
    gloat: ['Denetim kapandı.', 'Faturayı sana kesiyorum.'],
  },
  gattozu: {
    intro: ['Kanka As senin mi? Benim artık.', P('Geri ver kanka.'), 'You are gooner.'],
    banter: [
      ['You are gooner.', 'Sensin gooner kanka.'],
      ['Bu ne kanka, you are gooner.', 'Cebini boşalt bakalım.'],
      ['Hahaha, gooner.', 'Gülme, sıra sende.'],
      ['Kartın nerede gooner? Cebimde.', 'Cebini de alırım kanka.'],
    ],
    hurt: [
      ['Al sana gooner.', 'Kanka bu haksızlık ya, gooner.'],
      ['Who is gooner now?', 'Hâlâ sensin gooner! Değil mi?'],
    ],
    gloat: ['Kim gooner şimdi kanka?', 'Cebindekileri geri al.'],
  },
  finn: {
    intro: ['İsmin listede yok.', P('Listeyi ben yazdım.'), 'Komik. Kapı orada.'],
    banter: [
      ['Dışarı!', 'Daha yeni geldim.'],
      ['Bu el kıyafet kuralına uymuyor.', 'Ceketim yeni ama.'],
      ['Bir daha deneme.', 'Denemekten vazgeçmem.'],
    ],
    hurt: [
      ['VIP girişi bu.', 'Hey, hey! Bileklik nerede?'],
      ['Kapıyı ben açarım.', 'Patron bunu duymasın...'],
    ],
    gloat: ['VIP listesine yaz beni.', 'Kapıyı arkamdan kapat.'],
  },
  lola: {
    intro: ['Son sipariş, canım!', P('Bir kola, bir de zafer.'), 'Zafer menüde yok, tatlım.'],
    banter: [
      ['Bu el çok sulandırılmış.', 'Buz ekle, güzelleşir.'],
      ['Hesabı isteyeyim mi?', 'Hesabı sen ödeyeceksin.'],
      ['Buzu bile erimiş.', 'Sıcak bir el geliyor.'],
    ],
    hurt: [
      ['Bu el sek gelsin.', 'Vay. Bu bardağa sığmaz.'],
      ['Ev benden.', 'Bu tur benden... sanırım.'],
    ],
    gloat: ['Bahşiş masada.', 'Işıkları ben kapatırım.'],
  },
  sal: {
    intro: ['Borcunu hatırlıyorum, evlat.', P('Ben hatırlamıyorum, Sal amca.'), 'Faiz hatırlar.'],
    banter: [
      ['Faiz işliyor, evlat.', 'Erken öderim, indirim yap.'],
      ['Tık tık. Sayaç dönüyor.', 'Sayacı ben kırarım.'],
      ['Bu ödemeyi karşılamaz.', 'Taksitle öderim.'],
    ],
    hurt: [
      ['Al, peşin ödeme.', 'Peşin... kimse peşin ödemez!'],
      ['Faizi de say istersen.', 'Bu... hesabımı bozdu.'],
    ],
    gloat: ['Senedi yırttım, Sal.', 'Ödeştik amca.'],
  },
  nia: {
    intro: ['Destedeki her kartı biliyorum.', P('Bir sonrakini söyle o zaman.'), '...Sıradaki senin kaybın.'],
    banter: [
      ['Tahmin ettiğim gibi.', 'Bir sonrakini tahmin et.'],
      ['Olasılık senden yana değil.', 'Olasılık 101 dersimi aldım.'],
      ['Sayılara güvenmeliydin.', 'Ben şansa güvenirim.'],
    ],
    hurt: [
      ['Bunu da saydın mı?', 'Bu... hesabımda yoktu.'],
      ['Yüzde kaçtı bu?', 'Sıfıra yakın... olmamalıydı!'],
    ],
    gloat: ['Saymayı unuttun galiba.', 'Sayılar benden yanaydı.'],
  },
  kenji: {
    intro: ['Hipotez: kaybedeceksin.', P('Ben de bir hipotez kurdum: hayır.'), 'Veriyle konuşalım.'],
    banter: [
      ['İstatistiksel olarak anlamsız.', 'Örneklem daha küçük.'],
      ['Bu bir aykırı değer.', 'Aykırı olan sensin.'],
      ['Standart sapma yüksek.', 'Ben sapmam, düz giderim.'],
    ],
    hurt: [
      ['P-değeri bunu sevdi mi?', 'Bu... anlamlı. Çok anlamlı.'],
      ['Grafiğe ekle bunu.', 'Grafiğim... taştı.'],
    ],
    gloat: ['Hipotezin reddedildi.', 'Makaleyi ben yazarım.'],
  },
  emil: {
    intro: ['Ah, yeni bir denek!', P('Denek değilim, rakibim.'), 'Daha da iyi! Bzzzt!'],
    banter: [
      ['Bzzzt! Hata!', 'Fişini çek, düzelir.'],
      ['Deney başarısız!', 'Tekrar dene, profesör.'],
      ['Voltaj yetersiz!', 'Pil getirdim.'],
    ],
    hurt: [
      ['Bu el yüksek gerilim.', 'Sigortalar! Sigortalar attı!'],
      ['İcadın patladı mı?', 'Bu... bir özellikti! Evet!'],
    ],
    gloat: ['Patent benim.', 'Laboratuvar kapandı.'],
  },
  slim: {
    intro: ['Oranlar benden yana.', P('Ben de sürpriz sonucum.'), 'Sürprizler kuponu yakar.'],
    banter: [
      ['Kuponun yattı.', 'Kuponu yeniden yazarım.'],
      ['Bu atı kimse oynamaz.', 'Ben oynarım.'],
      ['Oranlar düşüyor.', 'Ben yükselirim.'],
    ],
    hurt: [
      ['Bire on dedin, değil mi?', 'Dedim... ama şaka yapıyordum!'],
      ['Kasa öder mi bunu?', 'Kasa... iflas edebilir.'],
    ],
    gloat: ['Kuponu bozdur, Slim.', 'Oranları ben belirlerim.'],
  },
  zora: {
    intro: ['Kartlarında kötü bir alamet var.', P('Falına bakma, elime bak.'), 'Kader ikisini de gösteriyor.'],
    banter: [
      ['Kader seni sevmiyor.', 'Kaderi ben yazarım.'],
      ['Yıldızlar ters.', 'Ben düz dururum.'],
      ['Gördüğüm gibi oldu.', 'Küren buğulanmış.'],
    ],
    hurt: [
      ['Bunu kürede gördün mü?', 'Küre... çatladı!'],
      ['Bir fal da benden.', 'Bu... kader değil!'],
    ],
    gloat: ['Falın tutmadı, Zora.', 'Kahveni ben içtim.'],
  },
  lou: {
    intro: ['Kırk yıldır bu masadayım, evlat.', P('Emeklilik vakti geldi o zaman.'), 'Hah! Önce beni yen.'],
    banter: [
      ['Eskiden daha iyi oynarlardı.', 'Eskiden sen de gençtin.'],
      ['Hah, acemi.', 'Acemi şansı derler buna.'],
      ['Bu el emekli maaşımdan düşük.', 'Maaşına zam gelir.'],
    ],
    hurt: [
      ['Bu el kırk yıla bedel.', 'Vay... ben bile görmemiştim.'],
      ['Şansın paslandı mı, Lou?', 'Pas değil... patina!'],
    ],
    gloat: ['Emekliliğin hayırlı olsun.', 'Tecrübe yetmedi, Lou.'],
  },
  valentino: {
    intro: ['Sana bir teklifim var.', P('Reddediyorum.'), 'Kimse reddetmez.'],
    banter: [
      ['Beni hayal kırıklığına uğratıyorsun.', 'Bu daha başlangıç, Don.'],
      ['Aile bundan hoşlanmayacak.', 'Aileye selam söyle.'],
      ['Bu saygısızlık.', 'Saygıyı kazanırsın, Don.'],
    ],
    hurt: [
      ['Bu reddedemeyeceğin bir el.', 'Bu... saygıyı hak ediyor.'],
      ['Aileye katılmamı ister misin?', 'Düşüneceğim... evet.'],
    ],
    gloat: ['Teklifini düşündüm: hayır.', 'Yüzüğü öpmüyorum.'],
  },
  wade: {
    intro: ['Bu kasaba ikimize dar.', P('O zaman sen git, kovboy.'), 'Çek silahını.'],
    banter: [
      ['Çok yavaşsın, yabancı.', 'Acele işe şeytan karışır.'],
      ['Iska.', 'Isınma atışıydı.'],
      ['Atın bile daha iyi oynar.', 'Atım dinleniyor.'],
    ],
    hurt: [
      ['Bang.', 'Hızlı... çok hızlı.'],
      ['Şapkanı tut, kovboy.', 'Şapkam! Şapkamı düşürdün!'],
    ],
    gloat: ['Şerif yıldızı bende.', 'Gün batımına sen git.'],
  },
  marcus: {
    intro: ['Kartlarına dokunabilir miyim?', P('Dokun ama yüzük takma.'), 'Ustayla konuşuyorsun.'],
    banter: [
      ['Amatör hareket.', 'Amatörler eğlenir.'],
      ['Kolundan gördüm o kartı.', 'Kolumda sadece saat var.'],
      ['Ellerin titriyor.', 'Heyecandan.'],
    ],
    hurt: [
      ['El çabukluğu, marifet.', 'Bu... ben bile göremedim.'],
      ['Temiz el, Marcus.', 'Çok temiz. Fazla temiz.'],
    ],
    gloat: ['Usta da yenilir.', 'Desteni ben karıştırırım.'],
  },
  pemberton: {
    intro: ['Ah, sıradan biri.', P('Sıradan ama kazanan biri.'), 'Hah. Çok kaba.'],
    banter: [
      ['Ne kadar kaba.', 'Kabayım ama kibarım.'],
      ['Çatalı yanlış elde tutuyorsun.', 'Ben elle yerim.'],
      ['Hizmetçi, bunu kaldır.', 'Hizmetçi izinde.'],
    ],
    hurt: [
      ['Bu el çaydan daha sıcak.', 'Monoklüm! Monoklüm düştü!'],
      ['Tek sayılar sana mı kaldı?', 'Bu... asil bir eldi.'],
    ],
    gloat: ['Çayı ben koyarım, lordum.', 'Şatonun anahtarı bende.'],
  },
  henrik: {
    intro: ['Adım Kaval. Henrik Kaval.', P('Benimki önemli değil. Sonuç önemli.'), 'Ooh, gizemli. Beğendim.'],
    banter: [
      ['Ajan değil, amatörsün.', 'Gizli ajanlar belli etmez.'],
      ['Bıyığımı bile bozmadın.', 'Tarağını hazırla.'],
      ['Bu el gizli bile değildi.', 'Plan B geliyor.'],
    ],
    hurt: [
      ['Görev: bıyık dümdüz.', 'Bıyığım! Bıyığım sarktı!'],
      ['Karizma eridi mi, Kaval?', 'Henrik Kaval... asla erimez!'],
    ],
    gloat: ['Görev tamam, Kaval.', 'Bıyığını ben düzeltirim.'],
  },
  toni: {
    intro: ['Burası benim şehrim.', P('Kirayı kim ödüyor?'), 'Sen. Her el iki dolar.'],
    banter: [
      ['Bana saygısızlık mı yapıyorsun?', 'Sadece kartlarımı oynuyorum.'],
      ['Bu el payımı karşılamaz.', 'Pay yok, Toni.'],
      ['Çok küçüksün.', 'Küçük ama sinsi.'],
    ],
    hurt: [
      ['Haraç bu sefer benden.', 'Bu... benim şehrimde olmaz!'],
      ['Yaran mı kaşınıyor?', 'Kimse yaramdan bahsetmez!'],
    ],
    gloat: ['Şehir artık benim, Toni.', 'Haracını geri al.'],
  },
  pornolef: {
    intro: ['Gümüş kılıcım hazır!', P('Ben de makasımı getirdim.'), 'Saçıma yaklaşma!'],
    banter: [
      ['Fazla yavaş!', 'Kılıcın paslı mı?'],
      ['Saçım bozulmadı bile.', 'Jöleni bitireceğim.'],
      ['Kılıcım bunu bile yormadı.', 'Yorulacak, sabret.'],
    ],
    hurt: [
      ['Saçın bir milim düştü.', 'HAYIR! SAÇIM!'],
      ['Kılıç kınına, şövalye.', 'Bir şövalye asla... ah.'],
    ],
    gloat: ['Saçın hâlâ güzel, merak etme.', 'Kılıcını hatıra tutarım.'],
  },
  avdol: {
    intro: [{ speaker: 'pornolef', text: 'MUHAMMAD AVDOL!!' }, 'YES I AM!', P('Kim bağırdı şimdi?'), 'Kehanetim seni bekliyordu.'],
    banter: [
      ['Kehanetim gerçekleşti.', 'Bir sonrakini bilemezsin.'],
      ['Ateş yalan söylemez.', 'Ben suyla gelirim.'],
      ['Bunu da gördüm.', 'Gözlük tak, Avdol.'],
    ],
    hurt: [
      ['Bunu da gördün mü?', 'Göremedim... nasıl?!'],
      ['Ateşin söndü mü?', 'YES I AM... şaşırdım.'],
    ],
    gloat: ['Kehanetini ben yazdım.', 'NO YOU ARE NOT.'],
  },
  cowboy: {
    intro: ['Masada silahsız adam görmek ne güzel.', P('Benim silahım kartlarım.'), 'O zaman ikisini şimdiden vurdum.'],
    banter: [
      ['Bu elle kasabadan bile çıkamazsın.', 'Atım hazır, merak etme.'],
      ['Ölü göz hiç ıskalamaz.', 'Bugün ıskalamayı öğrenirsin.'],
      ['Öksürüğüm bile senden güçlü.', 'Bir doktora görün, kovboy.'],
    ],
    hurt: [
      ['Bu el kasabayı yerinden oynatır.', 'Pekâlâ... bunu beklemiyordum.'],
      ['Silahını kılıfına koy, kovboy.', 'Kahretsin! Nereden çıktı bu?'],
    ],
    gloat: ['Şapkanı ben taşırım artık.', 'Atına iyi bak, kovboy.'],
  },
  the_house: {
    intro: ['Kumarhaneme hoş geldin.', P('Kısa süreliğine. Sonra benim olacak.'), 'Kasa her zaman kazanır.'],
    banter: [
      ['Kasanın gücünü hafife alıyorsun.', 'Kasa da bir gün kaybeder.'],
      ['Bu el bahşiş bile değil.', 'Bahşişi sonra veririm.'],
      ['Sıkıldım.', 'Asıl şimdi başlıyoruz.'],
    ],
    hurt: [
      ['Kasa bunu öder mi?', 'Bu... kumarhane tarihinde yok.'],
      ['Sana bir koltuk ayırayım mı?', 'Koltuğumdan kalkmam!'],
    ],
    gloat: ['Kumarhanenin yeni sahibi benim.', 'Kasa kaybetti, Victor.'],
  },
};

/** Generic player answers for bosses without their own banter. */
export const PLAYER_RETORTS = ['Daha başlamadım bile.', 'Bekle ve gör.', 'Bir sonraki el senin için.'];
export const PLAYER_BRAGS = ['Bu nasıldı?', 'Sıradaki daha güçlü.', 'Hesabını yap bakalım.'];
export const PLAYER_GLOATS = ['Sıradaki gelsin.', 'Kolay oldu.'];
