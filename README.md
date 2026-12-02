# docs.ghostype.ca

The website for the Ghostype Chrome extension. It is plain static HTML and CSS, published by GitHub Pages from the `main` branch (root folder). There is no build step: edit the `.html` files and `assets/style.css` directly. The only JavaScript is `assets/player.js`, the click-to-play video player.

Keep `CNAME` and `google59dce9526b6c6ca1.html`: they hold the custom domain and the Search Console check.

## Shared parts

- **Header and footer**: copied into every page. Change them on all pages at once; a test checks that they match.
- **Video player**: a `<div class="player" data-youtube-id="...">` holding a `<button class="player-play">` with our own thumbnail. Nothing loads from Google or YouTube until a visitor clicks. Then the youtube-nocookie player loads with autoplay and captions on. Put a "Plays from YouTube" note and an "Open on YouTube" link next to it. To start a player at a given second from another script, call `ghostypePlayer.play(playerElement, seconds)`.

## Tests

Playwright checks the rendered pages in Chromium, at desktop (1280 px) and phone sizes. They cover the single "Add to Chrome" call to action, the word budget, no Google or YouTube request before play, the player, wording and keycaps, the shared header and footer, and layout.

```sh
npm ci
npx playwright install chromium   # first time only
npm test
```

- `tests/serve.js` serves the folder the way GitHub Pages does (`/tutorial` serves `tutorial.html`). Run `npm run serve` to browse it at http://localhost:4173.
- `playwright.config.js` starts that server and defines the desktop and phone projects.
- `tests/site.spec.js` holds checks for every page; add new pages to its `PAGES` list. Page-specific checks go in their own `tests/<page>.spec.js`.
- `.github/workflows/site-checks.yml` runs the tests on every push and pull request.

`package.json` holds development tools only; the site never loads anything from `node_modules`.
