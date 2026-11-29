# Unicorn in the Clouds

A tiny browser game: fly a unicorn through the sky, catch stars and dodge storm clouds.

Play: open `index.html`, or visit the GitHub Pages site.

Controls: Up/Down arrows or W/S, or drag on the screen. Space or tap to start.

## Levels

Pick a level on the title screen; the last one you played is preselected, and each
level keeps its own best score.

- **Easy** — fewer storm clouds, and the scroll speed climbs half as fast as Standard.
- **Standard** — the original tuning.

Levels live in the `LEVELS` table at the top of `game.js`, one entry each. The
title-screen picker, the best scores and the in-game label all derive from that
table's keys, so adding a level means adding one entry and nothing else.

Plain HTML + canvas, no build step.
