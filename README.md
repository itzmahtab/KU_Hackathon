# Decodify: Corrupted Signal

**Decodify** is our entry for the **Decode December 2026 Online Preliminary Hackathon**, built on the Decodify starter (Phaser 3 + TypeScript + Vite).

A virus called **The Corruptor** has scrambled the network. You play **Bit**, a glowing ball of data that rolls and bounces. Every level hides a secret **code word**: fly through the **Data Rings** to decode it letter by letter, open the **Cipher Gate**, and grow stronger with a new ability after every level, until you face The Corruptor in a three-phase boss fight. It is all wrapped in a retro handheld look, with every sprite and sound generated in code.

**Team:** mahi · emon · tareq

**Play online:** https://decodify-nu.vercel.app

## Quick start

Node **22.12+** is required (`node -v`).

```bash
npm install
npm run dev
```

Open the printed URL, press **Enter** on the title, then **Enter** on Level Select. Judges: press **`U`** on Level Select to unlock every level **and every ability** at once.

On Windows PowerShell, use `npm.cmd install` / `npm.cmd run dev` / `npm.cmd run check` if scripts are blocked.

## Help, story and tutorial

- **How to Play** (`H` on the title screen or Level Select, or **Help** in the pause menu): six illustrated pages drawn with the game's own sprites: _How to play_ (goal, rings, gate, checkpoints, ranks), _Controls_, _Abilities_ (what each does and which level unlocks it), _Power-ups_ (capsules, Root Gems, size pads, streams), _Hazards_ (enemies, spikes, cracked blocks, springs, the boss) and _ORACLE & tips_ (AI hints, cheat code, Bounce Chain, ranks, the judges' `U` key).
- **Story intro**: press `I` on the title screen and ORACLE sends a typed "incoming transmission" that sets up the story. It is opt-in so that **Enter, Enter** always goes Title → Level Select → Level 1.
- **In-level tutorials**: every level opens with a one-line tip, ORACLE terminals in five levels explain the new mechanic in character, and new abilities are explained on the "UPGRADE UNLOCKED" card.

## Controls

