# Decodify: Corrupted Signal — Submission Summary

**Event:** Decode December 2026 · Online Preliminary Hackathon
**Team:** Mahi · Emon · Tareq
**Play online:** https://decodify-nu.vercel.app
**Repository:** https://github.com/itzmahtab/KU_Hackathon
**Demo video:** 2:36, 1080p (gameplay, code walkthrough, live AI and offline proof)

## The pitch

A virus called **The Corruptor** has scrambled the network. You play **Bit**, a glowing ball of data. Every level hides a secret **code word**: fly through the **Data Rings** to decode it letter by letter, open the **Cipher Gate**, and gain a new ability after every level, until a three-phase boss fight against The Corruptor. It is all wrapped in a retro handheld look, and every sprite and sound is generated in code.

## Judges: start here

- Press **U** on Level Select to unlock all 7 stages **and every ability**.
- Press **O** in any level to ask ORACLE (our AI guide) for a hint.
- Press **G** on Level Select for a generated bonus sector (AI-planned or offline).
- Press **H** for the illustrated How to Play, and **I** on the title screen for the story.
- Worth trying: level 3 (Data Stream) for the size puzzle, level 5 (Crack the Code) for the vertical descent, level 7 (Virus Core) for the boss.

## Core requirements

| Req                  | How we meet it                                                                                                                   |
| :------------------- | :------------------------------------------------------------------------------------------------------------------------------- |
| **R1 Name**          | "Decodify" is unchanged on the title screen, browser tab, `package.json` and `README.md`.                                        |
| **R2 Playable**      | Boots cleanly; Level 1 → all 7 stages → ending, with no crashes or console errors (checked in a fresh browser).                  |
| **R3 Levels**        | 7 levels in 3 worlds: 5 brand new, plus both starter levels rebuilt for the ball.                                                |
| **R4 Mechanics**     | 13 original mechanics and entities, including a 3-phase boss. We did not use the guide's Bouncer or Gem examples.                |
| **R5 Polish**        | Glow lighting, 23 synth sound effects, 4 chiptune tracks, a reactive HUD, ranks, upgrade cards, a help system and a story intro. |
| **R6 README**        | Lists the levels, mechanics, controls, asset credits and offline AI behaviour.                                                   |
| **R7 Check + video** | `npm run check` exits 0 (72 unit tests); the demo video is 2:36.                                                                 |

## Levels

| #   | Level                  | Teaches                                    | Code word | Unlocks           |
| :-- | :--------------------- | :----------------------------------------- | :-------- | :---------------- |
| 1-1 | First Bounce (rebuilt) | Rolling, rings, the locked gate            | HI        | Charged Bounce    |
| 1-2 | Squeeze (rebuilt)      | Size pads, one-tile tunnels, checkpoints   | GO        | Shift Size        |
| 2-1 | Data Stream            | Big Bit floats in streams, small Bit sinks | BOOT      | Double Bounce     |
| 2-2 | Overclock              | Long gaps, drones, power capsules          | FLIP      | Ground Slam       |
| 2-3 | Crack the Code         | A vertical descent through cracked floors  | DECODE    | Dash              |
| 2-4 | Firewall               | Every ability combined                     | CIPHER    | Armour (+1 heart) |
| 3-1 | Virus Core             | Boss: The Corruptor                        | —         | Ending            |

Each level also hides a **Root Gem** that needs its own trick to reach. Collecting 3, 5 or 7 gems gives a boss heart, an ORACLE boss tip, and golden Bit with the true ending.

## Original mechanics

