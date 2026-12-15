# Card Gambit art

Everything in this folder is optional. Each image has a hand-drawn SVG/CSS
placeholder in the code, so the game is fully playable with an empty folder.
To add or replace art, drop a PNG in with the exact filename below. It shows
up on the next `npm run dev` or `npm run build`.

## How the pipeline works

`npm run art` (run automatically by `dev` and `build`) executes
[`scripts/optimize-art.mjs`](../../scripts/optimize-art.mjs), which:

1. **Logo:** if `logo.png` has no alpha channel, knocks out the black
   background (black becomes transparent, colours stay identical when composited
   over black) and trims the empty margin.
2. **PNG fallback:** recompresses any PNG over 450 KB with palette
   quantisation, keeping the result only if it is smaller.
3. **WebP:** writes a sibling `.webp` next to every PNG whose content changed
   (detected by hash, not file date). It uses lossless WebP whenever that is
   at most 15% larger than lossy, which keeps pixel art crisp, and lossy
   otherwise. The game loads the WebP first and falls back to the PNG.
4. **Index:** writes `index.json` with, for each image, the formats that
   exist, a content hash and the pixel size. The game never requests a file
   that isn't listed; a slot that isn't listed uses its placeholder. URLs carry
   the hash (`?v=…`), so a replaced image is never served from a stale cache.

The script is idempotent. Commit the PNG, the generated `.webp` and the
`index.json` together.

### Replacing the art set

Everything is keyed by filename. To swap in a different style, such as a
pixel-art set, overwrite the PNGs under the same names and run `npm run art`
(or just `npm run dev`). Sizes can differ: images are laid out at a fixed 2:3
card shape, and anything narrower than 500 px is treated as low-resolution
pixel art and scaled up with nearest-neighbour (`image-rendering: pixelated`)
instead of being smoothed. Browsers only use nearest-neighbour when scaling
*up*, so large upscaled pixel-art sources (e.g. a 60x90 grid saved at
600x900) would be smoothed when shown smaller than the file. Save such art at
its native pixel size (or downscale it with nearest-neighbour first).

## Current art set

All 60 Wild Card slots (`wildcards/wild-01.png` to `wildcards/wild-60.png`),
plus `card-back.png`, `logo.png` and `background.png`, are illustrated with
the **indie pixel set**: a simple flat 6-colour pixel style. The cards and
card back were drawn on a 60x90 grid and are stored at that native size
(60x90), and the logo at its native 3x grid, so every one of them is narrower
than 500 px and renders crisp. `manifest.json` describes the indie set.
Expansion slots 33–60 can be regenerated with
`node scripts/gen-expansion-wild-art.mjs`.

## Expected files

| File | Size | Used for |
| --- | --- | --- |
| `logo.png` | ~1386×462 (3:1); a black background is fine | Menu title and top bar |
| `card-back.png` | 600×900 (2:3) | Deck pile and face-down cards |
| `background.png` | 1280×720 (16:9), low contrast | Table felt behind the whole app |
| `wildcards/wild-01.png` … `wildcards/wild-60.png` | 60×90 (2:3 native pixel) | Wild Card portraits |
| `manifest.json` | — | Art brief: names, subjects and effect themes (documentation only) |

Wild Card portraits are framed at 2:3 with the name on a ribbon across the
bottom, so keep the subject in the upper three quarters.

## Wild Card slots

All 60 cards are illustrated with the indie pixel set. The first 12 effects
were designed around each illustration's theme; slots 13–32 follow
`manifest.json`, and 33–60 are the expansion set. If a slot's PNG is removed,
that card falls back to its stylised suit/glyph placeholder (for example,
removing `wildcards/wild-13.png` brings back the Copper Charm placeholder).
To add a brand-new Wild Card with art, give it the next free slot and drop in
the matching PNG (or extend `scripts/gen-expansion-wild-art.mjs`).

