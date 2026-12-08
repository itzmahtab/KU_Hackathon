# Decodify: team plan (Decode December 2026)

Team: **mahi**, **emon**, **tareq**. Each person works on their own branch and merges into `main` at the checkpoints below.
`npm run check` must pass before every merge.


> **Status (build complete):** everything in this plan is built and merged into every branch: the ball hero, six abilities, rings and the Cipher Gate, all seven levels, gems, power-ups, the 3-phase boss, the handheld/LCD look, sound, the HUD, ORACLE with offline fallbacks, and bug fixes B1–B14. `npm run check` passes. See README.md for the full feature list. What is left for the team: playtest by hand, tune, record the video, and submit.
---

## 1. The idea: what makes our Decodify different

**Concept: "Decodify: Corrupted Signal".** A virus called **The Corruptor** has scrambled the network. You play **Bit**, a glowing ball of data. Bit **rolls and bounces** instead of running.

- **Decoding.** Every level hides a **code word**. Bit flies through **Data Rings**, and each ring reveals one letter in the HUD (`D _ C _ D E`). When the word is complete, the **Cipher Gate** (exit) unlocks.
- **Growing stronger.** Each level you clear gives Bit a **permanent new ability**. By the boss fight, Bit uses all of them.
- **Secrets.** Every level hides one **Root Gem** and a few **Power Capsules**, to reward exploring.
- **The boss.** The last level is a 3-phase fight against **The Corruptor**.
- **Retro handheld look.** A 4-colour LCD-style palette per world, chunky pixels, bleep sounds generated in code, and a handheld-console frame around the game.
- **AI.** **ORACLE**, an old terminal NPC, comments on how you're doing and gives hints. It works offline too.

It's our own take on classic bouncing-ball games: the mechanics are common to the genre, but the hero, look, story and levels are ours. The name stays **Decodify** everywhere (rule R1). "Corrupted Signal" is only a subtitle.

---

## 1a. Rulebook compliance (checked against the Decodify Problem Statement PDF)

Each rule from the PDF and how this plan meets it. **If a feature would break one of these, the rule wins.**

### Core requirements R1–R7

| Rule | Requirement | How we meet it |
|---|---|---|
| R1 | Keep **Decodify** on the Title screen, browser tab, `README.md` and `package.json`. | `npm run check` tests this exactly. Keep all of these:<br>• `DECODIFY` written in `src/scenes/BootScene.ts`; don't move the Title scene to another file without that text<br>• "Decodify" in the `index.html` `<title>`; the handheld frame must not remove it<br>• "decodify" in the `package.json` `name`<br>• "Decodify" in the README's **first heading**<br>The subtitle "Corrupted Signal" is only an addition. |
| R2 | Boots and plays from Level 1 through every new stage with **zero crashes**. | No-softlock rules (section 9), boss safeguards (section 6), and a full playthrough in a fresh tab before submitting. |
| R3 | At least **2 new levels**. | 5 new levels (2-1 → 2-4 + boss 3-1), plus 1-1/1-2 reworked. |
| R4 | At least **1 custom entity, hazard or mechanic**. | Ball hero, rings + locked gate, size pads, streams, cracked blocks, drone, boss, Root Gems, Power Capsules. **None are copies of the docs' `Bouncer` or `Gem` examples**, which would only earn the minimum. |
| R5 | Polish: feel, sound, visuals, HUD, flow. | Bug fixes B1–B13, sound, LCD themes, HUD, Result/upgrade cards, juice. |
| R6 | README lists added levels, custom mechanics, new controls, asset credits and offline AI behaviour. | README sections owned by tareq; everyone writes their part (section 14 checklist). |
| R7 | A clean repo passing `npm run check`, plus a **2–5 minute** video covering gameplay **and** key code changes. | Check before every merge; video plan in section 13 (4:30). |

### Rules: Allowed vs Not Allowed

