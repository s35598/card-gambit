# Kumarhane olayı görselleri

Bu klasöre aşağıdaki adlarla bir görsel koy (`.png`, `.jpg` ya da `.webp`). Oyun, o olayda kendi piksel çizimi yerine bu görseli gösterir. Kod değişikliği gerekmez. Dosyası olmayan yer, oyunun kendi piksel çizimini kullanır.

## Olay sahneleri (16:9 yatay, ör. 1280x720)

| Dosya | Olay |
| --- | --- |
| `stranger_bet` | Yabancının bahsi: kadife takımlı adam, elinde altın para |
| `police_raid` | Polis baskını: kapıda polisler, fenerler, kaçışan oyuncular |
| `lucky_table` | Şanslı masa: köşede parlayan bir masa, gülümseyen krupiye |
| `bar_fight` | Bar kavgası: iri adam yumruklarını sıkıyor, kalabalık |
| `street_race` | Sokak yarışı: arka sokakta 4 araba, bayrak |
| `drunk_tycoon` | Sarhoş zengin: cüzdanı açık, gülen yaşlı adam |
| `card_sharp` | Kart hilecisi: tek elle kart karan bıyıklı adam |
| `bartender` | Barmenin ikramı: bara kadeh kaydıran barmen |
| `cup_game` | Kobayashi'nin bardakları: arka sokakta üç kırmızı bardak |
| `russian_roulette` | Süleyman Çakır'ın masası: tabanca ve altın Joker |
| `coin_duel` | Anton Chigar: havada altın para |
| `sakir` | Şakir'in teklifi (sonuçta `sakir_win` ve `sakir_lose` gösterilir) |
| `job_application` | LinkedOut iş ilanı (görsel yoksa oyunun kendi sahte uygulama ekranı çıkar) |

Herhangi bir olay için `<olay>_win` ve `<olay>_lose` koyarsan, sonuç ekranında iyi ya da kötü sonuca göre o görsel gösterilir.

## Kavga rakibi (kare, ör. 640x640, arka plan şeffaf olursa daha iyi)

| Dosya | Hal |
| --- | --- |
| `fighter_neutral` | Gard almış, bekliyor |
| `fighter_punch` | Yumruk atıyor |
| `fighter_down` | Yere düşmüş |

## Yarış arabaları (yandan görünüş, sağa bakan, şeffaf arka plan, ör. 512x256)

`car_red`, `car_blue`, `car_green`, `car_yellow`
