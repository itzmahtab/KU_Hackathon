# Decodify: team plan (Decode December 2026)

Team: **mahi**, **emon**, **tareq**. Each person works on their own branch and merges into `main` at the checkpoints below.
`npm run check` must pass before every merge.

---

## 1. The idea: what makes our Decodify different

**Concept: "Decodify: Corrupted Signal".** The world's code has been scrambled. You play **Cipher**, a small decoder bot. Every level hides a secret **code word** split into **key fragments**. Collect the fragments to decode the word letter by letter in the HUD (`D _ C _ D E`). When the word is complete, the **Cipher Gate** (the level exit) unlocks.

This gives us:
- **One mechanic that ties the whole game together.** It's literally *decoding*, so it fits the hackathon name and scores well on Creativity and Identity (25%).
- **A reason to explore every level.** Fragments go on side paths, behind switches and at the top of vertical climbs.
- **A natural AI hook.** The **ORACLE** NPC comments on how you're doing and gives hints.

The name stays **Decodify** everywhere (rule R1). "Corrupted Signal" is only a subtitle.

---

## 2. Scope at a glance

| Rule | What we ship | Owner |
|---|---|---|
| R1 Name | Title shows "DECODIFY" with the subtitle "Corrupted Signal". Tab, README and package.json keep Decodify. | tareq |
| R2 Playable | Every level can be finished; no crashes; the AI is fully optional. | everyone |
| R3 Levels | **4 new levels** (World 2) + 1-1/1-2 lightly reworked to teach fragments | mahi |
| R4 Mechanics | Fragments + Cipher Gate, checkpoints, bit-flip blocks, crumbling glitch tiles, drone enemy | emon |
| R5 Polish | Starter bugs fixed, synth sound effects + mute, better HUD/Title/Result screens, juice | tareq |
| R6 README | Levels, mechanics, controls, credits, offline AI behaviour | tareq (everyone adds their part) |
| R7 Check + video | `npm run check` passes, 3–4 minute video | tareq leads, everyone records parts |
| Bonus AI | ORACLE NPC: reactive lines + adaptive hints, with an offline fallback | tareq |

---

## 3. Shared contract: agree on this in the first 15 minutes

Level JSON can use these types **before** their code exists, because unknown types are skipped with a warning and don't crash. So mahi can build levels while emon builds mechanics. **Don't rename anything below without telling the team.**

### Object types (level JSON `objects`)

| `type` | Extra fields | Behaviour | Built by |
|---|---|---|---|
| `fragment` | `letter` (string, 1 char), `index` (0-based position in the word) | Key fragment. Reveals its letter in the HUD. | emon |
| `goal` (existing) | `locked` (bool, default `false`) | When `locked: true`, opens only once every fragment in the level is collected. Shows a "LOCKED 2/4" label. | emon |
| `checkpoint` | none | Touch to save a respawn point. Dying sends you back here (one life is still lost). | emon |
| `switch.bit` | `channel` (`"a"` or `"b"`, default `"a"`) | Bump it to flip that channel's blocks. | emon |
| `block.bit` | `channel`, `startOn` (bool) | A solid block whose solidity flips when its channel's switch is hit. Drawn see-through when off. | emon |
| `tile.crumble` | `respawnMs` (default 3000) | A glitch platform. Starts breaking 0.45 s after you stand on it, then respawns. | emon |
| `enemy.drone` | `dx`, `dy` (tiles), `speed` | Flying patrol on a path. Can be stomped. | emon |
| `npc.oracle` | `name`, `lines[]`, `hints[]` | The AI NPC. `lines` and `hints` are the offline fallback. | tareq |

### New level JSON fields (optional)
- `"code": "DECODE"` is the level's code word. It must match the fragments' letters.
- `"hints": ["...", "..."]` are fallback hints for the adaptive hint system.

### New themes (`src/config/theme.ts`)
- `neon` (dark navy and cyan grid)
- `glitch` (purple and magenta)