| Rule | How we meet it |
|---|---|
| ❌ Renaming the game, or removing the **`U` judge shortcut** on Level Select | The `U` → `SaveManager.unlockAll(...)` handler in `src/scenes/LevelSelectScene.ts` stays **unchanged**. mahi's Level Select redesign must keep it. Upgrades come from unlocked levels, so `U` gives judges every upgrade too (section 4). |
| ❌ Hardcoding API keys in `src/`, or committing `.env.local` / `node_modules` | Keys only in `.env.local`, which `.gitignore` already covers. `npm run check` scans `src/` for `sk-…`, `gsk_…` and `AIza…`: **never put example keys in `src/`, not even fake ones.** |
| ❌ A game that crashes, hangs or softlocks when the AI server is offline | Offline is the **default** experience. The AI only replaces lines that already exist (section 11, ORACLE). Nothing waits on the model. |
| ❌ Copying another team's work, or submitting unchanged starter levels as new work | 5 brand-new levels; 1-1/1-2 are reworked, not counted as new. |
| ✅ AI coding assistants; changing any starter module; self-made or free assets with credit | Everything is drawn and synthesised in code. README credits: "all art and sound generated in code by the team". Any external asset must be listed with its licence. |
| Originality (25%) | Our own concept and art. Bouncing-ball games are a genre; we do **not** copy any existing game's name, red-ball look, characters or level layouts. |

### Workflow and AI rules from the PDF

| Rule | How we meet it |
|---|---|
| Hour 1: play the starter, read the guides, press `~`, make a first small change | First 15 minutes of the timeline + tareq's bug-fix merge at 0:45. |
| Focus on 2–3 tracks rather than rewriting the engine | **Main tracks: A (levels) + B (mechanics), plus E (AI bonus).** C/D work (sound, HUD, screens) stays small and supports those. Bit is a `Player` **subclass**, not an engine rewrite. |
| `npm run validate` after each level edit; keep `npm run check` passing at every milestone | Before every merge (section 12). We also **extend `validateLevel()`**: ring count = `code` length, letters match, a `locked` gate needs rings, `pad.size`/`powerup` values are valid. Each rule gets a unit test. |
| Feature freeze 45 minutes early | Freeze at **4:15**; the last 45 minutes are for the video, README and `npm run check`. |
| Keep the `~` live tuning panel working | Bit reads `TUNING` every frame. New knobs (bounce rebound, charge power, dash speed) are added to `TUNING_META` so they show up in the panel. |
| Default controls (rulebook section 7) keep working | Arrows/A/D move, Space/Z/W/↑ jump, ↓/S drop through (now actually implemented, B13), Enter, R, Esc/P then Q, `~`, U. New keys don't clash: **C** size, **X/Shift** dash, **↓ in air** slam, **M** mute, **L** LCD. All listed in the README. |
| AI uses `src/ai/client.ts` (`ask` / `askJson` / `askLines`, 25 s timeout) over FreeLLMAPI or any OpenAI-compatible `/v1` | ORACLE uses `askLines`; config only through `.env.local` (`VITE_AI_BASE_URL`, `VITE_AI_MODEL`, …). |
| Mandatory offline fallback: timeouts and network errors fall back to cached or static content | Fallback `lines[]`/`hints[]` in level JSON, a fixed taunt list for the boss, and the HUD badge shows "offline (cached)". Demonstrated in the video. |
| Deliverables: repo, `npm run check`, README, video; optional live URL | Section 14 checklist. A live static build has no AI proxy, so it runs in offline mode, which is fine. |

---

## 2. Scope at a glance

| Rule | What we ship | Owner |
|---|---|---|
| R1 Name | Title shows "DECODIFY" with the subtitle "Corrupted Signal". Tab, README and package.json keep Decodify. | tareq |
| R2 Playable | Every level can be finished; boss is beatable; the AI is fully optional. | everyone |
| R3 Levels | **5 new levels** (2-1 → 2-4 + boss 3-1) + 1-1/1-2 reworked for the ball | mahi |
| R4 Mechanics | Ball hero, Data Rings + gate, size pads, data streams, cracked blocks, drone, boss | emon (+ mahi for the boss) |
| R5 Polish | Starter bugs fixed, LCD themes + handheld frame, bleeps + mute, upgrade/HUD/Result screens, juice | tareq |
| R6 README | Levels, mechanics, upgrades, controls, credits, offline AI behaviour | tareq (everyone adds their part) |
| R7 Check + video | `npm run check` passes, 3–4 minute video | tareq leads |
| Bonus AI | ORACLE hints and lines + boss taunts, offline fallback | tareq |

