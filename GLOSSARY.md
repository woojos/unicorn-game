# Unicorn in the Clouds

A one-screen arcade game: the player flies a unicorn through a horizontally
scrolling sky, collecting stars and avoiding storm clouds, for as long as possible.

## Language

**Level**:
A named set of tuning values that decides how punishing a run is. The game
ships two, Easy and Standard; a new level is a new entry in the tuning table.
_Avoid_: difficulty, mode, setting

**Standard**:
The reference level. Its tuning is the game's original behaviour and the
baseline every other level is described against.
_Avoid_: normal, default, hard-coded

**Run**:
One attempt, from starting a level until the unicorn is hit by a storm cloud.
Score, speed ramp and elapsed time are per-run and reset on every retry.
_Avoid_: game, life, round, session

**Speed Ramp**:
The steady increase of scroll speed with elapsed time during a run. It is
driven by the clock, not by collecting stars.
_Avoid_: acceleration, difficulty curve

**Storm Cloud**:
The hazard. Touching one ends the run. Its spawn rate grows with elapsed time
within a run.
_Avoid_: enemy, obstacle, thundercloud

**Star**:
The reward. Collecting one adds a fixed number of points and nothing else —
it does not affect speed.
_Avoid_: coin, pickup, bonus

**Best**:
The highest score ever recorded on a given level, persisted between sessions.
Each level keeps its own.
_Avoid_: highscore, record, top score