### Event bus additions (`src/core/EventBus.ts`, emon owns this file)
- `fragment:collected` `{ index, letter, collected, total }`
- `gate:opened` `{}`
- `checkpoint:reached` `{ x, y }`
- `player:died` `{ levelId, x, y, deaths }`
- `bits:flipped` `{ channel }`

### Sound (`src/systems/Sfx.ts`, tareq owns this file; lands first, by 0:45)
`sfx.play('jump' | 'coin' | 'stomp' | 'hurt' | 'die' | 'spring' | 'fragment' | 'gate' | 'checkpoint' | 'flip' | 'crumble' | 'select')`.
If audio is muted or not available, it does nothing. Everyone calls this at their own event sites.

### File ownership (to avoid merge conflicts)

| File(s) | Owner | Others |
|---|---|---|
| `src/levels/**`, `src/levels/worlds.ts`, `src/config/theme.ts`, `src/core/background.ts` | mahi | ask first |
| `src/entities/**`, `src/content/index.ts`, `src/core/EventBus.ts`, `src/core/textures.ts` | emon | ask first |
| `src/scenes/GameScene.ts` | emon | tareq's bug fixes land in the first merge (0:45) |
| `src/scenes/{Boot,Hud,Pause,Result}Scene.ts`, `src/ui/**`, `src/systems/**`, `src/ai/**` | tareq | ask first |
| `src/scenes/LevelSelectScene.ts` | mahi (layout) | tareq: key bindings |
| `README.md`, `PLAN.md` | tareq | everyone adds their own section |

---

## 4. Known starter bugs to fix (tareq, first hour)

The brief says the starter is "buggy, bad UX". These are what we found by reading the code. Fix them, mention them in the video, and add a unit test where possible.

| # | Bug | Where | Fix |
|---|---|---|---|
| B1 | **Coin and score farming.** Dying keeps the coins and score from the failed attempt, but every coin respawns on restart, so you can farm points by dying. | `src/systems/GameState.ts:26`, `GameScene.killPlayer` | Snapshot coins and score at level start; restore them on a death restart. Add a unit test. |
| B2 | The Result screen shows **total run coins** as "Coins collected" for the level. | `src/scenes/GameScene.ts:285` | Pass `levelCoins`, and show the run total separately. |
| B3 | The HUD toast's old fade timer **hides a new toast early**. | `src/scenes/HudScene.ts:132` | Keep the timer handle and cancel it before showing the next toast. |
| B4 | Level Select **runs off-screen** with more than 3 levels in a world or more than 1 world. Cards are 230 px wide in one row; worlds are 210 px apart on a 540 px-tall screen. | `src/scenes/LevelSelectScene.ts:55,101` | Use a grid or world tabs (mahi). We hit this as soon as World 2 is added. |
| B5 | Level Select ignores **A/D** and **W/Z/↑**, although the controls guide says they navigate and confirm. | `src/scenes/LevelSelectScene.ts:79` | Add the bindings. |
| B6 | Losing your **last life to an enemy** doesn't kill the player. You keep control for 120 ms and can still finish the level. | `src/scenes/GameScene.ts:217` | Go through `killPlayer()`, or set `dying` first. |
| B7 | The HUD pause button works **during the death or finish animation**. | `src/scenes/HudScene.ts:139` | Apply the same guard as `GameScene.pauseGame`. |
| B8 | A jump pressed **while paused** fires on resume. | `PauseScene.resume`, `InputManager` | Call `input.clearTransient()` on resume. |
| B9 | The Title says "a platformer starter kit" and "Workshop build 0.1". | `src/scenes/BootScene.ts:102,143` | Use our subtitle and version. |
| B10 | No sound, no mute. | none | Add `Sfx.ts` (synth, no files) and an `M` key to mute (saved between sessions). |
| B11 | Enemies that fall off the map are never removed. | `src/entities/Enemy.ts` | Remove them once they're below the level. |
| B12 | *(check in playtest)* Riding a moving platform relies on `body.blocked.down`. Make sure the player doesn't slide off. | `GameScene.carryRiders` | Fall back to `touching.down` if needed. |