---

## 3. The hero: Bit, the data ball (emon)

Bit replaces the running hero. It's a `Player` subclass in `src/content/player.ts`, the extension point the docs recommend, so the base controller still works.

- **Round body:** a circle collision body (`body.setCircle`) and a sprite that **rotates while rolling**.
- **Rolling:** it speeds up and slows down gradually, like a ball. Little friction on the ground, slightly floaty in the air.
- **Landing:** an automatic small rebound when falling fast (a "bouncy" feel), plus a squash-and-stretch tween on every landing.
- **Size states:** `normal`, `small` (fits 1-tile gaps, fast, sinks in streams) and `big` (heavy, floats in streams, breaks weak floors when it lands).
- **Getting stronger:** abilities come from the upgrade system (section 4). The hero only asks `hasUpgrade('slam')`.
- **Visible strength:** Bit's glow ring gains one notch per upgrade, so players *see* it getting stronger.

---

## 4. Getting stronger level by level (tareq builds the system, emon builds the moves)

Each completed level unlocks one **permanent** ability. The Result screen shows an **"UPGRADE UNLOCKED"** card with the key to press.

| Clear level | Unlocks | Key | Used for |
|---|---|---|---|
| (start) | Roll + bounce | ←/→, Space | everything |
| 1-1 | **Charged Bounce**: hold jump to charge, release for a jump up to 1.6× higher | hold Space | tall ledges |
| 1-2 | **Shift Size**: switch small ↔ normal at will (pads can still force big) | C | gaps, streams |
| 2-1 | **Double Bounce**: one extra jump in mid-air | Space in air | long gaps |
| 2-2 | **Ground Slam**: drop straight down hard; breaks cracked blocks; stuns enemies | ↓ in air | secrets, boss weak point |
| 2-3 | **Dash**: short sideways burst, 0.8 s cooldown | X / Shift | dodging the boss shockwaves |
| 2-4 | **Armour**: +1 max heart (3 → 4) | none | boss fight |

**Rules:**
- Upgrades come from a **pure function**: `upgradesFor(unlockedLevelIds)` in `src/systems/Upgrades.ts`. A level's upgrade counts as earned when **the level after it is unlocked**, which only happens by clearing that level. It's easy to unit-test.
- **The judges' `U` shortcut stays exactly as it is.** The rulebook says pressing `U` on Level Select calls `SaveManager.unlockAll(...)`, and removing it is not allowed. Because upgrades come from unlocked levels, `U` automatically grants every upgrade too, with no change to `LevelSelectScene`'s `U` handler. Add a unit test: "`unlockAll` → every upgrade".
- **No save format change.** The new data (gem found, best time) goes into *optional* fields on `BestEntry`, which `migrate()` already keeps. `version` stays 1, so old saves can't break. Unit-test that an old save still loads.

---

## 5. Hidden gems and power-ups (tareq, using emon's textures)

### Root Gems: permanent, hidden, 1 per level (7 total)
- Each one is hidden in a secret spot:
  - behind cracked blocks (needs Slam)
  - at the top of a stream (needs Big)
  - in a 1-tile tunnel (needs Small)
  - a fake wall
- Level Select shows `◆ 3/7` per world.
- **Rewards:**
  - **3 gems:** +1 heart in the boss fight.
  - **5 gems:** the ORACLE gives a boss hint.
  - **All 7:** a **golden Bit skin** and the **true ending** text after the boss.
- They're called **Root Gems** to keep them distinct from the docs' tutorial `Gem`: they're hidden, they unlock rewards, and they're tracked separately in the save.

### Power Capsules: temporary, some in plain sight, some hidden

