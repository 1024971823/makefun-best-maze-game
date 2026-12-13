# TIDELIGHT — construction checkpoint

Updated 2026-12-13 17:17 Shanghai.

## Recovery notes

The previous kit CLI run verified 24 kit files, then stopped at `spawnSync git EPERM`. This recovery did not rerun the CLI because it would invoke Git, contrary to the no-Git instruction. A Chrome DevTools port from an earlier browser session was not reachable in this sandbox; fresh Chrome launches failed at Crashpad setup and then at `sandbox_host_linux.cc` with `Operation not permitted`. Existing screenshots are present, visually reviewed, and match the real Chrome capture time in the retained browser log. Do not claim the browser interactive E2E or kit CLI gates passed.

## Current state

The core maze generator and expedition state machine are preserved. The finished offline browser game has a responsive original Canvas interface, exploratory fog and trail minimap, keyboard and click-to-route input, five increasing chambers, timed vents, keys/sluices, fold portals, sonar, synthesized sound, pausing, scoring and chamber results. Deterministic URL showcase states are implemented. Everything in game/ is agent-authored; only the permitted required vendor file was copied. No git operations, pushing, or submission will be performed. Build artifacts and local validations are complete; the overall gate remains open because browser interactive E2E and the kit CLI did not pass in this environment.

## Design and implementation plan

- TIDELIGHT: a lantern cartographer explores five procedurally generated flooded archive chambers.
- Smooth animated directional and chart-click movement; exploration memory and route trail, marked exit, timer, steps, relic collection, pause/restart, five-chamber progression and scored finish.
- Mechanics: brass key and sluice gate; paired fold portals; limited-use sonar; phase-timed tidal vents add a six-second penalty.
- Original Canvas stonework, warm lantern glow, synthesized WebAudio, fog, responsive interface; maze, live map and run HUD visible together.

## Completed

- Read RULES sections The task / The gate / The dossier / The judge / Before you submit.
- Inspected starter paths only, except the allowed vendor file.
- Node v24.22.1 available; deliverable will use Node 22 standard-library APIs.
- Required vendor file copied.
- Implemented the game document and responsive stylesheet, renderer/minimap, audio synthesizer, browser controller and deterministic showcase states.
- Confirmed Node parses every browser `.js` module added so far. Local Chromium launches only through the VM's guarded harness; its direct binary rejects startup without the required VM domain policy.
- Added and visually inspected four authentic Chrome JPEG captures: cover (chamber III), detail (chamber IV), map (chamber V), and a genuine completed-chamber result. All are 1280×800 and under 100 KiB, below the 256 KiB cap.
- `node scripts/test.mjs` passed 50 deterministic chamber fixtures, a full five-chamber playthrough, movement, pause, sonar, restart and all four showcase setups.
- `node scripts/self-check.mjs --source` passed: 8 game files, 60,506 bytes and 11 local references.
- Two consecutive `MAKEFUN_OUTPUT_DIR=out node main.ts` builds produced byte-identical outputs; `node scripts/self-check.mjs out` confirmed the game tree, references and dossier bytes.
- Every browser `.js` module and repository `.mjs` script passed `node --check`. The `main.ts` entry point executed successfully in both builds. `vendor/makefun-game.ts` still matches the kit starter byte-for-byte.
- README has the game overview, controls, offline details, local build command and badge links.

## To do

- Still outstanding: interactive browser end-to-end smoke test (keys, click-to-route, pause, sonar, win) and a successful kit CLI `check`. The present sandbox blocks a fresh Chrome launch and the existing DevTools listener; the CLI previously stopped at `spawnSync git EPERM`, and it was not rerun to avoid Git operations.
- If the CLI is run later in an environment where its Git-dependent check is permitted, also satisfy any transcript requirement it reports before marking every gate complete.

## Screenshot reproduction

Serve `game/` as the server root; use desktop Chrome at 1280×800, device scale 1. Open `?shot=cover` (chamber III, exploratory run), `?shot=detail` (chamber IV), `?shot=map` (chamber V field notes), or `?shot=win` (a genuinely completed chamber and results screen). Existing captures in `screenshots/` are actual browser renders, not fabricated; keep the first filename as the cover. To refresh them, use a working Chrome capture environment with these URLs and preserve the 256 KiB cap.

## Verification

`node scripts/test.mjs`: PASS. `node scripts/self-check.mjs --source`: PASS (8 files, 60,506 bytes, 11 references). `MAKEFUN_OUTPUT_DIR=out node main.ts` twice: PASS, byte-identical; `node scripts/self-check.mjs out`: PASS (dossier bytes match). All `.js`/`.mjs` syntax checks: PASS. Vendor file parity: PASS. Four genuine screenshots: PASS (1280×800; 77,677–99,115 bytes). README: PASS. Kit CLI: NOT PASSED (previous run verified 24 kit files, then `spawnSync git EPERM`; intentionally not rerun). Browser interactive E2E: NOT PASSED (fresh Chrome launch and DevTools access blocked by sandbox permissions). **Overall status: not marked “本轮构建完成” until those remaining gates can be run successfully.**