| Action                                         | Keys                                           |
| :--------------------------------------------- | :--------------------------------------------- |
| Roll left / right                              | `←` `→` or `A` `D`                             |
| Jump (and confirm on Title and Level Select)   | `Space`, `W`, `Z`, `↑`                         |
| Drop through a one-way platform                | hold `↓` or `S` on it                          |
| **Charged Bounce** (after 1-1)                 | hold `↓` on solid ground, then jump            |
| **Shift Size** (after 1-2)                     | `C`: small ↔ normal (from big: back to normal) |
| **Double Bounce** (after 2-1)                  | jump again in mid-air                          |
| **Ground Slam** (after 2-2)                    | `↓` in mid-air                                 |
| **Dash** (after 2-3)                           | `X` or `Shift`                                 |
| Pause / resume, then quit                      | `Esc` or `P`, then `Q`                         |
| Restart level                                  | `R`                                            |
| Mute / unmute (saved)                          | `M`                                            |
| LCD mode: green screen + scanlines (saved)     | `L`                                            |
| Ask ORACLE for a hint (any level)              | `O`                                            |
| How to Play (title, Level Select, pause)       | `H`                                            |
| Live physics tuning panel                      | `~` / `` ` ``                                  |
| Unlock all levels and abilities (Level Select) | `U`                                            |
| Quick-play a level (Level Select)              | `1`–`9`                                        |
| Generate a bonus sector (Level Select)         | `G` (`Shift+G`: ask the AI again)              |
| Change the sector seed (Level Select)          | `[` / `]`                                      |
| Reset saved progress (Title, press twice)      | `R`                                            |

## Levels

Seven levels in three worlds. Five are brand new; the two starter levels were rebuilt for the ball.

| #   | Level                      | World / theme           | What it teaches                                                         | Code word             | Unlocks           |
| :-- | :------------------------- | :---------------------- | :---------------------------------------------------------------------- | :-------------------- | :---------------- |
| 1-1 | **First Bounce** (rebuilt) | Signal Valley / `lcd`   | Rolling, jumping, Data Rings, the locked gate, meet ORACLE              | `HI`                  | Charged Bounce    |
| 1-2 | **Squeeze** (rebuilt)      | Signal Valley / `lcd`   | Size pads, one-tile tunnels, checkpoints, moving platform               | `GO`                  | Shift Size        |
| 2-1 | **Data Stream**            | Amber Network / `amber` | Streams: big Bit floats up, small sinks; shrink to drop under the floor | `BOOT`                | Double Bounce     |
| 2-2 | **Overclock**              | Amber Network / `amber` | Long gaps, drones, power capsules                                       | `FLIP`                | Ground Slam       |
| 2-3 | **Crack the Code**         | Amber Network / `amber` | A vertical descent: slam through six cracked floors                     | `DECODE`              | Dash              |
| 2-4 | **Firewall**               | Amber Network / `amber` | Everything together: dash gaps, a tunnel, a stream, a sealed chamber    | `CIPHER`              | Armour (+1 heart) |
| 3-1 | **Virus Core**             | The Core / `alert`      | Boss fight: The Corruptor                                               | (`DECODED` on defeat) | —                 |

Each level has a hidden **Root Gem** (◆), and each needs a different trick to reach: a spring behind the start, a secret shaft only small Bit fits, the top of a stream, a perch for a charged double bounce, a sealed room under a cracked roof…

## Custom mechanics and entities

Everything below is ours; none of it is the docs' `Bouncer` or `Gem` example.

| Mechanic                                                                                                                                                                                                                                                                        | Level JSON `type`                     | Code                                         |
| :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :------------------------------------ | :------------------------------------------- |
| **Bit, the data ball**: momentum rolling, landing rebound, squash and stretch, three sizes, one orbiting glow notch per ability                                                                                                                                                 | (the player)                          | `src/entities/Ball.ts`                       |
| **Getting stronger level by level**: six abilities, one per level cleared                                                                                                                                                                                                       | level field `"upgrade"`               | `src/systems/Upgrades.ts`                    |
| **Data Rings + Cipher Gate**: each ring is one letter; the gate opens when the word is decoded                                                                                                                                                                                  | `ring`, `goal` with `"locked": true`  | `src/entities/Ring.ts`, `Goal.ts`            |
| **Checkpoints**: respawn point that also keeps the rings and coins you had                                                                                                                                                                                                      | `checkpoint`                          | `src/entities/Checkpoint.ts`                 |
| **Size pads**: compress / restore / decompress Bit                                                                                                                                                                                                                              | `pad.size` (`to`: small, normal, big) | `src/entities/SizePad.ts`                    |
| **Data streams**: big floats, normal drifts, small sinks                                                                                                                                                                                                                        | `zone.stream` (`w`, `h` in tiles)     | `src/entities/Stream.ts`                     |
| **Cracked blocks**: break under a Ground Slam (or big Bit landing hard)                                                                                                                                                                                                         | `block.cracked`                       | `src/entities/CrackedBlock.ts`               |
| **Glitch blocks**: blink out of existence in boss phase 3                                                                                                                                                                                                                       | `block.glitch`                        | `src/entities/GlitchBlock.ts`                |
| **Security drone**: flying enemy on a path                                                                                                                                                                                                                                      | `enemy.drone`                         | `src/entities/enemies/Drone.ts`              |
| **Root Gems**: hidden, saved at once; 3 = +1 boss heart, 5 = ORACLE boss tip, 7 = golden Bit + true ending                                                                                                                                                                      | `gem.root`                            | `src/entities/RootGem.ts`                    |
| **Power Capsules**: Shield (blocks one hit), Overclock (8 s faster and higher), Magnet (10 s, pulls coins and rings), TITAN (boss fight only: giant, unhurtable, massive boss damage)                                                                                           | `powerup` (`kind`)                    | `src/entities/PowerCapsule.ts`               |
| **ORACLE**: AI terminal NPC with offline lines                                                                                                                                                                                                                                  | `npc.oracle`                          | `src/entities/Oracle.ts`, `src/ai/oracle.ts` |
| **The Corruptor**: 12-HP, 3-phase boss: bombs (3-bomb spreads from phase 2), laser strikes aimed at Bit (phase 2+), homing glitch orbs (phase 3), crash + exposed core, floor shockwaves, drones, glitching floor; WARNING banner, roars between phases, a checkpoint per phase | `boss.corruptor` (`hp`)               | `src/entities/boss/`                         |

Level authors are protected by the validator: `npm run validate` rejects a ring whose letter is not in the code word, a missing ring, a locked gate with nothing to unlock it (softlock), and bad pad / power-up / upgrade values. All object types are documented in [docs/LEVEL_FORMAT.md](docs/LEVEL_FORMAT.md).

## Polish and feedback

- **Glow lighting and atmosphere** (WebGL): glow on Bit, rings, gems, capsules, the open gate and the boss; a vignette; a trail of data bits behind Bit at speed; circuit-board backgrounds with light pulses running along the traces; floating data motes; circuit-etched tiles with lit top edges.
- **A boss that looks the part**: The Corruptor is a horned, fanged virus with glowing magenta cracks, eyes that follow Bit, red/cyan glitch copies and a smoky aura. It gets redder and more unstable in phase 3.
- **Retro handheld presentation**: the game sits in a CSS handheld frame (shown automatically on wide screens), with an optional LCD mode (`L`) that tints the screen green and adds scanlines.
- **Three new pixel themes** (`lcd`, `amber`, `alert`) with tinted pixel-block tiles, stepped pixel hills and drifting binary rain.
- **Sound**: 23 retro sound effects synthesised with Web Audio at runtime (`src/systems/Sfx.ts`), no audio files; `M` mutes.
- **Background music**: a chiptune sequencer generated in code (`src/systems/Music.ts`): a calm menu theme, a bouncy Signal Valley theme, a driving Amber Network theme and a fast boss theme. It ducks while paused; `N` toggles it.
- **Assist cheat code**: fail a level 5 times (deaths count across game overs) and ORACLE reveals the code `BYTE`. Typing it turns on ASSIST MODE for that level: invincible to hits and spikes, every ability, full hearts, and a pit returns you to the last solid ground. You still have to decode the word; the clear is marked ASSISTED instead of ranked.
- **Pause menu**: an opaque panel drawn above the HUD, with your abilities, sound/music state and the cheat code once unlocked.
- **HUD**: code word that flashes as letters decode, level timer, death counter, hearts (3 or 4), active power-up bar, boss health bar with phases, ORACLE online/offline badge.
- **Result screen**: time, coins, deaths, an **S/A/B/C rank**, best time and rank, and an **"UPGRADE UNLOCKED"** card.
- **TITAN power (final boss)**: when The Corruptor reaches phase 2 and again in phase 3, a red TITAN capsule beams down into the arena. Eating it turns Bit into a giant, red-hot ball for 9 s: it cannot be hurt, jumps huge, and ramming the boss from any side does massive damage (3 HP, or 4 with a Ground Slam). It drops again if you restart from a phase checkpoint.
- **Bounce Chain**: stomps, Data Rings, double bounces, springs and boss hits in one airtime build a chain (`×2`, `×3`… pops above Bit); landing cashes it in for 100, 300, 600… points.
- **Decoded Log** on Level Select lists every word you have restored so far.
- **Juice**: hitstop on stomps and boss hits, landing dust, dash afterimages, screen shake and flashes, a glitching title logo.
- **Level Select** shows all three worlds, each level's best time, rank and gem, your gem total and your abilities.
- **Ending scene** with stats and credits, plus a golden true ending for all 7 gems.

## Starter bugs we fixed

The brief called the starter "buggy, bad UX". We found and fixed:

| #   | Bug                                                                                                                                                           | Fix                                                                                                                         |
| :-- | :------------------------------------------------------------------------------------------------------------------------------------------------------------ | :-------------------------------------------------------------------------------------------------------------------------- |
| B1  | Dying kept the coins and score from the failed attempt while every coin respawned, so you could farm points by dying                                          | Each attempt rolls back to the level start or last checkpoint (`GameState.retryLevel`)                                      |
| B2  | Result screen showed the whole run's coins as "coins collected" for the level                                                                                 | Shows level coins and run coins separately                                                                                  |
| B3  | A new HUD toast was hidden early by the previous toast's fade timer                                                                                           | The old timer is cancelled                                                                                                  |
| B4  | Level Select ran off-screen with more than 3 levels or more than 1 world                                                                                      | One row per world, smaller cards                                                                                            |
| B5  | Level Select ignored `A`/`D` and `W`/`Z`/`↑`                                                                                                                  | Added                                                                                                                       |
| B6  | Losing the last heart to an enemy did not kill you; you kept control and could still finish                                                                   | Goes through the normal death path                                                                                          |
| B7  | The HUD pause button worked during the death and level-complete animations                                                                                    | Shares the game scene's pause guard                                                                                         |
| B8  | A jump pressed while paused fired on resume                                                                                                                   | Input cleared on resume                                                                                                     |
| B9  | Title said "a platformer starter kit · Workshop build 0.1"                                                                                                    | Our title and version                                                                                                       |
| B10 | No sound, no mute                                                                                                                                             | `Sfx.ts` + `M`                                                                                                              |
| B11 | Enemies that fell off the map were never removed                                                                                                              | Removed below the level                                                                                                     |
| B12 | Riding a moving platform only checked `blocked.down` (a body resting on a body reports `touching`)                                                            | Checks both                                                                                                                 |
| B13 | `↓`/`S` "drop through one-way platforms" was in the controls but never implemented                                                                            | Implemented                                                                                                                 |
| B15 | The pause menu was drawn under the HUD (hint banners covered it), and Restart could stop and start the game scene in the same frame                           | Pause brings itself to the top on an opaque panel; Restart uses the scene's own restart                                     |
| B16 | Bit could look stuck on a wall: brushing the edge of a data stream switched gravity off, and a glitch block could reappear inside Bit                         | Streams act only when Bit's centre is inside; glitch blocks wait until Bit is clear; a safety net lifts Bit out of any wall |
| B17 | Springs were cut to less than half height unless jump was held, and walls were stacks of 1-tile bodies that Bit caught on (it stopped dead sliding up a wall) | Springs always launch fully; stacked solid tiles merge into one tall body                                                   |
| B14 | `InputManager` called `preventDefault()` before Phaser saw the key, and Phaser ignores prevented events, so `←`/`→`/`Space` did nothing on Level Select       | Phaser's own `keyboard.capture` blocks page scrolling instead                                                               |

## AI feature: ORACLE (optional bonus track), and how it behaves offline

ORACLE uses `askLines` and `askJson` from `src/ai/client.ts` (any OpenAI-compatible `/v1` endpoint, e.g. FreeLLMAPI). It covers all three reference patterns from `docs/AI.md`: dynamic NPC lines (Demo A), procedural levels (Demo B) and adaptive hints (Demo C).

1. **ORACLE terminals** in five levels greet Bit with lines that react to deaths, time and abilities.
2. **Adaptive hints**: after 3 deaths in the same area (within 6 tiles), ORACLE gives a hint for that spot.
3. **Boss taunts**: The Corruptor taunts Bit at the start of each phase.
4. **Ask ORACLE (`O`)** in any level for a hint about where you are and how many rings are left. The HUD badge (`ORACLE ○ offline · O: ask`) makes the feature visible within seconds.
5. **Generated Sectors (`G` on Level Select)**: schema-validated procedural rooms. The model writes a small JSON _Sector Plan_ (name, code word, theme, 6-10 segments chosen from a fixed list such as `gap`, `ledge`, `mover`, `drone`, and ORACLE's briefing). `src/ai/sector.ts` checks it against a strict schema; if it fails, it asks once more with the exact errors in the prompt. The game then builds the room from hand-made segments that need only a normal jump, runs the result through `validateLevel()`, and only then calls `registerLevel()`. The same seed always gives the same room (`[` `]` change the seed; the last good AI plan per seed is cached, `Shift+G` asks again). With no AI, a seeded generator writes the plan, so the button works offline too. The level's opening hint says where the plan came from: `AI-planned`, `cached AI plan` or `offline seed plan`.

**In one sentence:** the model decides _what ORACLE and The Corruptor say_ and _how a bonus sector is themed and paced_; the game guarantees that every room it builds is valid and beatable, and that every level, gate, ability and the boss work identically with no model at all.

**Offline behaviour (judges run without keys):**

- The game is complete without AI. Every AI call has a hand-written fallback: the ORACLE `lines` and level `hints` in the level JSON, and three built-in boss taunts.
- Order of preference: fresh AI reply → the last good AI reply cached in `localStorage` → the built-in text. A status badge on the title screen, Level Select and in every level says which: `ORACLE AI ● ONLINE`, `○ OFFLINE · using saved AI lines` or `○ OFFLINE · using built-in lines`. It checks the endpoint itself (GET `/models`, no tokens) at start-up and every 15 s, so stopping or starting FreeLLMAPI shows up on its own.
- Nothing ever waits on the model. Requests run in the background; hints and taunts show the fallback after at most 4 s / 3 s, and sector generation after at most 12 s; results are applied only if the level (or Level Select) is still open. Only one request runs at a time.
- Generated sectors with no AI: the seeded plan is used instead (tested over 300 seeds: every one passes `validateLevel`, and its rings spell its code word).
- Model output is treated as untrusted: at most 3 lines of 90 characters, markdown stripped, and any line with a link or key-like text dropped.
- A production build with no `VITE_AI_BASE_URL` makes **no network request at all** and goes straight to the built-in lines.

### Turning on the AI with FreeLLMAPI (local demo)

1. Start FreeLLMAPI on your machine (API on `http://localhost:3001`), add at least one provider key on its **Keys** page, and copy the unified key (`freellmapi-…`) from the top of that page.
2. In the project folder, copy the template: `cp .env.example .env.local` (Windows: `copy .env.example .env.local`). `.env.local` is git-ignored: never commit it.
3. Paste your key after `FREELLMAPI_KEY=` (no quotes needed). This variable has no `VITE_` prefix, so the key stays inside the dev server and is never sent to the browser.
4. Run `npm run dev`. The terminal prints one line about ORACLE: `connected … ORACLE is online`, `answered 401 … the key was rejected` (copy the key again), or `cannot reach … Is FreeLLMAPI running?`.
5. Play: the HUD badge shows `ORACLE ● online`; ORACLE terminals, `O` hints, adaptive hints and boss taunts come from the model.
6. Offline proof for the video: stop FreeLLMAPI and keep playing. Requests fail quietly, the badge shows `○ offline (cached lines)` and everything still works.

