# Müzik yuvaları

Bu klasöre yuva adıyla bir ses dosyası koy (`.mp3`, `.ogg`, `.m4a` ya da `.wav`), oyun o sahnede onu döngüde çalar. Kod değişikliği gerekmez. Dosyası olmayan yuva, oyunun kendi ürettiği müziği çalar.

Örnek: `src/music/menu.mp3`, `src/music/boss_doktor.mp3`

İpuçları
- Döngü başa sardığında kopukluk olmaması için parçanın sonu ile başı aynı tempoda ve tonda olsun. Sonda sessizlik ya da fade-out bırakma.
- 1-2 dakika yeterli. 128-192 kbps MP3 iyi bir boyut/kalite dengesi.
- Mağazada oyun içi parça kısık ve boğuk (low-pass) çalar, ayrı dosya gerekmez.
- Ses seviyesini parçalar arasında yakın tut. Oyun yine de bir limiter'dan geçirir.

## Menü (sırayla döner, her biri 2 tur çalınca sonrakine geçer)

| Yuva | Not |
| --- | --- |
| `menu` | Ana menü 1 |
| `menu_sunday` | Ana menü 2 |
| `menu_after_hours` | Ana menü 3 |

## Oyun içi (her ante ayrı parça, Endless'ta başa döner)

| Yuva | Ante |
| --- | --- |
| `play` | 1, 5 |
| `play_lucky` | 2, 6 |
| `play_high_roller` | 3, 7 |
| `play_night_shift` | 4, 8 |

## Oyun sonu

| Yuva | Not |
| --- | --- |
| `gameover` | Kaybedince |
| `victory` | Ante 8 kazanılınca |

## Bosslar (her boss ayrı)

| Yuva | Boss |
| --- | --- |
| `boss` | Yedek (teması olmayan yeni bir boss için) |
| `boss_miser` | The Miser |
| `boss_blackout` | The Blackout |
| `boss_taxman` | The Taxman |
| `boss_squeeze` | The Squeeze |
| `boss_monolith` | The Monolith |
| `boss_static` | The Static |
| `boss_hourglass` | The Hourglass |
| `boss_contrarian` | The Contrarian |
| `boss_lowball` | The Lowball |
| `boss_shade` | The Shade |
| `boss_depo` | Depo Canavarı |
| `boss_doktor` | Doktor |
| `boss_ev_genci` | Ev Genci |
| `boss_bingol` | Bingöl |
| `boss_mega_depo` | Mega Depo Canavarı |
| `boss_jojo` | JoJo |
| `boss_kopek` | Beyefendi Köpek |
| `boss_emlakci` | Emlakçı |
| `boss_hoca` | Matematik Hocası |
| `boss_bekci` | Gece Bekçisi |
| `boss_okey_dayi` | Okey Dayı |
| `boss_kaynana` | Kaynana |
| `boss_house` | The House |

## Örnek istem (Gemini ya da başka bir müzik aracı)

> Instrumental indie game soundtrack loop for a neon poker roguelike. Warm, catchy, memorable lead melody that repeats, groovy bass, light drums. 105 BPM, C minor, seamless loop, no vocals, no fade in or out, about 90 seconds.

Boss parçaları için karakteri ve enerjiyi ekle, örneğin: "tense, dramatic, faster, the final boss of a casino".
