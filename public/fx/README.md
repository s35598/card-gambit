# Card Gambit effects

One-shot visual effects and their matching sounds. All files are optional: if
one is missing, the game skips that effect.

| File | Used for |
| --- | --- |
| `joker-trigger.webm` | Overlay on a Wild Card each time its effect triggers |
| `joker-trigger.ogg` | Sound for the same moment |
| `big-win.webm` | Overlay over the table when a hand scores at least half the blind, or beats it |
| `big-win.ogg` | Sound for the same moment, replacing the synth "win" jingle |
| `boss-intro.webm` / `.ogg` | Generic boss flash (legacy); portrait bosses use their own intro in the Boss Intro screen |
| `depo-{intro,laugh,defeat}.*` | Depo Canavarı cinematic pack |
| `tenma-{intro,laugh,defeat}.*` | Doktor cinematic pack |
| `evgenci-{intro,laugh,defeat}.*` | Ev Genci cinematic pack |
| `bingol-{intro,laugh,defeat}.*` | Bingöl cinematic pack |
| `megadepo-{intro,laugh,defeat}.*` | Mega Depo Canavarı cinematic pack |
| `jojo-{intro,laugh,defeat}.*` | JoJo cinematic pack (defeat = crying scream) |
| `kopek-{intro,laugh,defeat}.*` | Beyefendi Köpek cinematic pack |
| `card-burn.webm` / `.ogg` | Over a card that is destroyed or sold (Crystal shatter, Shredder, selling a Wild Card or Playbook, the Ashen Phoenix). The clip is stretched so its card (x 103–255, y 63–297 of the 360 px frame) covers the real card exactly |
| `game-over.webm` / `.ogg` | Behind the run summary when a run is lost, holding its last frame (the scattered chips) until the summary closes |
| `level-up.webm` / `.ogg` | Over a Playbook when it levels up a hand type |
| `shop-buy.webm` / `.ogg` | Over a shop item on any purchase. The coins linger on the last frame, so the overlay fades out over the final ~0.5 s |
| `*.mp4`, `*.m4a` | Fallbacks (H.264 / AAC) for browsers without VP9 WebM or Ogg Opus |

## Portrait-boss packs

Each portrait boss is data-driven via `BossDef` (`assetKey`, `introClip`,
`laughClip`, `defeatClip`). Drop matching files and add a boss entry — no
hard-coded id checks required for FX or faces. A future JoJo boss only needs
`assetKey: 'jojo'` plus `jojo-{intro,laugh,defeat}.*` and
`public/art/faces/jojo-{menacing,laughing,angry,defeated}.*`.

| Moment | Behaviour |
| --- | --- |
| Intro | Full-screen Boss Intro plays the video muted (stinger is procedural music); stems stay registered for SFX preload |
| Laugh | Viewport overlay when the player plays a weak hand / is losing (≤ once every 2 hands; click to skip); ducks music |
| Defeat | When that boss blind is beaten; ducks music |

## Format

- **Video:** square, drawn on **solid black**, about 3–5 s. Legacy clips often
  have no audio track; portrait-boss clips include scored audio that is also
  provided as separate `.ogg` / `.m4a` and played through the **SFX** bus
  (mute / volume). The game screen-blends the clips (`mix-blend-mode: screen`),
  so black becomes transparent. They never block play (laugh is
  click-to-skip). When the player prefers reduced motion, the clips are
  skipped but the sounds still play.
- **Sound:** short Ogg Opus (or AAC fallback). Playback starts only after the
  player's first click or key press, goes through the in-game SFX volume and
  mute setting, and a retrigger fades out the running copy instead of stacking.
  Portrait-boss clips also duck the procedural music while they play.

To replace an effect, keep the filename and regenerate the fallbacks:

```bash
ffmpeg -i joker-trigger.webm -c:v libx264 -crf 27 -pix_fmt yuv420p -movflags +faststart -an joker-trigger.mp4
ffmpeg -i joker-trigger.ogg -c:a aac -b:a 96k joker-trigger.m4a
```