### AI on the hosted Vercel build

The same `/llm/v1` path works on Vercel through a small serverless proxy, `api/llm.ts` (`vercel.json` rewrites `/llm/v1/*` to it). The key stays on the server: it is a Vercel environment variable, never part of the browser bundle or the repo.

1. In the Vercel dashboard: **Project → Settings → Environment Variables**, add:
   - `AI_BASE_URL`: any OpenAI-compatible `/v1` URL, e.g. `https://openrouter.ai/api/v1` (FreeLLMAPI on `localhost` is not reachable from Vercel; it must be a public URL)
   - `AI_API_KEY`: your provider key
   - `AI_MODEL`: the model id to use (the proxy always forces this model)
2. Redeploy. The game checks `/llm/v1/models` at start-up and every 15 s; the badge turns `ONLINE` when the proxy has a key and the provider answers, otherwise ORACLE stays offline exactly as before.

The proxy only allows `status`, `models` and `chat/completions`, forces the model, caps prompts (6 messages, 8,000 characters) and replies (500 tokens), refuses calls from other sites, rate-limits each IP, and returns only the reply text. Without the variables the game makes one status request, gets `enabled: false`, and plays offline. Builds made anywhere other than Vercel (GitHub Pages, Netlify, `npm run preview`) skip that request entirely; set `AI_PROXY=1` at build time to force it for another host that serves the same proxy.

