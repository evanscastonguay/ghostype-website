# docs.ghostype.ca

The website for the Ghostype Chrome extension. It is plain static HTML and CSS, published by GitHub Pages from the `main` branch (root folder). There is no build step: edit the `.html` files and `assets/style.css` directly. The only JavaScript is `assets/player.js`, the click-to-play video player, and `assets/chapters.js`, which wires the Tutorial steps to it.

Keep `CNAME` and `google59dce9526b6c6ca1.html`: they hold the custom domain and the Search Console check.

## Shared parts

- **Header and footer**: copied into every page. Change them on all pages at once; a test checks that they match.
- **Video player**: a `<div class="player" data-youtube-id="...">` holding a `<button class="player-play">` with our own thumbnail. Nothing loads from Google or YouTube until a visitor clicks. Then the youtube-nocookie player loads with autoplay and captions on. Put a "Plays from YouTube" note and an "Open on YouTube" link next to it. To start a player at a given second from another script, call `ghostypePlayer.play(playerElement, seconds)`, or set `data-start="seconds"` on the player so that clicking it starts there.

## The Tutorial page and its Chapter list

`tutorial.html` (served at `/tutorial`) shows the Tutorial player, then one step per Chapter. The page holds exactly one **Chapter list**, a JSON block. It is the only place Chapter titles and start times live:

```html
<script type="application/json" id="chapters">
[
  { "id": "what", "title": "What Ghostype does", "start": 0 },
  { "id": "triggers", "title": "Triggers, hotkeys and buttons", "start": 13 },
  { "id": "create", "title": "Create a Quickprompt", "start": 41 },
  { "id": "organise", "title": "Organise and Undo", "start": 68 },
  { "id": "skills", "title": "Agent Skills and privacy", "start": 82 }
]
</script>
```

- `id`: the step's anchor (`/tutorial#create`). Keep the ids stable: support answers and the extension link to them.
- `title`: the Chapter title, exactly as in the YouTube description.
- `start`: the Chapter's start, in whole seconds from the beginning of the video.

The video pipeline in ghostype-chrome (`npm run tutorial-video`) prints this block after a re-cut: paste it over the old one. Nothing else needs editing.

Each step is an `<article class="chapter" data-chapter="<id>">` and holds the site-side part: the step text (`.chapter-text`, at most 25 words) and its picture (`.chapter-picture`). `assets/chapters.js` joins the steps to the list by id and fills in each step's anchor, heading, time and "▶ Watch this part" link (which plays the Tutorial from that Chapter). Opening `/tutorial#<id>` scrolls to the step and makes the player start at that Chapter. Adding a Chapter means adding both a list entry and a step with the same id; a mismatch is logged in the browser console and fails the tests.

Step screenshots are crops of real captures. Each `<img>` carries `data-text-px`: the size of its UI text in image pixels. The tests use it to check the text shows at 10 CSS px or more on desktop and phone, so crop tightly (about 900 image pixels wide at most for the popup captures).

## Tests

Playwright checks the rendered pages in Chromium, at desktop (1280 px) and phone sizes. They cover the single "Add to Chrome" call to action, the word budgets, the Tutorial's Chapter steps, anchors and "Watch this part" links, no Google or YouTube request before play, the player, wording and keycaps, the shared header and footer, and layout.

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
