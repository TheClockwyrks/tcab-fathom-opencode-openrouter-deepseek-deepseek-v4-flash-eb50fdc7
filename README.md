# Fathom

A bioluminescent deep-sea maze chase that runs entirely in the browser.

You are a small glowing forager threading the flooded corridors of a pitch-dark trench, grazing drifting plankton while three very different predators hunt you. The trench is dark: you only know what your own light has touched or what a sonar pulse has revealed.

## Installation

```bash
npm ci
```

## Development

```bash
npm run dev
```

This starts Vite's dev server with hot module replacement.

## Production build

```bash
npm run build
```

The static site is output to `dist/`. Serve it with any static file server:

```bash
npx serve dist
```

The build works at any base path (not only the server root).

## Controls

| Key | Action |
|---|---|
| Arrow keys / WASD | Move |
| Space | Sonar pulse |
| Shift | Ink cloud |
| Esc / P | Pause |
| Up/Down / W/S | Menu navigation |
| Enter / Space | Confirm |
| Esc | Back |

## Gameplay

- Navigate the dark maze using your **bioluminescent light** (line-of-sight, reveals only what's directly in front of you).
- Use **sonar pulses** to reveal the maze around corners (sound follows corridors, but attracts the Listener).
- **Eat plankton** to score points and brighten your light (but brightness attracts the Lure).
- Drop **ink** to blind the Lure and the Flarefish.
- Three predators hunt you:
  - **The Lure** — hunts your light. Go dim or drop ink to escape.
  - **The Listener** — hunts your sonar. Juke it at tight corners.
  - **The Flarefish** — flares to find you. Hide behind walls or use ink.
- Clear all plankton in a trench to descend to the next, deeper level.