| File | Wild Card | Art | Effect |
| --- | --- | --- | --- |
| `wildcards/wild-01.png` | Velvet Oracle | illustrated | Foresees a new suit every round. Scored cards of the foreseen suit give +5 Mult. |
| `wildcards/wild-02.png` | Brass Tempo | illustrated | ×2 Mult if 3 or more scoring cards are arranged in ascending rank order, left to right. |
| `wildcards/wild-03.png` | Clover Rook | illustrated | Shop rerolls cost $2 less. Each scored card has a 1 in 4 chance to give $1. |
| `wildcards/wild-04.png` | Neon Pip Colossus | illustrated | Rolls two dice every hand: +Mult equal to the total. Doubles give ×2 Mult instead. |
| `wildcards/wild-05.png` | Deepwater Hustler | illustrated | Gains +4 Chips for every card you discard. |
| `wildcards/wild-06.png` | Crescent Trickster | illustrated | Each hand, one random scored card triggers twice. |
| `wildcards/wild-07.png` | Gilded Hoarder | illustrated | Raises the interest cap by $5, so you earn interest on up to $50. |
| `wildcards/wild-08.png` | Knight's Table | illustrated | +100 Chips and +8 Mult if the hand contains a Straight. |
| `wildcards/wild-09.png` | Spectral Dealer | illustrated | Once per round, if a hand scores under 25% of the blind, you get that hand back. |
| `wildcards/wild-10.png` | Lodestone Lure | illustrated | Each scored card that shares a rank or a suit with another scored card gives +3 Mult. |
| `wildcards/wild-11.png` | Sandglass Sorceress | illustrated | +1 hand and +1 discard every round. |
| `wildcards/wild-12.png` | Ashen Phoenix | illustrated | Gains ×0.5 Mult for every Boss Blind you defeat. If you would lose a round, it burns to ash and saves the run. |
| `wildcards/wild-13.png` | Copper Charm | illustrated (indie pixel) | +4 Mult. |
| `wildcards/wild-14.png` | Heartbreaker | illustrated (indie pixel) | Scored ♥ cards give +3 Mult. |
| `wildcards/wild-15.png` | Prospector | illustrated (indie pixel) | Scored ♦ cards give $1. |
| `wildcards/wild-16.png` | Gravedigger | illustrated (indie pixel) | Scored ♠ cards give +40 Chips. |
| `wildcards/wild-17.png` | Clubhouse | illustrated (indie pixel) | Scored ♣ cards give +15 Chips and +2 Mult. |
| `wildcards/wild-18.png` | Double Vision | illustrated (indie pixel) | +8 Mult if the hand contains a Pair. |
| `wildcards/wild-19.png` | Hat Trick | illustrated (indie pixel) | ×2 Mult if the hand contains Three of a Kind. |
| `wildcards/wild-20.png` | Riptide | illustrated (indie pixel) | ×2 Mult if the hand contains a Flush. |
| `wildcards/wild-21.png` | Courtiers | illustrated (indie pixel) | Scored face cards give +30 Chips. |
| `wildcards/wild-22.png` | Small Fry | illustrated (indie pixel) | Scored 2s, 3s, 4s and 5s give +4 Mult. |
| `wildcards/wild-23.png` | Snowball | illustrated (indie pixel) | Gains +1 Mult every time you play a hand. |
| `wildcards/wild-24.png` | Minimalist | illustrated (indie pixel) | ×3 Mult if you play 3 or fewer cards. |
| `wildcards/wild-25.png` | Glass Cannon | illustrated (indie pixel) | ×3 Mult. You get 1 fewer hand every round. |
| `wildcards/wild-26.png` | Deep Pockets | illustrated (indie pixel) | +1 hand size. |
| `wildcards/wild-27.png` | Last Call | illustrated (indie pixel) | ×2.5 Mult on the final hand of the round. |
| `wildcards/wild-28.png` | High Roller | illustrated (indie pixel) | +1 Mult for every $5 you hold. |
| `wildcards/wild-29.png` | Tip Jar | illustrated (indie pixel) | Earn $2 for every unused discard when you win a round. |
| `wildcards/wild-30.png` | Curator | illustrated (indie pixel) | Enhanced cards give +5 Mult when scored. |
| `wildcards/wild-31.png` | Corner Cutter | illustrated (indie pixel) | Flushes and Straights can be made with 4 cards. |
| `wildcards/wild-32.png` | Throne Room | illustrated (indie pixel) | Each King held in hand gives ×1.5 Mult. |
| `wildcards/wild-33.png` … `wild-60.png` | Expansion set | indie pixel (generated) | See `src/core/wildcards.ts` |

The slot of each card is the `art` field of its definition in
[`src/core/wildcards.ts`](../../src/core/wildcards.ts).

## Licence

All art in this folder is original work made for Card Gambit.