Anything else found in playtesting gets added here with the next number.

---

## 5. Per-person tasks

Priorities:
- **P0** is required for a valid, good submission. Finish all P0 first.
- **P1** makes it strong.
- **P2** is only if time is left.

### mahi: Levels and world (Track A)
- **P0**
  - World 2 "Corrupted Network" in `worlds.ts` with 4 levels:
    - **2-1 "Boot Sector"** (`neon`): teaches fragments, the locked gate and checkpoints. Short and gentle. Code word: `BOOT`.
    - **2-2 "Bit Flip"** (`neon`): a switch-and-block puzzle (channels a/b). Fragments behind flipped walls. Code word: `FLIP`.
    - **2-3 "Packet Loss"** (`glitch`): a vertical climb with crumble tiles and moving platforms, plus one drone. Code word: `DECODE`.
    - **2-4 "Firewall"** (`glitch`): the finale, mixing every mechanic, with 2 checkpoints and a secret side path. Code word: `CIPHER`.
  - The `neon` and `glitch` themes.
  - Fix Level Select so it shows 2 worlds and 6+ levels (B4): a grid with 3 per row per world, or one page per world with ↑/↓ to switch.
  - `npm run validate` after every level edit.
- **P1**
  - Rework 1-1/1-2: add a short `code` word (`HI`, `GO`) with 2 fragments each, so the mechanic is taught early, and place an `npc.oracle` in 1-1.
  - Write `hints[]` for every level.
  - Add a secret coin room in each World 2 level.
- **P2**
  - Background details per theme: a scrolling binary rain or grid in `background.ts`.
- **Testing:** play every level start to finish with **1 life left**, so the difficulty curve is fair.

### emon: Mechanics and entities (Track B)
- **P0** (build them in this order, each in a `_sandbox.json` test level first)
  1. `fragment` + locked `goal`, and the events in the contract.
  2. `checkpoint` (respawn position stored in `GameState`; cleared on a new level).
  3. `switch.bit` + `block.bit` (a static body group whose collision is enabled or disabled on flip; drawn faded when off).
- **P1**
  4. `tile.crumble`: shake, then disable the body, then respawn after `respawnMs`.
  5. `enemy.drone`: tweened path like `MovingPlatform`, can be stomped. Give it its own texture in `textures.ts`.
- **P2**
  - Dash pickup, or a "firewall" laser that switches on and off on a timer.
- Textures for everything in `textures.ts`. Keep them pixel art and on-theme: cyan/magenta fragments, a padlock gate.
- **Unit tests:**
  - fragment-word logic (pure function: the letters collected so far give the word shown in the HUD)
  - bit-channel flip state
  - checkpoint reset rules
- Call `sfx.play(...)` at each event site.

### tareq: Polish, UI, sound and AI (Tracks C, D and E)
- **P0** (by 0:45, so the others build on it)
  - Fix bugs B1–B3 and B5–B11, then merge to `main` first.
  - `src/systems/Sfx.ts`: WebAudio synth effects (short square/triangle bleeps, no audio files, so no licensing). The `M` key mutes and the setting is saved.
- **P0** (afterwards)
  - **HUD:** the code word display (`B _ _ T`) that flashes when a letter is decoded, a **level timer** and a **death counter**.
  - **Result screen:** time, deaths, fragments, and a rank (S/A/B/C) from time and deaths. Save the best time per level.
  - **Title:** "DECODIFY / Corrupted Signal", a subtle glitch effect on the logo, and the controls list including M.
- **P1: AI, the ORACLE NPC (+15% bonus)**
  - `npc.oracle` extends `Npc`. When the level starts, it sends **one** `askLines` request without making the game wait. The request includes the level name, the code word length, the death count and the time. Generated lines replace the JSON lines through `setLines()`.
  - **Adaptive hints:** after 3 deaths within about 6 tiles of the same spot, show a hint toast. It's AI-generated if online; otherwise it's the next entry from the level's `hints[]`.
  - **Safety:**
    - Check `scene.isActive()` and that the NPC is still `active` before applying a result.
    - Clamp line length and count.
    - Remove any line that mentions keys or URLs.
    - Never send more than one request at a time.
  - A small HUD badge shows "ORACLE ● online / ○ offline (cached)".
  - Write `docs/AI.md` notes and the README "Offline AI behaviour" section.