Never put the key in a `VITE_` variable: those are baked into the public bundle. Do not run `npm run build` for deployment on a machine that has a real key in `.env.local`.

For local dev, keep the key in `FREELLMAPI_KEY` (no `VITE_` prefix): the dev server adds it to `/llm` requests itself.

## Asset credits

All art (Bit, tiles, rings, gate, drones, the boss, backgrounds) is drawn at runtime with the Canvas 2D API in `src/core/textures.ts` and `src/core/background.ts`, and all sound is synthesised at runtime with the Web Audio API in `src/systems/Sfx.ts`, by the team. No external image, font or audio files are used. Built on the Decodify starter kit by Forkship (Phaser 3.90, MIT-licensed Phaser).

## Project map (what we added)

| Path                                      | What                                                                                              |
| :---------------------------------------- | :------------------------------------------------------------------------------------------------ |
| `src/entities/Ball.ts`                    | Bit: movement, abilities, sizes, power-ups, rendering                                             |
| `src/entities/*.ts`, `src/entities/boss/` | Rings, gate, checkpoints, pads, streams, blocks, drone, gems, capsules, ORACLE, boss              |
| `src/systems/Upgrades.ts`, `Abilities.ts` | Abilities earned per level (pure + save-backed)                                                   |
| `src/systems/Progress.ts`                 | Code word decoding, ranks, time format, death clustering (pure)                                   |
| `src/systems/GameState.ts`                | Attempts, checkpoints, rings, timer, deaths                                                       |
| `src/systems/Sfx.ts`                      | Synth sound effects + mute                                                                        |
| `src/ai/oracle.ts`                        | ORACLE: prompts, cache, fallbacks, sanitising                                                     |
| `api/llm.ts`                              | Vercel serverless AI proxy: keeps the key server-side, caps and filters requests                  |
| `src/ai/sector.ts`                        | Generated Sectors: plan schema, AI request + retry, seeded fallback, segment assembler            |
| `src/ui/Display.ts`, `index.html`         | Handheld frame and LCD mode                                                                       |
| `src/scenes/`                             | HUD, Result (rank + upgrade card), Level Select (grid), Ending                                    |
| `src/levels/world1–3/`                    | The seven levels                                                                                  |
| `tests/unit/`                             | 72 unit tests (upgrades, ranks, decoding, validator rules, save, ORACLE fallback, sectors, sound) |

## Scripts and submission check

| Command                             | What it does                                                                |
| :---------------------------------- | :-------------------------------------------------------------------------- |
| `npm run dev`                       | Vite dev server (with the `/llm` AI proxy)                                  |
| `npm run check`                     | Decodify identity check, key scan, `validate`, `typecheck`, `test`, `build` |
| `npm run validate`                  | Validate every level JSON (including the Decodify rules)                    |
| `npm test`                          | Vitest unit tests                                                           |
| `npm run test:e2e`                  | Playwright smoke tests (boot, play, decode 1-1, next level, offline sector) |
| `npm run build` / `npm run preview` | Static build into `dist/` / serve it                                        |

## Deploying

`vite.config.ts` sets `base: './'`, so `dist/` works on any static host. `vercel.json` builds with `npm run build`, serves `dist/`, and routes `/llm/v1/*` to the `api/llm.ts` AI proxy. ORACLE is online on Vercel once the `AI_*` environment variables are set (see above), and offline otherwise; no key is ever shipped to the browser.

## What we would add next

A level editor inside the game, so players can build a sector, pick its code word and share it as a short code; ORACLE would then generate (and `validateLevel`-check) bonus sectors from those shared designs.
