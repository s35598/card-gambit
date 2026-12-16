# Ses efekti yuvaları

Bu klasöre yuva adıyla bir ses dosyası koy (`.mp3`, `.ogg`, `.m4a` ya da `.wav`), oyun o olayda kendi chiptune sesi yerine bu dosyayı çalar. Kod değişikliği gerekmez. Dosyası olmayan yuva, oyunun kendi ürettiği yumuşak chiptune sesini çalar.

Örnek: `src/sfx/money.mp3`, `src/sfx/boss_slam.mp3`

İpuçları
- Kısa tut: çoğu ses 0,05 ile 0,4 saniye. Fanfarlar (`big_win`, `win`, `lose`, `game_over`) en fazla 1-2 saniye.
- Başta sessizlik bırakma, ses tıklamayla aynı anda başlamalı. Sonda kısa bir sönme yeterli.
- Seviyeyi kısık tut (yaklaşık -12 dB tepe). Oyun SFX ses ayarından ve bir limiter'dan geçirir, müziğin altında kalmalı.
- `chips`, `mult`, `talk` ve boss tepki (`boss_laugh`, `boss_angry`, `boss_shock`, `boss_defeat`) dosyaları oyunda farklı perdelerde çalınır (sayım sırasında yükselir, her boss ayrı sesle konuşur). Bu yüzden tek, nötr bir nota yeterli.
- `deal` bir elde art arda 8 kez çalar, çok kısa olsun.

| Yuva | Ne zaman çalar |
| --- | --- |
| `hover` | Menüde bir butonun üstüne gelince |
| `click` | Herhangi bir buton tıklaması (sesi olmayan tüm butonlar) |
| `select` | Elden kart seçme |
| `deselect` | Kart seçimini kaldırma |
| `deal` | Ele kart dağıtılması (her kart) |
| `shuffle` | Round başında deste karılması |
| `play` | Eli masaya oynama |
| `discard` | Kart atma |
| `chips` | Sayımda her fiş artışı (giderek tizleşir) |
| `mult` | Sayımda +Çarpan |
| `xmult` | Sayımda ×Çarpan |
| `total` | Toplam puanın oturması |
| `joker` | Bir jokerin tetiklenmesi |
| `money` | Para kazanma (sayımda $, nakit çekme) |
| `buy` | Mağazadan alım |
| `sell` | Joker ya da Taktik Kitabı satma |
| `reroll` | Mağazayı yenileme |
| `pack_open` | Booster paketinin yırtılıp açılması |
| `pack_pick` | Paketten kart seçme |
| `tarot` | Tarot kartı kullanma |
| `playbook` | Taktik Kitabı ile el seviyesi atlama |
| `burn` | Kartın yanıp yok olması (satış, Öğütücü, Anka) |
| `shatter` | Cam kartın kırılması |
| `skip` | Blind atlayıp etiket alma |
| `big_win` | Çok büyük el ya da blind'ı tek elde geçme |
| `win` | Blind kazanma, oyunu kazanma |
| `lose` | Blind kaybetme |
| `game_over` | Oyun bitti ekranı |
| `error` | İzin verilmeyen hamle |
| `achievement` | Başarım açılması |
| `boss_slam` | Boss giriş ekranında ismin çarpması |
| `boss_letter` | Boss isminin her harfi |
| `talk` | Boss diyaloğunda harf sesi |
| `boss_laugh` | Boss güler (her boss kendi tonu ve tınısıyla) |
| `boss_angry` | Boss sinirlenir, homurdanır |
| `boss_shock` | Boss şaşırır, irkilir |
| `boss_defeat` | Boss yenilince inler |
| `dice_roll` | Arka odada zar atılması |
| `slot_spin` | Slot makinesi kolunun çekilmesi, makaraların dönmesi |
| `reel_stop` | Her makaranın durması (üç kez) |
| `side_win` | Yan oyunda kazanma |
| `side_lose` | Yan oyunda kaybetme |
| `jackpot` | Büyük ikramiye (üç 7 ya da tam 7 bahsi) |
| `event_sting` | Kumarhane olayı açılır |
| `punch` | Kavgada yumruk isabet eder |
| `block` | Kavgada yumruk gardı vurur |
| `engine` | Yarış arabası motoru (yarış boyunca tekrar eder) |

Boss sinematik klipleri (gülme, yenilme) kendi kayıtlı seslerini `public/fx/` altından çalmaya devam eder.