| `kind` | Effect | Duration |
|---|---|---|
| `shield` | Blocks the next hit (bubble around Bit) | until hit |
| `overclock` | +35% speed and bounce, a trail effect | 8 s |
| `magnet` | Pulls coins and Data Rings within 4 tiles | 10 s |

The HUD shows the active power-up with a draining bar.

---

## 6. The boss: The Corruptor (level 3-1 "Virus Core")

The boss level and arena are built by **mahi**; the `boss.corruptor` entity by **mahi + emon** pairing (emon helps with physics).

- **Arena:** one screen wide, with the camera locked. A boss HP bar shows in the HUD.
- **Phase 1 (HP 3)**
  - The boss hovers and drops glitch bombs.
  - After each volley, it **crashes down and is stunned** for 2 s with its **core exposed**.
  - A **Slam** or a bounce on the core does 1 damage.
- **Phase 2 (HP 3)**
  - Same pattern, faster.
  - It also sends **shockwave rings** along the floor; jump or **Dash** over them.
  - It summons 2 drones.
- **Phase 3 (HP 3)**
  - Parts of the floor **glitch away** and come back.
  - Bombs and shockwaves together; the core is exposed for a shorter time.
- **Defeat:**
  - Screen flash and particles.
  - The code word `DECODED` assembles in the HUD.
  - **Ending screen** with credits, total time, deaths and gems.
  - The golden ending if all 7 gems were found.
- **Fair:**
  - 1 s warning flash before every attack.
  - A checkpoint at the start of each phase.
  - Slam and Dash make it easier, but the fight can be won with bounces alone.
- **No softlocks:**
  - If the boss leaves the arena or gets stuck for more than 3 s, it resets to the centre.
  - The core is always reachable with a normal or charged bounce, so Slam is helpful but **not required**.
  - Dying restarts at the current phase's checkpoint.
- **Must-have version:** a single phase with HP 5 works end to end. Phases 2–3 are added after that.

---

## 7. Retro handheld look (tareq builds the frame, mahi builds the themes)

- **4-colour themes in `theme.ts`**, each also used to recolour the tiles in `textures.ts`:
  - `lcd` (green-grey, World 1)
  - `amber` (World 2)
  - `alert` (red/black, boss)
- **Frame:** a CSS frame in `index.html` around the canvas: rounded plastic body, a small "DECODIFY" label, fake speaker grille dots. It's only decoration, and a key turns it off.
- **Optional scanlines:** WebGL only, off by default if it hurts FPS.
- **Sound:** short synth bleeps generated in code (`Sfx.ts`), no audio files. A short 4-note jingle plays on level clear.
- **Accessibility:** an **"LCD / Colour" toggle (L key)**. It's also an easy way to show off the theme in the video.

---

## 8. Shared contract: agree on this in the first 15 minutes

Level JSON can use these types **before** their code exists, because unknown types are skipped with a warning and don't crash. **Don't rename anything below without telling the team.**

### Object types (level JSON `objects`)

| `type` | Extra fields | Behaviour | Built by |
|---|---|---|---|
| `ring` | `letter` (1 char), `index` (0-based) | Data Ring. Fly through it to reveal that letter. | emon |
| `goal` (existing) | `locked` (bool) | When locked, opens only after every ring in the level is collected. Shows "LOCKED 2/4". | emon |
| `checkpoint` | none | Saves the respawn point (one life is still lost on death). | emon |
| `pad.size` | `to`: `"small" \| "normal" \| "big"` | Forces Bit's size. | emon |
| `zone.stream` | `w`, `h` (tiles) | Data stream. Big floats up, normal drifts, small sinks. | emon |
| `block.cracked` | none | Solid until hit by a Slam or by big Bit landing on it. | emon |
| `enemy.drone` | `dx`, `dy` (tiles), `speed` | Flying patrol. Can be stomped or slammed. | emon |
| `gem.root` | none (id = level id) | Hidden Root Gem, saved once collected. | tareq |
| `powerup` | `kind`: `"shield" \| "overclock" \| "magnet"` | Power Capsule. | tareq |
| `npc.oracle` | `name`, `lines[]`, `hints[]` | AI terminal NPC; `lines` and `hints` are the offline fallback. | tareq |
| `boss.corruptor` | `hp` (default 9) | Boss. Exactly one, only in 3-1. | mahi + emon |

