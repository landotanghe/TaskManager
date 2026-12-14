# Quest Log

A gamified goal and task manager. Break long-term goals into mid-term and short-term goals and tasks, earn XP and levels for finishing them, and spend gold on rewards you define yourself.

It is a static Angular PWA with no backend: all data lives in your browser (IndexedDB). Use **Settings → Export JSON** regularly to back it up.

## Develop

```bash
npm install
npm start        # http://localhost:4200
npm test         # unit tests (Vitest)
```

Design spec and implementation plan: [`docs/superpowers`](docs/superpowers).

## Deploy

Pushing to `main` runs `.github/workflows/deploy.yml`, which tests, builds and publishes to GitHub Pages.

One-time setup: in the repository settings, **Pages → Build and deployment → Source: GitHub Actions**.

The production build uses `baseHref` `/TaskManager/` (set in `angular.json`); change it if the repository is renamed.
