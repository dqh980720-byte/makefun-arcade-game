# Starlight Salvage

[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/dqh980720-byte/makefun-arcade-game/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/dqh980720-byte/makefun-arcade-game/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

An entry in [make.fun's "Make the best arcade game" bounty](https://make.fun/bounty/best-arcade-game-20261201-2000) ($100 in USDC, 50 paid places).

Starlight Salvage is an original 2D arena arcade shooter, built from scratch with plain JavaScript and Canvas — no libraries, no assets, no network requests. You fly a salvage skiff through a debris field: blast shattered asteroids and void mites, catch the star cores they drop, and graze enemy fire to charge a ×16 score multiplier — the closer you fly to danger, the richer you get. Waves escalate from drifting shards to chasing mites, strafing spinners and lunging lancers, with a Dreadnought hunting you from wave 5. Dash through bullets, grab shield / rapid-fire / magnet / overdrive power-ups, and survive on 3 lives.

## Play

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. Keyboard and mouse; no build step.

- **WASD / arrows** — fly · **Mouse** — aim · **Hold click / Space** — fire
- **Shift** — dash (brief invulnerability, smashes through enemies)
- **P** — pause · **M** — mute · **R** — restart

All art is drawn in code and all sound is synthesised with WebAudio.