### New level JSON fields (optional)
- `"code": "BOOT"` is the code word. It must match the rings' letters.
- `"hints": ["...", "..."]` are fallback hints for the adaptive hint system.
- `"upgrade": "slam"` is the upgrade this level grants when completed. It's the source of truth for the table in section 4.

### Themes (`src/config/theme.ts`)
`lcd`, `amber` and `alert`, next to the existing `meadow`, `cave` and `dusk`.

### Event bus additions (`src/core/EventBus.ts`, emon owns this file)
| Event | Payload |
|---|---|
| `ring:collected` | `{ index, letter, collected, total }` |
| `gate:opened` | `{}` |
| `checkpoint:reached` | `{ x, y }` |
| `player:died` | `{ levelId, x, y, deaths }` |
| `player:size` | `{ size }` |
| `upgrade:unlocked` | `{ id, name }` |
| `gem:found` | `{ levelId, total }` |
| `powerup:started` | `{ kind, ms }` |
| `powerup:ended` | `{ kind }` |
| `boss:hp` | `{ hp, max, phase }` |
| `boss:defeated` | `{}` |

### Sound (`src/systems/Sfx.ts`, tareq; lands first, by 0:45)
`sfx.play('bounce' | 'charge' | 'coin' | 'ring' | 'stomp' | 'slam' | 'dash' | 'hurt' | 'die' | 'spring' | 'gate' | 'checkpoint' | 'shrink' | 'grow' | 'gem' | 'powerup' | 'boss-hit' | 'select' | 'jingle')`.
If audio is muted or not available, it does nothing.

### File ownership (to avoid merge conflicts)

| File(s) | Owner | Others |
|---|---|---|
| `src/levels/**`, `src/levels/worlds.ts`, `src/config/theme.ts`, `src/core/background.ts`, `src/entities/boss/**` | mahi | ask first |
| `src/content/player.ts`, `src/entities/**` (except boss, gem, powerup), `src/content/index.ts`, `src/core/EventBus.ts`, `src/core/textures.ts` | emon | ask first |
| `src/scenes/GameScene.ts` | emon | tareq's bug fixes land in the first merge (0:45) |
| `src/scenes/{Boot,Hud,Pause,Result}Scene.ts`, `src/ui/**`, `src/systems/**`, `src/ai/**`, `src/entities/{RootGem,PowerCapsule}.ts`, `index.html` | tareq | ask first |
| `src/scenes/LevelSelectScene.ts` | mahi (layout) | tareq: key bindings and gem counter |
| `README.md`, `PLAN.md` | tareq | everyone adds their own section |

---

## 9. Levels (mahi)

| Level | Name | Theme | Teaches / tests | Code word | Grants | Secret gem needs |
|---|---|---|---|---|---|---|
| 1-1 (rework) | First Bounce | `lcd` | Rolling, bouncing, rings, locked gate | `HI` | Charged Bounce | a hidden spring behind a fake wall (no upgrade needed: you have none yet) |
| 1-2 (rework) | Squeeze | `lcd` | Size pads, 1-tile tunnels, checkpoints | `GO` | Shift Size | small-only tunnel |
| 2-1 | Data Stream | `amber` | Streams: float big, sink small | `BOOT` | Double Bounce | top of a stream as big |
| 2-2 | Overclock | `amber` | Double bounce over long gaps, drones, power capsules | `FLIP` | Ground Slam | double bounce over a spike pit |
| 2-3 | Crack the Code | `amber` | Vertical climb, slam through cracked floors | `DECODE` | Dash | slam into a sealed room |
| 2-4 | Firewall | `amber` | Gauntlet: everything combined, 2 checkpoints | `CIPHER` | Armour | dash through a fake wall |
| 3-1 | Virus Core | `alert` | Boss fight | `DECODED` (assembled on defeat) | none | arena alcove, phase 1 only |