- **P1: juice**
  - Hitstop (60 ms) on stomp, a squash-and-stretch on landing, a dust puff, and screen flash and particles when the gate opens.
- **P2**
  - Speedrun mode toggle, an assist mode (more lives, slower game speed), and remappable keys.
- **Writing:** the README rewrite, and the video script and recording.

---

## 6. Timeline (5 hours, T = start)

| Time | mahi | emon | tareq | Merge |
|---|---|---|---|---|
| 0:00–0:15 | Everyone plays 1-1 and 1-2, reads this plan and agrees the contract (section 3). | | | |
| 0:15–0:45 | Blocks out 2-1 and 2-2 on paper or JSON | `fragment` + locked gate | Bug fixes, then `Sfx.ts` | **M1 (0:45):** tareq's fixes → `main`; everyone merges `main` in |
| 0:45–1:45 | Finishes 2-1, 2-2 and the themes | Checkpoint, then bit switch and blocks | HUD (word, timer, deaths), Result screen, Title | **M2 (1:45):** everyone → `main` |
| 1:45–2:45 | 2-3, 2-4 and the Level Select grid | Crumble tile, drone, unit tests | ORACLE NPC + offline fallback | **M3 (2:45)** |
| 2:45–3:45 | Rework 1-1/1-2, hints, secrets, playtesting | P2 mechanic or helping balance levels | Adaptive hints, juice, playtest bug fixes | **M4 (3:45)** |
| 3:45–4:15 | Final balance pass | Final bug fixes | README | **Feature freeze at 4:15.** Only bug fixes after this. |
| 4:15–5:00 | Records gameplay | Records the code walkthrough | Edits the video, final `npm run check`, submits | **Final merge by 4:40** |

**How to merge** (each person, at every checkpoint):
```bash
git checkout <your-branch>
git pull origin main          # take everyone else's work first
npm run check                 # must pass
git push origin <your-branch>
# then on GitHub: open a PR <your-branch> → main, someone else glances at it, merge
```

---

## 7. Demo video plan (3–4 minutes)

| Time | Content | Who |
|---|---|---|
| 0:00–0:15 | Title screen, the "Corrupted Signal" pitch | tareq |
| 0:15–1:45 | Play 2-1 → 2-4 highlights: fragments decoding the word, bit flip, crumble climb, drone, checkpoint, gate opening, Result rank | mahi |
| 1:45–2:45 | Code tour: the entity registry and one new entity, the level JSON contract, unit tests, `npm run check` passing, the bug-fix list | emon |
| 2:45–3:30 | ORACLE online, then **stop the AI server** and show the game still runs with cached lines and hints (the judges test this) | tareq |
| 3:30–3:50 | Recap of what's original. Mention that `U` on Level Select unlocks everything. | tareq |

---

## 8. Final checklist (in the last 30 minutes)

- [ ] "Decodify" appears on the Title screen, in the browser tab, in `package.json` and in `README.md`.
- [ ] `npm run check` exits with 0.
- [ ] Fresh browser tab: 1-1 → last level, all playable, with R (restart), Esc/P (pause) and checkpoints tested.
- [ ] `U` on Level Select unlocks every level, including World 2.
- [ ] No keys in `src/`; `.env.local` and `node_modules` not committed.
- [ ] AI server off: the game plays with no errors and the ORACLE shows its offline lines.
- [ ] README: levels, mechanics, controls (incl. M = mute), asset credits ("all art and sound generated in code"), offline AI behaviour, bug fixes.
- [ ] Video is 2–5 minutes, with clear audio or captions, uploaded with a public or link-accessible setting.
- [ ] Optional: a live build on GitHub Pages, Netlify or Cloudflare Pages.
