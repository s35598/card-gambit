/**
 * A third, larger batch of lines for every character boss, so fights don't
 * keep repeating the same jokes: more intros, jabs, flinches, last-hand
 * pressure, taunts, defeat and victory lines, and the player's last words.
 *
 * Pure data; `bossDialogue.ts` merges it with `BOSS_DIALOGUE`, `BOSS_BANTER`
 * and `BOSS_BANTER_MORE`, and the pickers avoid lines shown lately.
 *
 * gattozu0 says "gooner" in every line. Ev Genci's intros all start with
 * his fixed opener (`INTRO_OPENER`), so the scripts here go on from it.
 */
import type { BossId } from '../core/blinds';
import type { IntroLine } from './bossDialogue';

export interface BossTalkExtra {
  /** More intro scripts (the player may talk back). */
  intro: IntroLine[][];
  /** After a weak hand: [boss jab, player answer]. */
  banter: [boss: string, player: string][];
  /** After a strong hand: [player brag, boss reaction]. */
  hurt: [player: string, boss: string][];
  /** Down to the last hand: [boss pressure, player answer]. */
  lastHand: [boss: string, player: string][];
  /** Lone jabs (used when a boss has no paired banter). */
  taunt: string[];
  /** The player beat the boss. */
  defeat: string[];
  /** The boss ended the run. */
  victory: string[];
  /** The player's last word over this boss. */
  gloat: string[];
}

const P = (text: string): IntroLine => ({ speaker: 'player', text });
const PORNOLEF = (text: string): IntroLine => ({ speaker: 'pornolef', text });