- **Difficulty:** each level is a little harder than the last and uses the newest ability. Test every level with only the upgrades you'd have at that point.
- **Level Select fix (bug B4):** 3 worlds, 7 levels, so use a grid or one page per world with ↑/↓ to switch, showing the gem count.
- **During development:** use `"_sandbox.json"`, which the validator skips. Copy it to a numbered level when it's ready.
- **No softlocks (rule R2).** A level must never become impossible:
  - Every ring must be reachable with the upgrades you have **at that point**.
  - Gems may need a later upgrade (a reason to replay), but rings and the gate never do.
  - Cracked blocks on the main path need a backup route.
  - Size pads that make you big are placed so you can always become normal again.

---

## 10. Known starter bugs to fix (tareq, first hour)

The brief says the starter is "buggy, bad UX". These are what we found by reading the code. Fix them, show them in the video, and add unit tests where possible.

| # | Bug | Where | Fix |
|---|---|---|---|
| B1 | **Coin and score farming.** Dying keeps the coins and score from the failed attempt, but every coin respawns on restart. | `src/systems/GameState.ts:26`, `GameScene.killPlayer` | Snapshot coins and score at level start or checkpoint; restore them on a death restart. Add a unit test. |
| B2 | The Result screen shows **total run coins** as the level's coins. | `src/scenes/GameScene.ts:285` | Pass `levelCoins`, and show the run total separately. |
| B3 | The HUD toast's old fade timer **hides a new toast early**. | `src/scenes/HudScene.ts:132` | Cancel the previous timer before showing the next toast. |
| B4 | Level Select **runs off-screen** with more than 3 levels per world or more than 1 world. | `src/scenes/LevelSelectScene.ts:55,101` | Grid or world pages (mahi). |
| B5 | Level Select ignores **A/D** and **W/Z/↑**, although the controls guide says they work. | `src/scenes/LevelSelectScene.ts:79` | Add the bindings. |
| B6 | Losing your **last life to an enemy** doesn't kill the player; you can still finish the level. | `src/scenes/GameScene.ts:217` | Go through `killPlayer()`. |
| B7 | The HUD pause button works **during the death or finish animation**. | `src/scenes/HudScene.ts:139` | Apply the same guard as `GameScene.pauseGame`. |
| B8 | A jump pressed **while paused** fires on resume. | `PauseScene.resume` | Call `input.clearTransient()` on resume. |
| B9 | The Title says "a platformer starter kit" and "Workshop build 0.1". | `src/scenes/BootScene.ts:102,143` | Use our subtitle and version. |
| B10 | No sound, no mute. | none | `Sfx.ts` + `M` key to mute (saved between sessions). |
| B11 | Enemies that fall off the map are never removed. | `src/entities/Enemy.ts` | Remove them once they're below the level. |
| B13 | **↓ / S does nothing.** The controls guide says ↓/S is "duck / drop-through on one-way platforms", but `input.down` is never read anywhere. | `src/entities/Player.ts` | Implement drop-through on one-way platforms (on the ground). ↓ in the air becomes Slam once it's unlocked. |
| B14 | **Menu keys are dead.** `InputManager` calls `preventDefault()` on arrows/Space/WASD/Z before Phaser sees them, and Phaser ignores default-prevented events, so ←/→ and Space on Level Select do nothing (found in playtest). | `src/systems/InputManager.ts` | ✅ Fixed: Phaser blocks page scrolling through `input.keyboard.capture` in `main.ts` instead. |
| B12 | *(check in playtest)* Riding a moving platform relies on `body.blocked.down`. Make sure the ball doesn't slide off. | `GameScene.carryRiders` | Fall back to `touching.down` if needed. |

---

## 11. Per-person tasks

Priorities:
- **P0** is required for a valid, good submission. Finish all P0 first.
- **P1** makes it strong.
- **P2** is only if time is left.

### mahi: Levels, themes, boss arena (Track A)
- **P0**
  - The `lcd`, `amber` and `alert` themes.
  - Levels 2-1, 2-2, 2-3 and 2-4 (section 9).
  - Worlds 2 and 3 in `worlds.ts`.
  - The Level Select grid (B4).
