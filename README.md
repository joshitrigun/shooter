# Arena Blitz

A browser-based 3D first-person arena shooter. Fight one AI opponent in a circular arena.

## Controls

| Input | Action |
|-------|--------|
| Mouse move | Aim / look around |
| Left click | Shoot |
| ↑ | Move forward |
| ↓ | Move backward |
| ← / → | Turn (optional) |
| Space | Shoot (optional) |
| Esc | Release mouse cursor |

## Run locally

Serve the folder with any static file server (required for ES modules):

```bash
npx serve .
```

Then open the URL shown (usually `http://localhost:3000`).

Or with Python:

```bash
python3 -m http.server 8080
```

Open `http://localhost:8080`.

## Goal

Reduce the bot's health to zero before yours runs out. Use pillars for cover.