export const BOSS_TALK_EXTRA: Partial<Record<BossId, BossTalkExtra>> = {
  depo_canavari: {
    intro: [
      ['Mesai bitmeden sayım yapacağız.', P('Benim mesaim yeni başladı.'), 'O zaman fazla mesaiye kalırsın.'],
      ['Koli bandı, etiket, barkod...', P('Bir de ben, depo sahibi gibi.'), 'Sahibi benim! Raflar benim!'],
    ],
    banter: [
      ['Bu eli fireye yazıyorum.', 'Fire sensin, ben kâr hanesiyim.'],
      ['Transpalet geliyor, kenara çekil.', 'Transpalet beni taşıyamaz.'],
      ['Bu kartlar nemli, küf kokuyor.', 'Kokan senin depon.'],
      ['Sayım fişine "eksik" yazdım.', 'Silgi bende, düzeltirim.'],
      ['Teslimat gecikti, senin gibi.', 'Kargo yolda, sabırlı ol.'],
    ],
    hurt: [
      ['Bu el tır dolusu!', 'Rampa! Rampa yetmiyor!'],
      ['Stok fazlası sende, bende değil.', 'Bu... sistemde görünmüyordu!'],
      ['Depon taşıyor, kapıyı aç.', 'Kepenk sıkıştı! Yardım!'],
    ],
    lastHand: [
      ['Son koli. Bantlıyorum seni.', 'Bantı açacak makas bende.'],
      ['Işıkları kapatıyorum, müşteri.', 'Karanlıkta da sayarım.'],
    ],
    taunt: ['Fireye yazıldın.', 'Raf ömrün bitti.'],
    defeat: ['Envanterim... alt üst oldu.', 'Raflar çöktü. Ben de.', 'Sayım sende kaldı...'],
    victory: ['Barkodun okundu: kaybeden.', 'Seni de koliledim, adres yok.', 'Depoda sonsuza dek kalacaksın.'],
    gloat: ['Depo boşaldı, kapıyı ben kilitlerim.', 'Fazla mesaiye sen kal.'],
  },
  mega_depo: {
    intro: [
      ['Kampanya var: bir kayıp alana bir kayıp bedava!', P('Ben iade almaya geldim.'), 'İade yok! MEGA iade yok!'],
      ['Burada her raf beş kat.', P('Ben de beş kat iyi oynarım.'), 'MEGA laf! MEGA ceza!'],
    ],
    banter: [
      ['Bu el küçük boy paket.', 'Küçük paket, büyük sürpriz.'],
      ['MEGA indirim: senin şansın.', 'İndirimi sen yaşayacaksın.'],
      ['Jokerin rafa kalktı! MEGA!', 'Raf merdiveni bende.'],
      ['Bu el ekonomi boy bile değil.', 'Ekonomi benim işim değil.'],
      ['Toptancıya kafa tutma!', 'Perakende de yenebilir.'],
    ],
    hurt: [
      ['MEGA el! Senden büyük!', 'İmkansız! Benden büyük yok!'],
      ['Bunu da rafa kaldır bakalım.', 'Raf... raf çöküyor!'],
      ['Hangi koridordasın, MEGA?', 'Kayboldum! Kendi depomda!'],
    ],
    lastHand: [
      ['MEGA son! MEGA kapanış!', 'Kapanış indirimi benden.'],
      ['Son forklift seni ezecek!', 'Forklift park halinde.'],
    ],
    taunt: ['MEGA fiyasko!', 'Toptan zayıf.'],
    defeat: ['MEGA... yenildim...', 'Kampanya iptal edildi...', 'Stoklar tükendi. Ben de.'],
    victory: ['Seni toptan sattım.', 'MEGA zafer! Kasaya gel!', 'Fişin bende, kaybın sende.'],
    gloat: ['Mini oyuncu, MEGA zafer.', 'Kepenkleri ben indiriyorum.'],
  },
  doktor: {
    intro: [
      ['Muayene sırası sende.', P('Randevum yoktu ama geldim.'), 'Acil servise hoş geldin.'],
      ['Eldivenlerimi giydim.', P('Ben de şans kolyemi taktım.'), 'Kolye ameliyatta çıkarılır.'],
    ],
    banter: [
      ['Bu el sevk edilmeli.', 'Sevk kâğıdını sen imzala.'],
      ['Tahliller kötü çıktı.', 'Laboratuvarı değiştireceğim.'],
      ['Bu elin tedavisi yok.', 'Alternatif tıp deniyorum.'],
      ['Refleksler yavaş.', 'Çekici bırak, doktor.'],
      ['Sana dinlenme raporu yazayım.', 'Raporu sen al, ben oynuyorum.'],
    ],
    hurt: [
      ['Bu el şifa gibi geldi.', 'Tıp kitaplarında yok bu!'],
      ['Ameliyat başarılı, hasta ben.', 'Neşter... elimden kaydı.'],
      ['Doktor, sen solgun görünüyorsun.', 'Bir sandalye... lütfen.'],
    ],
    lastHand: [
      ['Son nefes, son el.', 'Derin bir nefes aldım bile.'],
      ['Monitör düz çizgiye yaklaşıyor.', 'Zirveyi göreceksin.'],
    ],
    taunt: ['Hasta kaybediyoruz.', 'Bu el yoğun bakımda.'],
    defeat: ['Hipokrat beni affetsin.', 'Diplomamı geri verebilirim.', 'Teşhisim yanlıştı...'],
    victory: ['Vaka kapandı.', 'Raporun hazır: kaybettin.', 'Bir sonraki hasta!'],
    gloat: ['Reçete: bir zafer, günde üç kez.', 'Geçmiş olsun, doktor.'],
  },
  ev_genci: {
    intro: [
      ['Kanka sesimi duydun mu? Odadan çıktım.', P('Bu saatte mi kalktın?'), 'Kartlar beni çağırdı kanka.'],
      ['Kanka bugün oyun gecesi, kimse uyumuyor.', P('Bulaşıklar seni bekliyor.'), 'Bulaşık yarın, kart şimdi.'],
      ['Kanka zil çaldı, kargo sendeymiş.', P('Hangi kargo?'), 'Yenilgi kargosu kanka, imzala.'],
    ],
    banter: [
      ['Kanka bu el bayat ekmek gibi.', 'Ekmeği de sen bitirdin.'],
      ['Kanka şarjım bitti, senin el gibi.', 'Şarj aletimi geri ver önce.'],
      ['Kanka wifi şifresi senin el kadar zayıf.', 'Şifreyi ben koydum kanka.'],
      ['Kanka bu eli halıya süpürürüm.', 'Süpürge benim odamda kanka.'],
      ['Kanka market sırası, bu el gibi uzun.', 'Sırada da yenerim seni.'],
    ],
    hurt: [
      ['Kanka bu el bütün aidatı öder.', 'Kanka aidat yarı yarıya demiştik!'],
      ['Buzdolabını ben doldurdum.', 'Kanka bu... çok duygusal.'],
      ['Kanka kanepeden kalk.', 'Ya kanka beş dakika dur!'],
    ],
    lastHand: [
      ['Kanka son el, sonra bulaşık.', 'Bulaşık senin, ben söyledim.'],
      ['Kanka ışığı kapatıyorum, son el.', 'Ben karanlıkta da görürüm.'],
    ],
    taunt: ['Kanka uyandır beni biri.', 'Kanka bu el ne ya.'],
    defeat: ['Kanka tamam, kira benden bu ay.', 'Kanka ben odama gidiyorum.', 'Kanka helal, dolap senin.'],
    victory: ['Kanka sen bulaşıkları yıka, ben yatıyorum.', 'Kanka kira da senden bu ay.', 'Kanka bir dahakine.'],
    gloat: ['Kanka kanepe benim, battaniye de.', 'Bulaşıklar sende kanka.'],
  },
  bingol: {
    intro: [
      ['Göl bugün durgun.', P('Fırtına öncesi sessizlik.'), 'Fırtına benim adım.'],
      ['Kıyıda kartlar ıslanır.', P('Su geçirmez destem var.'), 'Göl her şeyi geçirir.'],
    ],
    banter: [
      ['Bu el bir dalgada gitti.', 'Sörf tahtamı getirdim.'],
      ['Göl bu kartı yuttu.', 'Göl de hazımsızlık çekecek.'],
      ['Yosun tuttu kartların.', 'Yosun şans getirir.'],
      ['Olta attım, sen takıldın.', 'Yemi ben yedim, kanca sende.'],
      ['Bu el dipte kaldı.', 'Dalgıç gözlüğüm hazır.'],
    ],
    hurt: [
      ['Bu el göle taş gibi düştü!', 'Halkalar... her yere yayıldı!'],
      ['Gölünde balık kalmadı.', 'Balıklarım! Geri gelin!'],
      ['Tsunami geliyor, Bingöl.', 'Bu gölde tsunami olmaz!'],
    ],
    lastHand: [
      ['Son el. Su boğazına geldi.', 'Nefesimi tutarım.'],
      ['Göl seni çağırıyor.', 'Meşgulüm, sonra ararım.'],
    ],
    taunt: ['Dibe vurdun.', 'Kartların su aldı.'],
    defeat: ['Göl kurudu... gerçekten.', 'Dalgalarım durdu.', 'Kıyıya vurdum, ben.'],
    victory: ['Göl sakin, sen dipte.', 'Glu glu, elveda.', 'Göl bir oyuncu daha aldı.'],
    gloat: ['Gölü ben yüzerek geçtim.', 'Havlu getirdim, sana.'],
  },
  jojo: {
    intro: [
      ['Bir saniye... zaman durdu mu?', P('Ben hâlâ hareket ediyorum.'), 'NANİ?!'],
      ['Oraoraora mı, mudamuda mı?', P('Hiçbiri. Kartlarımı oynayacağım.'), 'Yare yare daze...'],
    ],
    banter: [
      ['Zaman dursa bile bu el kurtulmaz.', 'Saatini kurdum, tıkır tıkır.'],
      ['Muda! Bu el muda!', 'Muda dediğin bir sonraki el.'],
      ['Standın bile yok.', 'Standım kartlarımın içinde.'],
      ['Beş saniye. Bu kadar yeter.', 'Bana bir saniye yeter.'],
      ['Poz bile veremiyorsun.', 'Pozumu zafer için saklıyorum.'],
    ],
    hurt: [
      ['ORAORAORA!', 'Bu... bu bir Stand mı?!'],
      ['Zaman benim için akıyor.', 'Saatim... ileri gidiyor!'],
      ['Yare yare, JoJo.', 'Benim repliğimi çaldın!'],
    ],
    lastHand: [
      ['Son saniye. Zaman duruyor.', 'Durmadan önce oynarım.'],
      ['Za Warudo! Son el!', 'Toki wo tomare yetmez.'],
    ],
    taunt: ['Muda muda.', 'Za Warudo ve sen bittin.'],
    defeat: ['Bu benim son pozum muydu?', 'Yare yare... kaybettim.', 'Zaman bana ihanet etti.'],
    victory: ['Zaman durdu, oyunun da.', 'Muda! Hepsi muda!', 'Bir sonraki bölümde görüşürüz.'],
    gloat: ['Zamanı ben başlattım.', 'Yare yare, kolay oldu.'],
  },
  kopek: {
    intro: [
      ['İyi akşamlar. Kuyruğumu sallamamaya çalışıyorum.', P('Pek başarılı değilsin.'), 'Hav. Pardon.'],
      ['Tasma değil, kravat bu.', P('Çok şık, beyefendi.'), 'Teşekkürler. Şimdi kartlar.'],
    ],
    banter: [
      ['Bu el kemiksiz, beyefendi.', 'Kemiği sona saklıyorum.'],
      ['Kokladım, bu el bayat.', 'Burnun yanılıyor.'],
      ['Hav. Yani, maalesef.', 'Havlamaya başladın bile.'],
      ['Sizi kulübe almazlar.', 'Kulübeni ben alırım.'],
      ['Bir top atsam kovalarsınız gibi.', 'Topu sen getir, beyefendi.'],
    ],
    hurt: [
      ['Otur! Aferin!', 'Hav! Yani... oturdum.'],
      ['Kuyruğun düştü.', 'Kuyruğum sakin! Gayet sakin!'],
      ['Kravatın kaydı, beyefendi.', 'Hav hav! Pardon, panikledim.'],
    ],
    lastHand: [
      ['Son el, beyefendi. Hav.', 'Son el, kuçu kuçu.'],
      ['Kemiği gömmeye gidiyorum.', 'Ben de kazmaya geliyorum.'],
    ],
    taunt: ['Hav. Zayıf.', 'Kuyruğumu bile sallatmadınız.'],
    defeat: ['Kulübeme dönüyorum.', 'Hav... bugün kötü bir köpektim.', 'Kravatımı çıkarıyorum.'],
    victory: ['Kemik benim, beyefendi.', 'Hav! Yani, iyi geceler.', 'Tasmanızı ben taktım.'],
    gloat: ['Aferin köpek, otur.', 'Kemiğini hak etmedin.'],
  },
  mei: {
    intro: [
      ['Kartlar karıldı. İki kere.', P('Üçüncüyü ben karayım.'), 'Krupiyeye dokunulmaz.'],
      ['Masa kuralları duvarda yazıyor.', P('Okumadım.'), 'O zaman pahalıya öğrenirsin.'],
    ],
    banter: [
      ['Aynı hareket, aynı sonuç.', 'Bu sefer farklı olacak.'],
      ['Fişlerin azalıyor.', 'Sen saymaya devam et.'],
      ['Kasa teşekkür eder.', 'Kasa şimdilik sevinsin.'],
      ['Bunu bir kere gördüm. Yeter.', 'Yenisi geliyor.'],
      ['Elin titriyor, tatlım.', 'Kartlar ağır geliyor.'],
    ],
    hurt: [
      ['Kasaya bir bakar mısın?', 'Bu... kasadan çıktı mı?'],
      ['Yeni bir numara, Mei.', 'Bunu daha önce görmedim!'],
      ['Fişleri bana itebilirsin.', 'Müdüre haber vermem lazım.'],
    ],
    lastHand: [
      ['Son dağıtım, tatlım.', 'Son dağıtım, büyük el.'],
      ['Bahis yapılmaz artık.', 'Bahsi çoktan yaptım.'],
    ],
    taunt: ['Tekrar. Sıkıcı.', 'Kasa memnun.'],
    defeat: ['Masa kapandı. Senin lehine.', 'Kartları toplayayım...', 'Müdür bunu duymasın.'],
    victory: ['Masa boşaldı. Sıradaki.', 'Fişlerin kasada, tatlım.', 'Bahisler kapandı. Sen de.'],
    gloat: ['Kasa bu gece kaybetti.', 'Bahşişini sonra veririm, Mei.'],
  },
  audrey: {
    intro: [
      ['Vergi dairesi bu masayı inceliyor.', P('Faturalarım tam.'), 'Bakalım. Satır satır.'],
      ['Beyannamen eksik.', P('Kazancımı sonra beyan ederim.'), 'Kazanç mı? Gülerim.'],
    ],
    banter: [
      ['Bu el gider olarak düşülmez.', 'Muhasebecimle konuşurum.'],
      ['Kesinti, kesinti, kesinti.', 'Kesintiye karşı itirazım var.'],
      ['Rakamların kırmızı.', 'Kırmızı şanslı renk.'],
      ['Ceza faizi işledi.', 'Taksitlendir lütfen.'],
      ['Makbuz yok, kayıt yok.', 'Kayıt dışı kazanacağım.'],
    ],
    hurt: [
      ['Bunu da deftere yaz.', 'Defter... sayfa yetmiyor!'],
      ['Vergi iadesi bekliyorum.', 'İade mi?! Asla!'],
      ['Hesap makineni kontrol et.', 'Bu rakam doğru olamaz!'],
    ],
    lastHand: [
      ['Son kontrol. Haciz yakın.', 'Haciz memuru geç kalacak.'],
      ['Hesap kapanıyor.', 'Bakiye benden yana.'],
    ],
    taunt: ['Kesildi.', 'Bütçe açığı büyüyor.'],
    defeat: ['Denetim raporum... olumlu.', 'Rakamlar senden yana.', 'Dosyayı kapatıyorum.'],
    victory: ['Hesabın kapandı.', 'İcra dairesi seni bekliyor.', 'Son makbuzun bu.'],
    gloat: ['Denetim temiz, Audrey.', 'Makbuzu çerçeveletirim.'],
  },
  gattozu: {
    intro: [
      ['Kanka hoş geldin gooner.', P('Gooner deme kanka.'), 'Tamam gooner, demem gooner.'],
      ['Gooner geldi, kartları saklayın.', P('Ben gooner değilim!'), 'Söyleyen gooner kanka. Hahaha.'],
      ['Kanka yüzünden belli, you are gooner.', P('Yüzümle ne alakası var?'), 'Gooner yüzü bu kanka, aynaya bak.'],
    ],
    banter: [
      ['Bu el tam gooner eli kanka.', 'Gooner eli bile kazanır.'],
      ['Kanka gooner moduna mı geçtin?', 'Moduna gelme kanka.'],
      ['Gooner oynuyor, herkes gülüyor.', 'Kimse gülmüyor kanka.'],
      ['Kanka sen gooner değilsin, gooner kralısın.', 'Taç bende o zaman.'],
      ['Gooner gooner, kartın nerede?', 'Cebindeyse alırım.'],
      ['Hahaha kanka bu el tam gooner.', 'Gülme, sırada sen varsın.'],
    ],
    hurt: [
      ['Gooner bunu yapar mı kanka?', 'Gooner... sen değil misin?!'],
      ['Söyle bakalım, kim gooner?', 'Kanka hâlâ sensin gooner! Galiba.'],
      ['Bu el gooner işi değil.', 'Kanka bu gooner şansı, hile!'],
    ],
    lastHand: [
      ['Son el gooner, cebime hazır ol.', 'Cebin delik kanka.'],
      ['Kanka bir hak kaldı gooner.', 'Bir hak yeter kanka.'],
    ],
    taunt: ['Gooner gooner gooner.', 'Kanka gooner mısın sen?', 'You are gooner, kesin.'],
    defeat: [
      'Tamam kanka, kazandın. Hâlâ gooner ama.',
      'Gooner beni yendi... ayıp oldu.',
      'Kanka bunu kimseye anlatma gooner.',
    ],
    victory: ['Dedim sana kanka, gooner.', 'Gooner gibi kaybettin kanka.', 'You are gooner. Sonsuza dek.'],
    gloat: ['Kim gooner şimdi?', 'Gooner sensin kanka, belli oldu.'],
  },
  finn: {
    intro: [
      ['Kartlarını kapıda bırak.', P('Kartlarım benimle gelir.'), 'O zaman üstünü arayacağım.'],
      ['Bu gece müzik yüksek, sabır düşük.', P('Benim sabrım bol.'), 'Benimki değil, ahbap.'],
    ],
    banter: [
      ['Ayakkabıların kurala uymuyor.', 'Spor ayakkabı şanslıdır.'],
      ['Bu el giremez.', 'Arka kapıdan gireriz.'],
      ['Listede adın yok, ahbap.', 'Liste baştan yazılacak.'],
      ['Burası VIP, sen değilsin.', 'VIP olmak için geldim.'],
      ['Kolunu bırakmam.', 'Kolum zaten kazanıyor.'],
    ],
    hurt: [
      ['Kapıyı ben açtım, ahbap.', 'Bu... kimin anahtarı?!'],
      ['VIP bilekliğim geldi.', 'Sahte olmalı! Kontrol edin!'],
      ['Telsizden yardım iste.', 'Merkez! Takviye lazım!'],
    ],
    lastHand: [
      ['Son şansın. Sonra kaldırım.', 'Kaldırımda bekleyen sen olacaksın.'],
      ['Bir adım daha, dışarıdasın.', 'Bir adım, içerideyim.'],
    ],
    taunt: ['Kapı dışarı.', 'Burası sana göre değil.'],
    defeat: ['Hoş geldin, ahbap. İçeri gir.', 'Bileklik senin.', 'Kapı açık. Geç.'],
    victory: ['Kapıdan dışarı, ahbap.', 'Listeye kara kalemle yazıldın.', 'Bir daha bu kapıya gelme.'],
    gloat: ['Kapıyı arkamdan kapat, Finn.', 'Listeye adımı yaz.'],
  },
  lola: {
    intro: [
      ['Happy hour bitti, canım.', P('Benim saatim yeni başlıyor.'), 'O zaman acele et.'],
      ['Shaker hazır, buz hazır.', P('Ben de hazırım.'), 'Bakalım ne kadar sert içiyorsun.'],
    ],
    banter: [
      ['Bu el limonata gibi.', 'Limonata da ferahlatır.'],
      ['Bardak yarı boş, canım.', 'Bardak yarı dolu, Lola.'],
      ['Bu el köpüklü ama boş.', 'Köpüğün altında sürpriz var.'],
      ['Buz koyayım mı, soğuk oyun?', 'Isınmak üzereyim.'],
      ['Hesabın kabarıyor.', 'Hesabı kazanınca öderim.'],
    ],
    hurt: [
      ['Bu el çifte sek geldi.', 'Vay canına... güçlü.'],
      ['Bir tur daha açar mısın?', 'Bar... bar senin, canım.'],
      ['Shaker titriyor mu?', 'Elim kaydı, sadece o!'],
    ],
    lastHand: [
      ['Son kadeh, canım.', 'Son kadeh zafere.'],
      ['Işıklar yanıp sönüyor.', 'Kapanmadan son bir el.'],
    ],
    taunt: ['Sulandırılmış.', 'Hesap lütfen.'],
    defeat: ['Bu gece bar senin.', 'Kadehimi sana kaldırıyorum.', 'Son siparişi sen verdin.'],
    victory: ['Bar kapandı, canım.', 'Hesabın masada.', 'Taksi çağırayım mı?'],
    gloat: ['Bahşişi sen ver, Lola.', 'Son kadeh benden.'],
  },
  sal: {
    intro: [
      ['Evlat, babanı tanırdım.', P('Babam borç almazdı.'), 'Herkes alır evlat, er ya da geç.'],
      ['Defterime bak, adın kalın harflerle yazılı.', P('Silgi getirdim.'), 'Mürekkep silinmez, evlat.'],
    ],
    banter: [
      ['Faiz uyumaz, evlat.', 'Ben de uyumam.'],
      ['Taksit günü geldi.', 'Taksitler ertelendi.'],
      ['Sal amca sabırlıdır, bir yere kadar.', 'Benim sabrım sınırsız.'],
      ['Bu el anaparayı bile ödemez.', 'Ana para benim cebimde.'],
      ['Teminat olarak ne verirsin?', 'Bir sonraki elimi.'],
    ],
    hurt: [
      ['Faiziyle birlikte al.', 'Bu... fazla bile, evlat.'],
      ['Defterini kapat, Sal.', 'Defterim... yırtıldı!'],
      ['Senet bende artık.', 'Nereden buldun onu?!'],
    ],
    lastHand: [
      ['Son taksit, evlat.', 'Son taksit, tam ödeme.'],
      ['Adamlarım dışarıda bekliyor.', 'Onlara da çay söyledim.'],
    ],
    taunt: ['Faiz işliyor.', 'Borç büyüyor, evlat.'],
    defeat: ['Defter kapandı, evlat.', 'Sal amca bugün zarar etti.', 'Borcun yok artık.'],
    victory: ['Ömür boyu taksit, evlat.', 'Sal amca hep alır.', 'Faizin faizi işledi.'],
    gloat: ['Defterini yaktım, Sal.', 'Borç bitti, amca.'],
  },
  nia: {
    intro: [
      ['Destede on altı resimli kart kaldı.', P('Sen sayarken ben oynarım.'), 'Saymadan oynayan kaybeder.'],
      ['Yüzde altmış iki ihtimalle kaybedeceksin.', P('Kalan otuz sekiz bana yeter.'), 'Hesaplanmış bir umut.'],
    ],
    banter: [
      ['Beklenen değer: düşük.', 'Beklenmedik değer geliyor.'],
      ['Bu kartı üç el önce gördüm.', 'Dördüncüyü göremezsin.'],
      ['Sayım artı iki. Senin aleyhine.', 'Ben eksiye oynarım.'],
      ['Destede senin kartın kalmadı.', 'Ben kendi kartımı yaratırım.'],
      ['Hesap tutuyor.', 'Hesap makinen bozuk.'],
    ],
    hurt: [
      ['Bu kartı saymış mıydın?', 'Sayım... karıştı!'],
      ['İhtimal sence kaçtı?', 'Sıfıra yakındı... yakındı!'],
      ['Deste bana gülümsüyor.', 'Desteler gülümsemez!'],
    ],
    lastHand: [
      ['Son el. Kazanma ihtimalin yüzde dört.', 'Yüzde dört bana bol.'],
      ['Destede tek bir kartın kaldı.', 'O kart yeter.'],
    ],
    taunt: ['Hesaplandı.', 'Olasılık dışı değil.'],
    defeat: ['Sayım hatası. Benim.', 'İhtimali kabul ediyorum.', 'Bu... istatistiksel bir mucize.'],
    victory: ['Yüzde yüz kesin.', 'Saydım, bitti.', 'Desteyi ben bilirim.'],
    gloat: ['Bunu sayamadın, Nia.', 'Olasılığı ben yazdım.'],
  },
  kenji: {
    intro: [
      ['Kontrol grubu sensin.', P('Deney grubunu yenmek için.'), 'İlginç bir hipotez.'],
      ['Grafiklerim hazır.', P('Benim de bir trendim var: kazanmak.'), 'Bu bir aykırı değer olur.'],
    ],
    banter: [
      ['Korelasyon zayıf.', 'Nedensellik güçlü.'],
      ['Ortalamanın altında.', 'Ortalama sıkıcıdır.'],
      ['Bu el gürültü, sinyal değil.', 'Sinyal geliyor, bekle.'],
      ['Güven aralığın çok geniş.', 'Güvenim dar ama keskin.'],
      ['Yeniden örneklem al.', 'Örneklemi sen al.'],
    ],
    hurt: [
      ['Grafik yukarı gidiyor, Kenji.', 'Bu bir anomali olmalı!'],
      ['Hipotezin çöktü.', 'Veri seti bozuk!'],
      ['Regresyonu tekrar çiz.', 'Eğim... dikleşti...'],
    ],
    lastHand: [
      ['Son veri noktası.', 'Trendi değiştirecek nokta.'],
      ['Sonuç neredeyse kesin.', 'Neredeyse, kesin değildir.'],
    ],
    taunt: ['Anlamsız.', 'Gürültü.'],
    defeat: ['Makalemi geri çekiyorum.', 'Veriler senden yana.', 'Hipotez reddedildi. Tamamen.'],
    victory: ['Sonuç anlamlı. Kaybettin.', 'Veri yalan söylemez.', 'Makaleme dipnot oldun.'],
    gloat: ['Aykırı değer kazandı.', 'Grafiğimi duvarına as.'],
  },
  emil: {
    intro: [
      ['Dikkat, bu makine biraz kıvılcım saçar!', P('Biraz mı?'), 'Tamam, çok! Bilim için!'],
      ['Gözlüklerini tak.', P('Neden?'), 'Bzzzt! İşte bu yüzden!'],
    ],
    banter: [
      ['Devre kısa, el de kısa!', 'Sigortam yerinde.'],
      ['Kıvılcım bile çıkmadı.', 'Kıvılcım içeride birikiyor.'],
      ['Prototip senden iyi çalışıyor.', 'Prototipin dumanlar içinde.'],
      ['Ampul söndü, fikir yok!', 'Ben yedek ampul getirdim.'],
      ['Bzzzt! Hatalı giriş!', 'Yeniden başlatıyorum.'],
    ],
    hurt: [
      ['Yüksek voltaj!', 'Saçlarım! Saçlarım dikildi!'],
      ['Makinen duman çıkarıyor.', 'Bu bir özellik! Özellik!'],
      ['Patent bende artık.', 'Hayır! Benim icadımdı!'],
    ],
    lastHand: [
      ['Son deneme! Şarj tam!', 'Ben de tam şarjım.'],
      ['Geri sayım başladı! Üç, iki...', 'Bir. Benim sıram.'],
    ],
    taunt: ['Bzzzt!', 'Deney başarısız!'],
    defeat: ['Laboratuvar yandı...', 'Bir sonraki icadım seni yenecek!', 'Kısa devre... bende.'],
    victory: ['Deney başarılı!', 'Bzzzt! Oyun bitti!', 'Seni de icat listeme ekledim.'],
    gloat: ['Sigortan attı, Emil.', 'Patenti ben alıyorum.'],
  },
  slim: {
    intro: [
      ['Kupon doldur, oran yükseliyor.', P('Kendime oynuyorum.'), 'Kötü bir yatırım, dostum.'],
      ['Bugün koşu var, at sensin.', P('Ben jokeyim.'), 'Jokeyler de düşer.'],
    ],
    banter: [
      ['Oran bire yüze çıktı.', 'Yüzü ben alırım.'],
      ['Atın topalladı.', 'Son düzlükte açılır.'],
      ['Kuponun ilk maçta yattı.', 'Sistem kuponum var.'],
      ['Bu bahsi kimse almaz.', 'Ben aldım bile.'],
      ['Favori değilsin, dostum.', 'Sürpriz daha çok kazandırır.'],
    ],
    hurt: [
      ['Sürpriz sonuç!', 'Kuponum... kuponum!'],
      ['Oranlar ters döndü, Slim.', 'Bunu kimse oynamamıştı!'],
      ['Son düzlükte açıldım.', 'Fotofiniş! Fotofiniş istiyorum!'],
    ],
    lastHand: [
      ['Son koşu. Oran sıfıra yakın.', 'Sıfıra yakın, sıfır değil.'],
      ['Bahsini artırmak ister misin?', 'Hepsini koyuyorum.'],
    ],
    taunt: ['Kupon yattı.', 'Oran düştü.'],
    defeat: ['Kasa battı. Ben de.', 'Kuponu yırtıyorum.', 'Bu sonuca kimse oynamadı.'],
    victory: ['Favori kazandı: ben.', 'Kuponun çöpe.', 'Bahis kapandı, dostum.'],
    gloat: ['Sürpriz at kazandı.', 'Kuponu çerçeveletirim, Slim.'],
  },
  zora: {
    intro: [
      ['Avucuna baktım, çocuğum.', P('Ne gördün?'), 'Kısa bir hayat çizgisi... oyunda.'],
      ['Tarot kartları ters geldi.', P('Ben düz çeviririm.'), 'Kader düz çevrilmez.'],
    ],
    banter: [
      ['Yıldızlar senden yüz çevirdi.', 'Ben de yıldız toplarım.'],
      ['Kahve fincanında kayıp gördüm.', 'Fincanı ters kapat o zaman.'],
      ['Ay tutuldu, sen de.', 'Ay yeniden doğar.'],
      ['Kartlarında kara bulut var.', 'Şemsiyem yanımda.'],
      ['Ruhlar sana gülüyor.', 'Ruhlar da şaşıracak.'],
    ],
    hurt: [
      ['Bunu kristal küre göstermedi mi?', 'Küre... çatladı!'],
      ['Kaderi ben yazıyorum.', 'Kalem... kalem senin elinde!'],
      ['Yıldızlar bana döndü.', 'Gökyüzü... değişti!'],
    ],
    lastHand: [
      ['Son kehanet: kaybedeceksin.', 'Kehanetin tarihi geçmiş.'],
      ['Küre karardı, çocuğum.', 'Işığı ben yakarım.'],
    ],
    taunt: ['Kader acımasız.', 'Gördüm bunu.'],
    defeat: ['Kaderin seni sevmiş.', 'Kürem yanıldı...', 'Yıldızlar yeniden dizildi.'],
    victory: ['Kader yazdı, ben okudum.', 'Kürede bu vardı.', 'Ruhlar seni çağırıyor.'],
    gloat: ['Falın tuttu Zora: ben kazandım.', 'Küreni ben sakladım.'],
  },
  lou: {
    intro: [
      ['Gençler hep acele eder.', P('Yaşlılar hep anlatır.'), 'Hah! Dilin sivri, evlat.'],
      ['Bu masada otuz yıl önce kazanmıştım.', P('Otuz yıl çok uzun.'), 'Şans bekleyeni sever.'],
    ],
    banter: [
      ['Benim zamanımda bu el sayılmazdı.', 'Zaman değişti, Lou.'],
      ['Belim ağrıyor, senin el gibi.', 'İlacını getirdim.'],
      ['Eski usul daha iyiydi.', 'Yeni usul kazanır.'],
      ['Şans tavşan ayağımı kaybettim.', 'Bende yonca var.'],
      ['Gözlüğüm olmadan da görüyorum bunu.', 'Gözlüğünü tak, şaşıracaksın.'],
    ],
    hurt: [
      ['Bu el emeklilik ikramiyesi gibi.', 'Ben bile böylesini görmedim!'],
      ['Tecrübe mi, Lou?', 'Kırk yıl... boşa mı gitti?'],
      ['Şansın paslanmış, Lou.', 'Paslı ama hâlâ şanslı!'],
    ],
    lastHand: [
      ['Son el, evlat. Acele etme.', 'Acele etmiyorum, kazanıyorum.'],
      ['Ben bu son elleri çok gördüm.', 'Böylesini görmedin.'],
    ],
    taunt: ['Acemi.', 'Eskiden daha iyiydi.'],
    defeat: ['Emekliliğim geldi galiba.', 'Şapkamı sana bırakıyorum.', 'Bir de genç olsaydım...'],
    victory: ['Tecrübe kazandı, evlat.', 'Kırk bir yıl, kırk bir zafer.', 'Şansım geri döndü.'],
    gloat: ['Emekliliğin hayırlı olsun.', 'Hikâyene ben de girdim, Lou.'],
  },
  valentino: {
    intro: [
      ['Kızımın düğünü bugün.', P('Tebrikler, Don.'), 'Düğünde bir iyilik reddedilmez.'],
      ['Ellerini masada tut.', P('Ellerim kartlarda.'), 'Kartların da ailenin malı.'],
    ],
    banter: [
      ['Aile hayal kırıklığına uğradı.', 'Aileyi ben gururlandıracağım.'],
      ['Bu el atın kafası gibi.', 'Yatağımı kontrol ettim, temiz.'],
      ['Saygını kaybediyorsun.', 'Saygıyı kazanacağım.'],
      ['Benim adamlarım daha iyi oynar.', 'Onları da yenerim.'],
      ['Bir teklif daha yapmayacağım.', 'İstemiyorum zaten.'],
    ],
    hurt: [
      ['Bu el reddedilemez, Don.', 'Bu... bir teklif mi, tehdit mi?'],
      ['Yüzüğünü öpmeyeceğim.', 'Kimse bunu bana yapmaz!'],
      ['Aile bana katılmak istiyor.', 'Hain! Hepsi hain!'],
    ],
    lastHand: [
      ['Son iyilik. Sonra hesaplaşma.', 'Hesaplaşmaya hazırım.'],
      ['Arabanı çalıştırma, evlat.', 'Yürüyerek gelirim.'],
    ],
    taunt: ['Saygısızlık.', 'Aile bunu unutmaz.'],
    defeat: ['Saygıyı hak ettin.', 'Aile seni tanıyacak.', 'Yüzüğümü sana veriyorum.'],
    victory: ['Bu iş kapandı.', 'Aile memnun.', 'Kişisel değil, sadece iş.'],
    gloat: ['Aile artık benimle, Don.', 'Teklifini ben reddettim.'],
  },
  wade: {
    intro: [
      ['Kasabanın şerifi benim, yabancı.', P('Rozetini masaya koy.'), 'Önce silahını koy.'],
      ['Saloon kapıları gıcırdıyor.', P('Ben geldim çünkü.'), 'Gidişin daha hızlı olur.'],
    ],
    banter: [
      ['Atın susamış, sen de.', 'Su içip geri gelirim.'],
      ['Tabancan tutuk, yabancı.', 'Yağladım, bekle.'],
      ['Bu kasabada resimli kart yok.', 'Benim resmim yeter.'],
      ['Güneş gözüne giriyor.', 'Şapkamı indirdim.'],
      ['Kaktüs bile senden hızlı.', 'Kaktüse dikkat et, batar.'],
    ],
    hurt: [
      ['Kim çekti ilk silahı?', 'Bu... ışık hızı!'],
      ['Şapkanı tut, Wade.', 'Şapkam! Rüzgâr aldı!'],
      ['Kasaba yeni bir şerif istiyor.', 'Rozetim... rozetim!'],
    ],
    lastHand: [
      ['Son kurşun, yabancı.', 'Bir kurşun yeter.'],
      ['Öğlen geldi. Hazır mısın?', 'Doğduğumdan beri.'],
    ],
    taunt: ['Iska.', 'Yavaş, yabancı.'],
    defeat: ['Rozet senin, şerif.', 'Kasaba seni seçti.', 'Atıma binip gidiyorum.'],
    victory: ['Gün batımı senin için.', 'Kasabadan defol.', 'Silahını bırak, yabancı.'],
    gloat: ['Kasabanın yeni şerifi benim.', 'Atını ben besleyeceğim, Wade.'],
  },
  marcus: {
    intro: [
      ['Destenin ağırlığı yanlış.', P('Belki kartlarım ağır.'), 'Ağır değil, hileli.'],
      ['Kolunu sıva.', P('Sıvadım, boş.'), 'Hmm. Şimdilik.'],
    ],
    banter: [
      ['Karıştırman sakar.', 'Sakar ama dürüst.'],
      ['O kartı göremeyeceğimi mi sandın?', 'Görmek yetmez, yenmek lazım.'],
      ['Elinin hızı yarım.', 'Yarım hız, tam güç.'],
      ['Benim ellerim sigortalı.', 'Benimkiler şanslı.'],
      ['Bu bir hile bile değil, sadece kötü.', 'Hile yapmaya gerek yok.'],
    ],
    hurt: [
      ['Bunu kolumdan çıkarmadım.', 'Gördüm! Yani... görmedim!'],
      ['Ustaya bir numara, Marcus.', 'Bu numarayı bilmiyorum!'],
      ['Ellerim titremedi.', 'Benimkiler... titriyor.'],
    ],
    lastHand: [
      ['Son karışım. Dikkatli bak.', 'Gözlerim açık.'],
      ['Son kart benim kontrolümde.', 'Kontrol bende artık.'],
    ],
    taunt: ['Amatör.', 'Gördüm onu.'],
    defeat: ['Usta yenildi.', 'Ellerim emekli oldu.', 'Senden ders aldım.'],
    victory: ['Ustalık kazandı.', 'Ellerine bak, boş.', 'Gösteri bitti.'],
    gloat: ['Desteyi ben karıştırırım, Marcus.', 'Eldivenlerini sakla, usta.'],
  },
  pemberton: {
    intro: [
      ['Kartvizitin var mı?', P('Sadece kartlarım var.'), 'Ne kadar... halktan.'],
      ['Uşak, misafire yer göster.', P('Kendi yerimi bulurum.'), 'Kaba. Ama cesur.'],
    ],
    banter: [
      ['Bu el avamın elidir.', 'Avam da kazanır, lordum.'],
      ['Çayını yanlış karıştırdın.', 'Çayım şekersiz.'],
      ['Ailem bunu görse bayılırdı.', 'Ailene selam söyle.'],
      ['Bu kumaş ucuz görünüyor.', 'Ucuz ama rahat.'],
      ['Dörtler... iğrenç.', 'Dörtlerim beni sever.'],
    ],
    hurt: [
      ['Monokl yerinde mi, lordum?', 'Düştü! Yine düştü!'],
      ['Tek sayılar bana da gülüyor.', 'Bu bir aile sırrıydı!'],
      ['Şatonu satın alabilirim.', 'Şato satılık değil!'],
    ],
    lastHand: [
      ['Son el. Uşak kapıyı açık tutsun.', 'Kapıdan ben girerim.'],
      ['Asalet sabırsızdır.', 'Ben sabırlıyım.'],
    ],
    taunt: ['Ne kaba.', 'Avam işi.'],
    defeat: ['Asalet yenildi.', 'Uşak, kalemimi getir. Teslim.', 'Şato... senin.'],
    victory: ['Uşak, çıkışı göster.', 'Asalet kazandı.', 'Beklendiği gibi.'],
    gloat: ['Lordum, çayınız soğudu.', 'Monoklünü ben takarım.'],
  },
  henrik: {
    intro: [
      ['Telsiz cızırdıyor. Hedef: sen.', P('Ben de seni hedefledim.'), 'Karizma hedef almaz, vurur.'],
      ['Bu bıyık, Interpol listesinde.', P('Ben de en çok arananlardanım.'), 'Kartlarla mı? Hah.'],
    ],
    banter: [
      ['Bu el dosyaya bile girmez.', 'Dosyamı sen kalınlaştır.'],
      ['Kamuflajın berbat.', 'Görünmez olmak istemiyorum.'],
      ['Kodun çözüldü.', 'Yeni şifre geliyor.'],
      ['Bıyığım bile senden çevik.', 'Bıyığını jilet bekliyor.'],
      ['Merkez, hedef zayıf.', 'Merkeze selam söyle.'],
    ],
    hurt: [
      ['Kimlik kartın düştü, ajan.', 'Gizli kimliğim! Hayır!'],
      ['Bıyık tarağını unuttun.', 'Bıyığım... dağıldı!'],
      ['Görev iptal, Kaval.', 'Bunu merkez onaylamadı!'],
    ],
    lastHand: [
      ['Son operasyon. Saat sıfır.', 'Saat benim için işliyor.'],
      ['Kaçış rotan yok.', 'Rotayı ben çizerim.'],
    ],
    taunt: ['Amatör ajan.', 'Gizli bile değil.'],
    defeat: ['Kimliğim açığa çıktı.', 'Bıyığım emekliye ayrılıyor.', 'Merkez... beni geri çağırıyor.'],
    victory: ['Görev tamam. Karizma yerinde.', 'Hedef etkisiz hale getirildi.', 'Kaval, Henrik Kaval. Yine.'],
    gloat: ['Görevi ben devraldım.', 'Bıyığını müzeye koyarım.'],
  },
  toni: {
    intro: [
      ['Şehirde bir kural var: Toni kazanır.', P('Kuralları ben değiştiririm.'), 'Bu şehirde kimse değiştiremez.'],
      ['Şu yaraya bakma.', P('Bakmıyorum.'), 'Bakıyorsun! Herkes bakıyor!'],
    ],
    banter: [
      ['Bu şehirde zayıfa yer yok.', 'Ben zayıf değilim, sabırlıyım.'],
      ['Haraç günü geldi.', 'Haraç benden çıkmaz.'],
      ['Adamlarım seni izliyor.', 'Onlara el sallayayım.'],
      ['Bu el benim çakmağım kadar.', 'Çakmağın sönmek üzere.'],
      ['Şehir benim, sokaklar benim.', 'Bu masa benim.'],
    ],
    hurt: [
      ['Şehrin yeni patronu?', 'Bu şehirde iki patron olmaz!'],
      ['Haracını geri verdim.', 'Bu... hakaret!'],
      ['Yaran sızlıyor mu, Toni?', 'Yarama dokunma dedim!'],
    ],
    lastHand: [
      ['Son haraç. Ya öde ya git.', 'İkisini de yapmam.'],
      ['Şehrin ışıkları sönüyor.', 'Benim için yanacaklar.'],
    ],
    taunt: ['Çok küçüksün.', 'Haraç az.'],
    defeat: ['Şehir... elimden kaydı.', 'Bu yaralar boşunaymış.', 'Toni yenildi. İnanmıyorum.'],
    victory: ['Şehir benim, hep benimdi.', 'Haraç tam ödendi.', 'Dünya benim, sen yoksun.'],
    gloat: ['Şehir benim, Toni.', 'Haraç kutusu bende.'],
  },
  pornolef: {
    intro: [
      ['Saçlarımı rüzgâr için taradım!', P('Rüzgâr yok ki.'), 'Benim için hep vardır!'],
      ['Kılıcım gümüş, kalbim gümüş!', P('Kartların da gümüş mü?'), 'Hepsi parlak!'],
    ],
    banter: [
      ['Kılıcımın yansımasına bak!', 'Kendi yansıman daha güzel.'],
      ['Saçıma bir tel bile değmedi.', 'Makas yolda.'],
      ['Şövalye onuru seni ezer.', 'Onurun yerinde mi?'],
      ['Bir kesik, bir kayıp!', 'Yara bandım hazır.'],
      ['Çok yavaşsın, sıradan!', 'Hız kılıçta değil, kartta.'],
    ],
    hurt: [
      ['Saçının ucu kırık mı?', 'HAYIR! Bakım yaptırmıştım!'],
      ['Kılıcın körelmiş.', 'Gümüş körelmez! Değil mi?!'],
      ['Şövalye diz çöker mi?', 'Bir şövalye... asla... ah dizim.'],
    ],
    lastHand: [
      ['Kılıç havada, son el!', 'Kalkanım hazır.'],
      ['Saçım bile zafer kokuyor!', 'Koku değişmek üzere.'],
    ],
    taunt: ['Yavaş!', 'Saçım bozulmadı.'],
    defeat: ['Saçım... dağıldı...', 'Kılıcım yere düştü.', 'Gümüş şövalye bugün bronz.'],
    victory: ['Gümüş parladı!', 'Saçım kusursuz, zafer de.', 'Kılıç kınına, sen yere.'],
    gloat: ['Kılıcını cilaladım.', 'Saç bakımın benden, şövalye.'],
  },
  avdol: {
    intro: [
      [PORNOLEF('MUHAMMAD AVDOL!!'), 'YES I AM!', 'Alevler senin geleceğini çoktan yaktı.'],
      [PORNOLEF('MUHAMMAD AVDOL!!'), 'YES I AM!', P('Her seferinde mi böyle?'), 'Her seferinde. Kehanettir bu.'],
    ],
    banter: [
      ['Alevler bu eli önceden gösterdi.', 'Alevlerin isli.'],
      ['Kehanet: bir zayıf el daha.', 'Kehanetin tekrar ediyor.'],
      ['Kırmızı ateş seni sardı.', 'Yangın tüpüm var.'],
      ['Geleceğini okudum, kısa.', 'Uzun versiyonu da var.'],
      ['Ateşin içinde ne görüyorum? Kayıp.', 'Göz doktoruna git.'],
    ],
    hurt: [
      ['Alevler ne diyor, Avdol?', 'Alevler... sustu!'],
      ['Kehanetini tersine çevirdim.', 'Bu... mümkün değil!'],
      ['Söndürdüm bile.', 'Ateşim... YES I... hayır!'],
    ],
    lastHand: [
      ['Son el, kehanet tamamlanıyor.', 'Son sayfayı ben yazarım.'],
      ['Alevler son kez yükseliyor.', 'Yağmur geliyor.'],
    ],
    taunt: ['Kehanet doğru.', 'Ateş biliyordu.'],
    defeat: ['Kehanetim söndü.', 'Alevler beni terk etti.', 'YES I AM... yenildim.'],
    victory: ['Kehanet tamam. Yandın.', 'Ateş her şeyi gördü.', 'YES I AM! Kazandım!'],
    gloat: ['Ateşini söndürdüm.', 'Kehanetin yanlış çıktı, Avdol.'],
  },
  cowboy: {
    intro: [
      ['Borç toplamaya geldim.', P('Ben kimseye borçlu değilim.'), 'Herkes öyle der. Sonra öder.'],
      ['Atımı dışarı bağladım. Acelem var.', P('Kalabilirsin, bir el daha oyna.'), 'Bir el. Ondan sonra gidiyorum.'],
    ],
    banter: [
      ['Pekâlâ... bu kadar mı?', 'Daha yeni ısınıyorum.'],
      ['Bu eli günlüğüme çizeceğim. Kötü.', 'Güzel çiz, hatıra kalsın.'],
      ['İyi adam değilim ama bu el daha kötü.', 'O zaman ikimiz de kötüyüz.'],
      ['Batakta bile daha iyi kart bulunur.', 'Batağı sana bırakıyorum.'],
      ['Kasabanın şerifi bile güler buna.', 'Şerif benim tarafımda.'],
    ],
    hurt: [
      ['Ölü gözün kör mü oldu?', 'Bu... iyiydi. Kabul.'],
      ['Şapkan düştü, kovboy.', 'Şapkama dokunma!'],
      ['Bu el ödül posterine girer.', 'Kahretsin, aranan benim değil mi?'],
    ],
    lastHand: [
      ['Son el. Atımı eğerliyorum.', 'Eğeri bana bırak.'],
      ['Bir kurşun kaldı, dostum.', 'Bir el yeter.'],
    ],
    taunt: ['Pekâlâ... yazık.', 'Atım bile güldü.'],
    defeat: ['Kaderimden kaçamadım herhalde.', 'Atımı al. Bana bir şey kalmadı.', 'Şapkayı sana bırakıyorum, hak ettin.'],
    victory: ['Borç tahsil edildi.', 'Atıma bin, yola çıkıyorum.', 'Kişisel değildi, dostum.'],
    gloat: ['Ölü gözün bugün kapalıydı.', 'Borcu ben tahsil ettim, kovboy.'],
  },
  the_house: {
    intro: [
      ['Kumarhanemin her köşesinde gözüm var.', P('Bu köşede de mi?'), 'Özellikle orada.'],
      ['Şampanya patlattım. Senin için değil.', P('Benim için patlatacaksın.'), 'Cüretkâr. Hoşuma gitti.'],
    ],
    banter: [
      ['Kasa bunu bile saymaz.', 'Saymaya başlayacak.'],
      ['Kumarhanem senin gibi binlerce gördü.', 'Benim gibisini görmedi.'],
      ['Rulet çarkı benim için döner.', 'Çark yön değiştiriyor.'],
      ['Güvenlik seni izliyor.', 'Kameraya gülümsüyorum.'],
      ['Bütün masalar benim.', 'Bu masa artık değil.'],
    ],
    hurt: [
      ['Kasada çatlak var, Victor.', 'Bu... kasaya dokunulmaz!'],
      ['Kumarhanen sallanıyor.', 'Avizeler! Avizeler düşüyor!'],
      ['Tapuyu getir.', 'Tapu benim! Benim!'],
    ],
    lastHand: [
      ['Son el. Kasa açılmaz.', 'Şifresini biliyorum.'],
      ['Son kez şans sana gülüyor mu?', 'Şans bana kahkaha atıyor.'],
    ],
    taunt: ['Kasa kazanır.', 'Sıradan.'],
    defeat: ['Kumarhane senin. Anahtarlar masada.', 'Kasa... ilk kez kaybetti.', 'Işıkları sen yak artık.'],
    victory: ['Kasa yine kazandı.', 'Kumarhaneme sonsuza dek hoş geldin.', 'Bir sonraki misafir!'],
    gloat: ['Kasa benim, Victor.', 'Kumarhanenin ışıkları benim için.'],
  },
};