- **P0**
  - Boss arena 3-1, plus the **single-phase** `boss.corruptor` (HP 5, hover → crash → stunned → hit the core) together with emon.
- **P1**
  - Rework 1-1 and 1-2 for the ball.
  - Hide one Root Gem per level.
  - Write `hints[]` for every level.
  - Boss phases 2–3.
- **P2**
  - Moving background details per theme, such as binary rain.
- **Testing:** play each level with only the upgrades you'd have at that point, and **with 1 life left**.

### emon: Ball hero and mechanics (Track B)
- **P0** (in this order, each tested in `_sandbox.json`)
  1. Bit, the ball hero: circle body, rolling rotation, landing rebound, squash and stretch.
  2. `ring` + locked `goal`, with the events.
  3. `checkpoint`.
  4. Charged Bounce + Double Bounce (Double Bounce through the `tryAirJump()` hook).
- **P1**
  5. Size states + `pad.size` + Shift Size (C).
  6. `zone.stream`.
  7. Ground Slam + `block.cracked`.
  8. Dash.
  9. `enemy.drone`.
- **P1**
  - Help mahi with boss physics: core hitbox, stun window, shockwave rings.
- **Textures** for everything in `textures.ts`, in the 4-colour style: Bit, rings, gate padlock, pads, cracked blocks, drone.
- **Unit tests:**
  - ring and word logic (pure function: letters collected so far → the word shown in the HUD)
  - charge-to-velocity curve
  - size-state transitions
- Call `sfx.play(...)` at each event site.

### tareq: Polish, progression, UI, sound and AI (Tracks C, D and E)
- **P0** (by 0:45)
  - Bug fixes B1–B3 and B5–B11, merged to `main` first.
  - `Sfx.ts` bleep synth + M to mute.
