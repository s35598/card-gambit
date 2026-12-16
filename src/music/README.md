# Müzik yuvaları

Bu klasöre yuva adıyla bir ses dosyası koy (`.mp3`, `.ogg`, `.m4a` ya da `.wav`), oyun o sahnede onu döngüde çalar. Kod değişikliği gerekmez. Dosyası olmayan yuva, oyunun kendi ürettiği müziği çalar.

Örnek: `src/music/menu.mp3`, `src/music/boss_doktor.mp3`

İpuçları
- Parça bitmeden 2,5 saniye önce yeniden başlar, böylece sondaki fade-out yeni turun başıyla üst üste biner. Baştaki ve sondaki sessizliği kırp.
- Bir listede (menü ya da oyun içi) en az bir yuvada dosya varsa, o liste sadece dosyası olan yuvalar arasında döner.
- Ses seviyesini -14 LUFS civarına eşitle, örneğin: `ffmpeg -i in.mp3 -af loudnorm=I=-14:TP=-1.5 -b:a 128k out.mp3`
- 1-2 dakika yeterli. 128-192 kbps MP3 iyi bir boyut/kalite dengesi.
- Mağazada oyun içi parça kısık ve boğuk (low-pass) çalar, ayrı dosya gerekmez.

## Menü (sırayla döner: dosya parçası bir kez, prosedürel parça 2 tur çalınca sonrakine geçer)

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
| `boss_depo` | Depo Canavarı |
| `boss_mega_depo` | Mega Depo Canavarı |
| `boss_doktor` | Doktor |
| `boss_ev_genci` | Ev Genci |
| `boss_bingol` | Bingöl |
| `boss_jojo` | JoJo |
| `boss_kopek` | Beyefendi Köpek |
| `boss_mei` | Mei Lin, Krupiye |
| `boss_audrey` | Audrey Vance, Denetçi |
| `boss_gattozu` | gattozu0, Yankesici |
| `boss_finn` | Finn O'Hara, Fedai |
| `boss_lola` | Lola Reyes, Barmen |
| `boss_sal` | Büyük Sal, Tefeci |
| `boss_nia` | Nia Brooks, Kart Sayan |
| `boss_kenji` | Kenji Mori, İstatistikçi |
| `boss_emil` | Emil Sprocket, Mucit |
| `boss_slim` | Slim Malone, Bahisçi |
| `boss_zora` | Madame Zora, Falcı |
| `boss_lou` | Lucky Lou, Emektar Kumarbaz |
| `boss_valentino` | Don Valentino, Mafya Babası |
| `boss_wade` | Wade Callahan, Kovboy |
| `boss_marcus` | Marcus Bell, Kart Ustası |
| `boss_pemberton` | Lord Pemberton, Aristokrat |
| `boss_henrik` | Henrik Kaval (özel) |
| `boss_toni` | Toni Yarabant (özel) |
| `boss_pornolef` | Pornolef (özel) |
| `boss_avdol` | Muhammad Avdol (özel) |
| `boss_cowboy` | Cowboy, Kanun Kaçağı (özel) |
| `boss_house` | Victor Graves, final bossu (Ante 8) |

## Örnek istem (Gemini ya da başka bir müzik aracı)

> Instrumental indie game soundtrack loop for a neon poker roguelike. Warm, catchy, memorable lead melody that repeats, groovy bass, light drums. 105 BPM, C minor, seamless loop, no vocals, no fade in or out, about 90 seconds.

Boss parçaları için karakteri ve enerjiyi ekle, örneğin: "tense, dramatic, faster, the final boss of a casino".