- **Bit, the data ball:** momentum, squash and stretch, three sizes, and six abilities earned one per level (Charged Bounce, Shift Size, Double Bounce, Ground Slam, Dash, Armour).
- **Data Rings and the Cipher Gate:** each ring is one letter; the gate opens only when the word is fully decoded.
- **Size pads and data streams:** size changes how Bit moves; big Bit floats in a stream, small Bit sinks.
- **Cracked blocks** that break under a Ground Slam, and **glitch blocks** that blink out of existence.
- **Security drones** that fly on a path.
- **Power capsules:** Shield, Overclock, Magnet, and TITAN, a boss-fight power that turns Bit into a giant.
- **Checkpoints** that keep the rings, coins and score you had when you reached them.
- **Bounce Chain** combo scoring, and an **assist cheat code** that ORACLE reveals after 5 failures on a level.
- **The Corruptor:** a 12-HP, three-phase boss with bombs, laser strikes, homing orbs, shockwaves, a crash-and-expose-the-core pattern, a glitching floor, and a checkpoint per phase.
- **Level validator:** rejects wrong ring letters, missing rings, duplicate ring positions, and any locked gate that could never open (a softlock).

## AI bonus track: ORACLE (all three reference patterns)

AI calls go through `src/ai/client.ts` to any OpenAI-compatible `/v1` endpoint. We tested with Groq (`qwen/qwen3.8-27b`).

1. **Dynamic NPC lines (Demo A):** ORACLE terminals greet Bit with lines that react to deaths, time and abilities, applied with `Npc.setLines()`. The Corruptor also taunts Bit in each phase.
2. **Procedural levels (Demo B):** **G** asks the model for a small JSON room plan. The game checks it against a schema, retries once with the errors, builds the room from known-good segments, runs `validateLevel()`, and only then calls `registerLevel()`. The same seed always gives the same room.
3. **Adaptive hints (Demo C):** pressing **O**, or dying 3 times in the same spot, sends the model the level, Bit's position, its abilities and the rings still missing.

**In one sentence:** the model decides what ORACLE and The Corruptor say and how a bonus room is themed and paced; the game guarantees that everything is valid, beatable and fully playable with no model at all.

**Offline fallback (mandatory rule):**

- When the model is unavailable, the game uses the last good reply cached in the browser, or hand-written lines and seeded rooms if nothing is cached.
- The HUD badge always shows which: online, cached or built-in.
- Nothing ever waits on the model. Hints fall back after 4 seconds, generated rooms after 12 seconds, and only one request runs at a time.
- Model output is treated as untrusted: it is shortened, stripped of formatting, and filtered for links and keys.
- The demo video shows the model live, then stopped: first the cached reply, then the built-in reply in a fresh browser.

**Hosting:** on Vercel, a small serverless proxy (`api/llm.ts`) keeps the API key on the server. It forces the model, caps prompt and reply size, refuses requests from other sites, and rate-limits each visitor. With no key configured, the game simply plays offline.

## Technical quality

- **Code:** strict TypeScript on Phaser 3 and Vite.
- **Pre-submission gate:** `npm run check` exits 0. It runs the name check, the key scan, level validation, the typecheck, 72 unit tests (14 files) and the production build.
- **Browser tests:** Playwright smoke tests cover boot, play, decoding 1-1, the next level, and an offline generated sector.
- **Bug fixes:** we fixed 17 starter bugs, including a Level Select that ran off-screen, and keyboard input that was swallowed on Level Select.
- **Clean repository:** no keys anywhere in the repo or its git history; `.env.local` and `node_modules` were never committed.

## Controls

- **Move:** ←/→ or A/D to roll; Space, W, Z or ↑ to jump (and to confirm in menus).
- **Abilities:** hold ↓ then jump for Charged Bounce; C to change size; ↓ in mid-air to slam; X or Shift to dash.
- **During play:** R restarts; Esc or P pauses (then Q quits); O asks ORACLE; ~ opens the live tuning panel.
- **Settings:** M mutes; N toggles music; L toggles LCD mode.
- **Menus:** H opens How to Play; I plays the story; on Level Select, U unlocks everything, G makes a sector and [ / ] change its seed.

## Asset credits

- **Art:** every sprite, tile, background and boss graphic is drawn at runtime with the Canvas API.
- **Sound and music:** synthesised at runtime with the Web Audio API.
- **External files:** none.
- **Base:** built on the Decodify starter (Phaser 3.90).
- **Demo video:** narration uses the Piper "joe" voice (CC0); the background music was composed in code.

## What we would add next

An in-game level editor with shareable codes, so ORACLE could also generate validated bonus sectors from players' own designs.