- **P0**
  - `Upgrades.ts` (`upgradesFor(unlockedIds)`; the `U` key's `unlockAll` gives everything without touching its handler; optional `BestEntry` fields; unit tests).
  - The "UPGRADE UNLOCKED" card on the Result screen.
- **P0**
  - **HUD:** the code word display, timer, death counter, hearts (3 or 4), the active power-up bar, the boss HP bar (driven by `boss:hp`).
- **P1**
  - `gem.root` + `powerup` entities.
  - Gem counter on Level Select.
  - Gem rewards (+1 heart for the boss, golden skin).
- **P1**
  - Handheld frame in `index.html`.
  - LCD/Colour toggle (L).
  - Title "DECODIFY / Corrupted Signal" with a glitch effect on the logo.
  - Ending screen with credits.
- **P1: AI, the ORACLE (+15% bonus)**
  - `npc.oracle` extends `Npc`. When the level starts, it sends **one** `askLines` request without making the game wait, using the level name, word length, deaths, time and upgrades. The lines arrive through `setLines()`.
  - **Adaptive hints:** after 3 deaths within about 6 tiles of the same spot, show a hint toast. It's AI-generated if online; otherwise it's the next entry from `hints[]`.
  - **Boss taunts:** 3 AI lines (one per phase) with a fixed fallback list.
  - **Safety:**
    - Check `scene.isActive()` and that the NPC is still `active` before applying a result.
    - Clamp line length and count.
    - Remove any line that mentions keys or URLs.
    - Never send more than one request at a time.
  - **HUD badge:** "ORACLE ● online / ○ offline (cached)".
- **P1: juice**
  - Hitstop on stomp and slam, a dust puff, screen shake on a boss hit, and a flash when the gate opens.
- **P2**
  - Assist mode (more lives, slower game speed), speedrun timer splits, remappable keys.
- **Writing:** the README rewrite, and the video script and recording.

---

## 12. Timeline (5 hours, T = start)

| Time | mahi | emon | tareq | Merge |
|---|---|---|---|---|
| 0:00–0:15 | Everyone plays 1-1 and 1-2, reads this plan and agrees the contract (section 8). | | | |
| 0:15–0:45 | Themes, blocks out 2-1 and 2-2 | Bit: ball body, roll, rebound | Bug fixes, then `Sfx.ts` | **M1 (0:45):** tareq → `main`; everyone merges `main` in |
| 0:45–1:45 | Finishes 2-1, 2-2 and the Level Select grid | Rings + locked gate, checkpoint, Charged and Double Bounce | `Upgrades.ts`, HUD, Result upgrade card | **M2 (1:45)** |
| 1:45–2:45 | 2-3, 2-4 and boss arena 3-1 | Size + pads, streams, Slam + cracked blocks | Gems + power-ups, handheld frame, Title | **M3 (2:45)** |
| 2:45–3:45 | Boss (single phase with emon → phases 2–3), gems in levels, 1-1/1-2 rework | Dash, drone, boss help, unit tests | ORACLE + offline fallback, boss taunts, juice | **M4 (3:45)** |
| 3:45–4:15 | Balance pass with only the upgrades at each point | Final bug fixes | README, ending screen | **Feature freeze at 4:15.** Only bug fixes after this. |
| 4:15–5:00 | Records gameplay | Records the code walkthrough | Edits the video, final `npm run check`, submits | **Final merge by 4:40** |

**If time runs short, cut in this order:**
1. Boss phases 2–3
2. Dash
3. Drone
4. Magnet capsule
5. Scanlines
6. 1-1/1-2 rework

**Never cut:** the ball hero, rings + gate, the upgrades, levels 2-1 → 2-4, a single-phase boss, the bug fixes, `npm run check`.

**How to merge** (each person, at every checkpoint):
```bash
git checkout <your-branch>
git pull origin main          # take everyone else's work first
npm run check                 # must pass
git push origin <your-branch>
# then on GitHub: open a PR <your-branch> → main, someone else glances at it, merge
```

---

## 13. Demo video plan (4:30, never over 5:00)

Follows the rulebook's recommended structure: 40% gameplay, 30% architecture, 20% AI proof, 10% closing. It needs a clear voiceover **or** captions.

| Time | Section | Content | Who |
|---|---|---|---|
| 0:00–1:50 | **Live gameplay (40%)** | Handheld-frame title and LCD ↔ Colour toggle. Bit getting stronger: a short clip from each level showing its new ability, a hidden gem, a power capsule, then the **boss fight**. | mahi |
| 1:50–3:10 | **Technical architecture (30%)** | Bit as a `Player` subclass, `upgradesFor()` + tests, the level JSON contract and validator rules, new entities in the registry, the bug-fix list, `npm run check` passing | emon |
| 3:10–4:05 | **AI and offline proof (20%)** | ORACLE online, then **stop the AI server** and show the game still runs with cached lines, hints and taunts | tareq |
| 4:05–4:30 | **Closing (10%)** | What's original; things judges should check: `U` unlocks every level and upgrade, the boss, the gems | tareq |

---

## 14. Final checklist (in the last 30 minutes)

- [ ] "Decodify" appears on the Title screen, in the browser tab, in `package.json` and in `README.md`.
- [ ] `npm run check` exits with 0.
- [ ] Fresh browser tab: 1-1 → boss → ending, all playable, with R (restart), Esc/P (pause) and checkpoints tested.
- [ ] `U` on Level Select unlocks every level **and every upgrade**; the boss can be beaten straight away.
- [ ] An old save from the plain starter still loads without errors.
- [ ] `~` tuning panel still opens during gameplay and changes Bit's movement.
- [ ] ↓/S drops through one-way platforms; every default control from the rulebook still works.
- [ ] No keys in `src/`; `.env.local` and `node_modules` not committed.
- [ ] AI server off: the game plays with no errors; the ORACLE and boss taunts use their offline lines.
- [ ] README: levels, mechanics, upgrades table, gems and power-ups, controls (C, X/Shift, ↓ slam, M mute, L LCD), credits ("all art and sound generated in code"), offline AI behaviour, bug fixes.
- [ ] Video is 2–5 minutes, with clear audio or captions, uploaded with a link-accessible setting.
- [ ] Optional: a live build on GitHub Pages, Netlify or Cloudflare Pages.
