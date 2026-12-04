# docs.ghostype.ca

The website for the Ghostype Chrome extension. It is plain static HTML and CSS, published by GitHub Pages from the `main` branch (root folder). There is no build step: edit the `.html` files and `assets/style.css` directly, except the claim blocks of the Home page and the answer pages, which `node scripts/claims.js` writes and you commit (see "Claims"). The only JavaScript is `assets/player.js`, the click-to-play video player, `assets/chapters.js`, which wires the Tutorial steps to it, `assets/loops.js`, which runs the silent loops, and `assets/copy-link.js`, the phone's "Copy link" button (see "On a phone"), and `assets/counter.js`, the cookieless counter (see "The counter"), and `assets/carry-tags.js`, which passes a Carrier's tags on to the store links (see "Carried tags"), and `assets/converter.js`, the Custom GPT converter on `/custom-gpts-retiring#converter` (a GPT's name and instructions to a `SKILL.md`, a Trigger and the Quickprompt text; it runs in the browser and sends nothing).

Keep `CNAME` and `google59dce9526b6c6ca1.html`: they hold the custom domain and the Search Console check. `sitemap.xml` lists every page that is live; `node scripts/live-from.js` writes it (see "Which pages go live in which week"), and `robots.txt` points to it.

## Shared parts

- **Header and footer**: copied into every page. Change them on all pages at once; a test checks that they match.
- **On a phone**: Chrome on phones runs no extensions, so below 640 px every "Add to Chrome" button gives way. The header's just hides; each one in the page's body is followed by `<div class="on-phone"><p>Ghostype runs in Chrome on a computer.</p><button class="copy-link" type="button">Copy link</button></div>`, which shows instead (`assets/style.css`). `assets/copy-link.js` puts the page's address on the clipboard and says "Link copied" (French on `lang="fr"` pages); nothing is sent anywhere. Load it with `<script src="assets/copy-link.js" defer>` on every page with an install button.
- **The counter**: `assets/counter.js` counts each page visit and each click on a store link (`chromewebstore.google.com`) with GoatCounter, per page: a visit as the page's path (`/privacy.html` counts as `/privacy`), a click as the event `store-link: <page>`. No cookie, no storage, no third-party script (it sends GoatCounter's `/count` request itself). `SITE_CODE` at its top is the GoatCounter site code (`https://<code>.goatcounter.com`), filled in by the owner's setup; while it is empty nothing is sent. **Every page loads it** with `<script src="assets/counter.js" defer></script>` in its `<head>`: `tests/counter.spec.js` finds every `.html` page at the root (except redirects and the Search Console file), so a new page without it fails the tests. `privacy.html` ("This website") says exactly what is sent; change it with the counter.
- **Carried tags**: a visitor who arrives on any page from a Carrier, with `?utm_source=<Carrier>&utm_campaign=<Growth experiment>` (a kit's link, for example `custom-gpts-retiring?utm_source=reddit-openai&utm_campaign=launch-converter#converter`), must be attributed to that Carrier when they then click "Add to Chrome". `assets/carry-tags.js` does it: each of `utm_source`, `utm_medium` and `utm_campaign` the page's address holds replaces the one on every store link (`chromewebstore.google.com`), since the store's Google Analytics receives only those three; `utm_content` stays the page's own. It stores nothing (no cookie, no storage): the tags last for that page view only, and the next page the visitor opens has its own tags again. Without JavaScript the links keep the page's own tags, as written in the HTML. **Every page loads it** with `<script src="assets/carry-tags.js" defer></script>` in its `<head>`, after the counter; `tests/carry-tags.spec.js` checks every page, like the counter's test.
- **Install tags**: every "Add to Chrome" link on the site's own pages goes to the store listing tagged `?utm_source=site&utm_campaign=<page>&utm_content=<place>`, so the Chrome Web Store dashboard counts installs per page and place. `<page>` is `home`, `tutorial` or `privacy`; `<place>` is `header`, `hero` or `final`. The header is otherwise the same on every page (its campaign aside). The Walkthroughs keep their own talk tag (see below).
- **Video player**: a `<div class="player" data-youtube-id="...">` holding a `<button class="player-play">` with our own thumbnail. Nothing loads from Google or YouTube until a visitor clicks. Then the youtube-nocookie player loads with autoplay and captions on. Put a "Plays from YouTube" note and an "Open on YouTube" link next to it. To start a player at a given second from another script, call `ghostypePlayer.play(playerElement, seconds)`, or set `data-start="seconds"` on the player so that clicking it starts there. `player.js` owns the YouTube URLs: `ghostypePlayer.watchUrl(playerElement, seconds)` gives the video's YouTube link at that second.

## Answer pages

An **answer page** answers one search question, for example `/custom-gpts-retiring` ("Custom GPTs are retiring", ghostype-chrome #148). Every one has the same shape and reuses the shared header, footer and phone behaviour:

1. `<section id="answer">`: the direct answer first, including the platform's own options, with a `<p class="sources">` naming each source and `Checked on <time datetime="YYYY-MM-DD">…</time>`. Only facts the source says; recheck them and the date when you edit.
2. `<section id="ghostype">`: the Ghostype way, a loop or screenshot of the real task, and one "Add to Chrome" in its `.final` block with the phone's line and "Copy link".
3. `<section id="faq">`: a short FAQ (3 to 6 questions).

Store links on an answer page are tagged `utm_source=<page slug>&utm_campaign=hub-pages&utm_content=<place>`: the page is the **Carrier**, `hub-pages` is the **Growth experiment** all answer pages share, and the place is `header` or `final`. Add each page to `ANSWER_PAGES` in `tests/helpers.js` (which also adds it to `tests/site.spec.js`'s checks) and give it its day in `live-from.json`. At most 2 new pages a week.

The converter on `/custom-gpts-retiring#converter` is its own **Growth experiment**, `converter` (ghostype-chrome #145: one experiment id each for the listing, the hub pages and the converter): its store link, in the `converter-import` claim, is tagged `utm_source=custom-gpts-retiring&utm_campaign=converter&utm_content=converter`, so the weekly Growth report counts the installs that come through the converter apart from the page's own. A visitor who arrives with a Carrier's tags keeps them on it too ("Carried tags").

### Which pages go live in which week

At most 2 new pages go live in any week (Monday to Sunday), so the site stays within Google's guidance on scaled content (ghostype-chrome #145). The pages are built and merged ahead of time; `live-from.json` gives each new page the day it goes live, and is the one source of the schedule:

| Live from | New pages | Ticket |
|---|---|---|
| Dec 4, 2026: as soon as the site PR merges (by Dec 9) | `/custom-gpts-retiring` (with its converter) and `/gems-moving-to-skills` | #148, #152, #154 |
| Dec 14, 2026 | `/save-prompts` (the "Save prompts in AI chats" hub) and `/save-prompts-claude` | #153 |
| Dec 21, 2026 | `/save-prompts-gemini` and `/save-prompts-chatgpt` | #153 |

Before its day a page is served but unpublished: `node scripts/live-from.js` leaves it out of `sitemap.xml`, puts `<meta name="robots" content="noindex">` in its head, and hides every other page's link to it. A link to a page in `live-from.json` sits in a **live block**, `<!-- live:<page> --> … <!-- /live:<page> -->`; while the page is not live, the script turns the block's content into an HTML comment, and back on its day. The script fails when a link to a page that is not live is outside its block, when a live block holds a comment, or when a week gets more than 2 new pages; `--today YYYY-MM-DD` writes the site for another day, and `--check` only compares. Its output is committed. The daily workflow (`.github/workflows/store-version.yml`, "The store-version check") also runs it every day and on each push to `main`, so a page goes live on its day, or as soon as it is merged once its day has come, with no one remembering. The kit check refuses a link to a page that is not live when the kit's window opens. `tests/live-from.spec.js` checks the site for fixed days (Dec 8, 14 and 21) and that the committed site is what the script writes for one day of the schedule.

The hub links to each chat's page and to the Gems page only once that page is live (`tests/save-prompts.spec.js` checks it on each day of the schedule). Each chat's page answers from that chat's own help pages (Claude Help Center, Gemini Apps Help, OpenAI Help Center); the Claude and Gemini pages show the Ghostype way only from store version 0.4.0, when Ghostype works there, so that part is one claim (`claude-way`, `gemini-way`). If a week slips, move the rest down a week in `live-from.json` rather than doubling up.

## Claims

Every statement the site's answer pages make about Ghostype, and what the Home page says about the sites it works on and the Dock (its title and description, hero line, hero Loop, "Works on" row and buttons benefit: the `home-*` claims), comes from one **claims list**, `claims/claims.json`, and each claim records the store version it needs:

```json
{ "id": "faq-sites", "needs": "0.3.3", "html": "<div><h3>Which chats does Ghostype work in?</h3><p>ChatGPT, on chatgpt.com, …</p></div>" },
{ "id": "faq-sites", "needs": "0.4.0", "html": "<div><h3>Which chats does Ghostype work in?</h3><p>ChatGPT, Gemini, Claude and Grok, …</p></div>" }
```

- `id`: what the claim is about. Several claims may share an id, one per version where the wording changes.
- `needs`: the lowest store version for which it is true.
- `html`: what the page shows.

`claims/store-version.json` holds the version the Chrome Web Store serves (`0.3.3` until 0.5.1 is live; ghostype-chrome #155's scheduled check updates it). A page holds claim blocks, `<!-- claim:<id> --><!-- /claim:<id> -->`, and `node scripts/claims.js` writes into each one the claim with that id needing the highest version not above the store's, or nothing when none is true yet. Its output is committed, so the claims are in the served HTML that search engines and AI answers read. After editing a claim, the store version or a block, run it and commit the pages; `node scripts/claims.js --check` (run by the site-checks workflow) fails when a page is out of date, and `--version 0.5.1` previews the pages for another version: it writes them to a temporary folder it names and leaves the site's pages as they are (`--version 0.5.1 --write` writes them in place; don't commit that). The script has no dependencies.

Any text about Ghostype in an answer page's `<main>` must sit inside a claim block (the phone's shared line aside); the tests check it, and check the page for a 0.3.3 store (ChatGPT only) and a 0.5.1 store (all four Supported sites) through `asStoreServes()` in `tests/helpers.js`. Other code reads the list through the script's exports (`claimFor(id, version)`, `text(claim)`, `storeVersion()`), for example a kit check. The Home page's tests check it the same way for a 0.3.3 store (ChatGPT only, no Dock, so no picture of the Dock: `home-buttons-picture` needs 0.5.0) and a 0.5.1 store; its layout tests look at it as a 0.5.1 store serves it. The Tutorial's text and its first Loop follow the claims the same way (`tutorial-*`: ChatGPT only and no Dock for a 0.3.3 store; its video is the Media's), and so does the extension's name in the privacy policy (`privacy-name`, with no version number to go stale).

### The store-version check

Nobody has to remember to switch the claims: `.github/workflows/store-version.yml` runs every day (and by hand from the Actions tab) on `main`. It runs `node scripts/store-version.js`, which reads the version in the Details of the store listing (`source` in `claims/store-version.json`, in English):

- **Same version**: nothing happens.
- **New version**: it writes the version and the date to `claims/store-version.json` and rewrites the pages' claim blocks with `scripts/claims.js`.
- **Unreadable** (the store is unreachable, errs, or its page no longer shows a version): the stored version and the pages stay as they are, the failure goes on the "Growth report" issue in aifuse99/ghostype-chrome, and the run fails, so GitHub tells the owner.

The same workflow then runs `node scripts/live-from.js` (also on each push to `main`; a push does not read the store). When either changed a file, it runs `node scripts/claims.js --check`, `node scripts/live-from.js --check` and `npm test`, and only if they pass commits to `main` as `github-actions[bot]` and asks GitHub Pages to publish. This mechanical commit keeps the site true (ghostype-chrome ADR 0008). Only after that push succeeded does it comment on the "Growth report" issue that the claims follow the new version; if the tests or the push failed, the comment says the new version is not published and the site still makes the old version's claims, and the run fails.

The comment needs the repository secret **`GHOSTYPE_CHROME_ISSUES_TOKEN`**: a token that may comment on issues in aifuse99/ghostype-chrome (a fine-grained token with that repository and "Issues: Read and write", or a classic token with `public_repo`). Without it the workflow writes the comment to its log and run summary instead, and still updates the site. The "Growth report" issue is the one ghostype-chrome's weekly Growth report creates; while there is none, the comment goes to the log too.

`tests/store-version.spec.js` runs the script in a copy of the site on recorded store pages (`tests/fixtures/store/`: `0.3.3.html`, recorded 2026-12-04 and cut down to its Details; `0.5.1.html`, the same with the version changed; `no-version.html`) and on an unreachable address, never the real store. If the store changes its page and the check starts failing, record the new page there and fix `versionOnPage()`.

## Pause

A file named `PAUSE` at the root of this repository (any content; commit it to `main`) stops everything here that reaches the outside (ghostype-chrome ADR 0008, hard limits): the scheduled workflow reads, commits and comments nothing; `node scripts/kits.js issue` makes no kit issue, and `node scripts/directories.js issue` and `brief` make no approval issue and no muse.ai brief. Each refuses with "Paused" and exits 1. The checks (`--check`) still run, since they make nothing. Delete the file to resume. `tests/pause.spec.js` checks it.

## Kits

A **kit** is what the owner posts for a launch (ghostype-chrome #145, ADR 0008): one folder per Growth experiment under `kits/`, for example `kits/launch-converter/`, holding `kit.json` and one file per place. Agents prepare kits; the owner posts each place themself, from their own account, and records the post's link on the kit's GitHub issue. Nothing in this repository posts anywhere.

`kit.json`: `experiment` (the Growth experiment id, the folder's name, and every link's `utm_campaign`: `launch-<name>` for a launch kit), `title` (the issue's title), `window` (`from`, `to`) or `needs` (the store version the kit waits for, for example `0.5.1`: see "A kit that waits"), `littleHistory` (optional, `wait`: see below), `landing` (optional: every link to Ghostype must lead to this page, for example the retirement page rather than the store), `summary`, and `places` (the place files, in order, by Carrier).

`<carrier>.json`, one per place:

| Field | Holds |
|---|---|
| `carrier` | the place's Carrier, the file's name and every link's `utm_source`, for example `hn-converter`, `reddit-openai`. Each place has its own, across all kits |
| `place`, `site`, `form` | its name (`r/OpenAI`), its site (`hacker-news`, `product-hunt`, `reddit`, `quora` or `other`), and `post` or `comment` |
| `account` | which of the owner's accounts it needs (`reddit`, `hackerNews`, `productHunt`, `quora`), if any |
| `where` | `url` and `how` to post there |
| `when` | the best time to post (`text`), `why`, and its `sources` |
| `rules` | the place's rules as `checked` on a date: a `list` of `{ rule, source }` |
| `disclosure` | the words that say the owner made Ghostype |
| `post` | the written text, `{ title?, body }`; its body includes the `disclosure`. Never in a Hacker News kit or a Product Hunt comment kit |
| `facts` | facts for the owner to write from (all a Hacker News or Product Hunt kit holds besides a launch's listing) |
| `listing` | a Product Hunt launch only (`site` `product-hunt`, `form` `post`): the launch form's `name` (up to 40 characters), `tagline` (60), `description` (500), `tags` (1 to 3), `url` (the product link, tagged), `thumbnail` and `gallery` (`{ file, caption }`, files of ghostype-chrome's store-assets pipeline, `store-assets/…`), `galleryRef`, `video` |
| `checklist`, `links` | what to do, and the tagged links (`{ label, url }`) |

Any statement about Ghostype in `post`, `listing` or `facts` is a claim from the claims list: `{{claim:<id>}}` is the claim's words for the store's version (`text(claimFor(id, version))`); `{{claim:<id>@<version>}}` pins one wording, which is true only while it is the store's. Claims written for kits have ids starting `kit-`.

**The kit check**, `scripts/kits.js` (no dependencies; exports `loadKit(dir)`, `listKits()`, `checkKit(kit, { version, claims })`, `checkKits(kits, options)`, `waitingKits(kits, { version })`, `launchWindow(since)`, `renderIssue(kit, { version, checked, accounts })`): a kit fails when a link to Ghostype (`docs.ghostype.ca`, the store) is not tagged `utm_source=<carrier>&utm_campaign=<experiment>` or leaves its `landing`; when a claim is unknown or not true for the store's version; when a place has no disclosure or its post does not include it; when a Hacker News or Product Hunt kit holds written text (both sites forbid AI-written text; a Product Hunt launch holds its listing and the maker comment's facts); when a Product Hunt launch's listing breaks the form's limits or its gallery images are not the store-assets pipeline's; when a kit needs a later store version than the store serves; when a place lacks where, when, its sources or its dated rules; when a link leads to a page that is not live yet (`live-from.json`) on the day the kit's window opens (today, for a kit that waits for a store version); when the text names what Ghostype does in some versions only outside a claim: a Supported site other than ChatGPT (Gemini, Claude, Grok; "Claude Code" is a tool, not the site), the Dock, Undo or Skills ("Agent Skills", the file format, is fine), which go stale when the store's version changes, so they go in a `{{claim:…}}` (in a thread answer, only the sentences naming Ghostype are read); or when two places share a Carrier. Links to sources (OpenAI's help pages, the sites' rules) need no tag. `tests/kits.spec.js` runs it on every kit for the store's version, and on one bad fixture per rule (`tests/fixtures/kits/`). `node scripts/kits.js --check` runs it by hand. What it shares with `scripts/directories.js` (the hosts that lead to Ghostype and their tag, claim references, the Posted line, the versioned words and `PAUSE`) is in `scripts/growth.js`.

**The kit's issue**: `node scripts/kits.js issue kits/<experiment> --accounts <path to ghostype-chrome>/growth/community-accounts.json` prints the issue body: per place, where, when, the rules with their sources and date, the post (or, for Hacker News, the facts with "write every word yourself"), the checklist, the tagged links, and a prefilled line for the weekly Growth report:

```
Posted: <paste the link here> (utm_source=reddit-openai, utm_campaign=launch-converter)
```

The owner comments that line with the post's link pasted in. The accounts file is the owner's record from ghostype-chrome's setup guide (#151); it is private, so it is passed in, never copied here. A Reddit place is dropped, with the reason, when the Reddit account has little history (none, never posted or commented, karma under 100, or under a month old); with no record, the Reddit places stay with a warning to check the account first. A kit that fails the kit check gets no issue.

**A kit that waits** for a store version (`"needs": "0.5.1"`, for example `kits/launch-extension/`) fails the kit check, and gets no issue, while the store serves an earlier version; its claims usually need that version too. `node scripts/kits.js --check` and the tests check it as for the version it needs and print it as waiting, so its words stay checked. Once the store serves it, its window is the first full week, Monday to Sunday, after `checked` in `claims/store-version.json` (the store-version check writes the day it saw the new version) and after the day the issue is made, never touching Dec 21–Jan 4 (`launchWindow`). With `"littleHistory": "wait"`, a Reddit account with little history keeps the Reddit places: the issue suggests about two weeks of ordinary participation first and starts the window after it, instead of dropping them.

`kits/launch-extension/` lands on the store listing, not the Home page: one click from a post to Add to Chrome (the growth research found a Product Hunt launch linked to a homepage got 3 installs from 539 visitors), and the store's analytics count each Carrier's installs directly. The Home page carries the tags on to its store links, but adds a step.

**Thread answers** (ghostype-chrome #159): every Monday a job on the owner's Mac (ghostype-chrome `scripts/growth/thread-answers.js`) drafts up to 5 answers to public threads asking how to save, reuse or move prompts, as one kit per week in a scratch checkout of this repository: `kits/thread-answers/<YYYY-MM-DD>/` (gitignored, never committed). `kit.json`'s `experiment` is `thread-answers` and its `window` runs from the Monday to the day the answers expire, 7 days later. Each answer is a place with `form: "comment"`, one Carrier (`utm_source`) per answer, and three more fields: `thread` (`url`, `title`, `date` asked), and in `rules`, `promotion` (`allowed` or `disclosed`), `aiText` (`allowed` or `not stated`) and `disclosedAnswers` (the community's rule on an answer that discloses its maker's tool, in a sentence). On top of the kit check, an answer fails when the community bans promotion or AI-written text (`banned`), when its thread was asked more than 14 days before the week, when it names Ghostype more or less than once besides its disclosure (claims worded for the store's version), or when fewer than 40 words of help come before it names Ghostype. Its issue section adds the thread's link and date, the rule on disclosed answers and the expiry date. `node scripts/kits.js --check <kit folder> --json` prints each place's problems by Carrier (`[]` when it passes); the job drops the failing answers before it renders the issue.

## Directories

Ghostype is listed where people compare prompt tools (ghostype-chrome #160, Growth experiment `directories`): only directories and "best prompt extensions" articles that invite submissions through their own form, for free. No email, no direct messages, no paid listings, no link trades.

- `directories/directories.json`: the list. `included`: per directory its `id` (its Carrier, every link's `utm_source`), `name`, `form` (its own submission form), `cost` (`free`), `login` (the form needs the owner signed in), `submitter` (`muse`, or `owner` with `submitterWhy` when the site asks for a human), `checked` and its `rules` (`{ rule, source }`). `excluded`: every other site checked, with `why`, the date and sources (paid, no form, contact or email only, a backlink required, AI-written text refused).
- `directories/<carrier>.json`: the entry. `needs` (the store version it waits for: `0.5.1`; until the store serves it, nothing is submitted), `fields` (`{ label, value }` per form field, in the form's words; `max` for the site's limit, `noLinks` or `untagged` citing the site's rule, `file` for an upload such as the icon), `checklist`. Statements about Ghostype are claims (`{{claim:<id>}}`, ids `dir-`); the owner's own values are `{{owner:email}}`, given only at hand-off, never stored here.

`scripts/directories.js` (no dependencies; `tests/directories.spec.js`, fixtures in `tests/fixtures/directories/`):

- `node scripts/directories.js --check`: the list and every entry keep the rules: a free, dated, sourced form per directory; every link to Ghostype tagged `utm_source=<carrier>&utm_campaign=directories` (except a field the site's rule wants untagged); no link where the site allows none; within the site's limits; claims true for the version the entry needs; a Carrier no kit uses. It prints which entries wait for the store.
- `node scripts/directories.js issue <carrier>`: the owner's approval issue (title and body), to open in ghostype-chrome. The owner approves by commenting the prefilled line `Listing: approved (utm_source=<carrier>, utm_campaign=directories)`.
- `node scripts/directories.js brief <carrier> --comments <comments.json> --owner <owner.json>`: the muse.ai brief (the `muse-delegate` hand-off: fill exactly these values, don't submit, answer with JSON), only when the store serves the version the entry needs, the directory is submitted by muse.ai, and the latest trusted line on the issue is `approved` (`gh api repos/aifuse99/ghostype-chrome/issues/<n>/comments > comments.json`). `mode` is `logged-in` (the Muse Chrome extension, in the owner's session) or `public` (a muse.ai side chat). The agent compares what muse.ai filled with the brief (`filledDifferences`) before sending `submit`.
- `node scripts/directories.js record <carrier> --muse <answer.json>`: the status line to comment on the issue from muse.ai's answer.

**Status lines**, commented on the entry's issue by the owner, a member or a collaborator (others don't count; the latest wins), read by the weekly Growth report:

```
Listing: approved (utm_source=alternativeto, utm_campaign=directories)
Listing: submitted (utm_source=alternativeto, utm_campaign=directories) — <muse.ai's confirmation>
Listing: blocked (utm_source=alternativeto, utm_campaign=directories) — <why>
Listing: listed https://alternativeto.net/software/ghostype/about/ (utm_source=alternativeto, utm_campaign=directories)
Listing: rejected (utm_source=alternativeto, utm_campaign=directories) — <why>
Posted: https://alternativeto.net/software/ghostype/about/ (utm_source=alternativeto, utm_campaign=directories)
```

A listing that goes live also gets the Posted line, which the report already reads for Attributed installs.

## The Media record and its markers

`assets/media.json` is a copy of ghostype-chrome's Media record (`store-assets/video/media.json`): the Promo's and the Tutorial's YouTube IDs, lengths and Chapters, the Loop files and the step images. After a re-render or a re-upload, one run in ghostype-chrome updates this site:

```sh
cd tests/e2e && npm run media -- --step website --site <path to this checkout>
```

It copies the record, the video thumbnails, and the Loops, posters and step images it has made into `assets/`, and rewrites only the content between these markers:

| Marker | Page | Holds |
|---|---|---|
| `<!-- media:promo-player -->` … `<!-- /media:promo-player -->` | `index.html` | the Promo player, its "41-second" heading and its length label |
| `<!-- media:tutorial-player -->` … `<!-- /media:tutorial-player -->` | `tutorial.html` | the Tutorial player and its length label |
| `<!-- media:tutorial-chapters -->` … `<!-- /media:tutorial-chapters -->` | `tutorial.html` | the Chapter list |
| `<!-- media:tutorial-step-<id> -->` … `<!-- /media:tutorial-step-<id> -->` | `tutorial.html` | each Chapter step's time (`.chapter-time`) and heading, so they are in the served HTML without JavaScript; one block per Chapter id |

Edit text inside a marked block in ghostype-chrome (`tests/e2e/store/website.js`), not here: the next run would undo it. A missing marker makes the run fail before it writes anything; a second run changes nothing. The tests read `assets/media.json` instead of repeating IDs and Chapters, so a run needs no test edits.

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

Do not edit it by hand: it is a marked block that ghostype-chrome writes (see "The Media record and its markers").

Each step is an `<article class="chapter" data-chapter="<id>">` and holds the site-side part: the step text (`.chapter-text`, at most 25 words) and its picture (`.chapter-picture`). Its time and heading are already in the HTML, in the step's `media:tutorial-step-<id>` block (written from the Media record, so visitors without JavaScript and search engines see them). `assets/chapters.js` joins the steps to the list by id, sets each step's anchor, heading and time again from the list, and fills in its "▶ Watch this part" link (which plays the Tutorial from that Chapter). Opening `/tutorial#<id>` scrolls to the step and makes the player start at that Chapter. Adding a Chapter means adding both a list entry and a step with the same id; a mismatch is logged in the browser console and fails the tests.

Step screenshots (on the Tutorial and the home page's three steps) are crops of real captures. Each `<img>` carries `data-text-px`: the size of its UI text in image pixels. The tests use it to check the text shows at 10 CSS px or more on desktop and phone, so crop tightly: at most about 1000 image pixels wide for a 2x capture with 13 px text (see Silent loops for the sources).

## The Walkthrough (`/exemple` and `/example`)

The **Walkthrough** shows one real ChatGPT conversation that applies the six Default quickprompts, `/s1-explore` to `/s6-implement`, in order, to one task: turning the talk's deck into a one-page summary. The talk's closing QR code opens it. `exemple.html` (French, the primary page, served at `/exemple`) and `example.html` (English, a faithful translation, at `/example`) have the same structure and link to each other; edit both together. The home and Tutorial pages link to `/example` ("See an example").

- **Top:** the headline, the `loop-tab` silent loop (a Trigger turning into the full request), then one line listing the decisions the AI would otherwise have made silently (from the step-2 questions).
- **Steps:** each `.walk-step` holds its name and Trigger chip (`.trigger`), a 1–2 line summary (`.gist`), the "Vous décidez" / "You decide" callout (`.decide`), and ChatGPT's full answer, folded in `<details class="answer">`.
- **Pitch:** free, Chrome, the six steps preinstalled, every ChatGPT plan, answers in your language. ChatGPT's own Skills come only with the Business, Enterprise, Healthcare and Edu plans ([OpenAI Help: Skills in ChatGPT](https://help.openai.com/en/articles/20001066-skills-in-chatgpt)); recheck that before changing the line.
- **One install button:** the page's only store link, `…?utm_source=talk&utm_campaign=fr` (or `en`), so the Chrome Web Store dashboard counts installs from the talk. The header is the shared one without its "Add to Chrome" button.
- **Content:** one complete, real ChatGPT run (ticket #95, 2026-12-03, signed out, Ghostype 0.3.3), kept word for word in [`runs/2026-12-03-walkthrough-fr.md`](runs/2026-12-03-walkthrough-fr.md) with how it was made. Every step is `data-source="run"`. Its "You decide" callout is the answer typed before the next Trigger (step 6: what the reader checks), and its folded answer quotes verbatim excerpts. The English page translates them. A `<p class="run-note">` above the steps says it's a real conversation quoted in excerpts and links to the transcript. Never put invented ChatGPT output on these pages. To replace the run, save the new transcript under `runs/` and update both pages, the link and the `WALKTHROUGHS` entries in `tests/helpers.js`.
- The French page uses no-break spaces inside « » and before : ; ? so a line never starts with punctuation, in its text, `<title>` and attributes (a test checks the whole page). The shared header and footer stay in English and carry `lang="en"` there.
- `assets/loops.js` labels the loop's pause button in French on pages with `<html lang="fr">`.

## Silent loops

The home page's hero, the Tutorial's motion steps (what it does, hotkey, Undo) and the Walkthroughs show short muted loops of the real gesture instead of a screenshot. Each is a `<figure class="loop">` holding a `<video muted loop playsinline preload="none">` with an AV1 source first, an H.264 fallback, a poster (the loop's last frame, so the still shows the result) and a `.loop-toggle` pause button; see the comment at the top of `assets/loops.js`. A loop plays while it is on screen. Visitors who prefer reduced motion see only the poster, and nothing downloads until they press play. `data-text-px` works as for screenshots, measured against the video's `width`.

The loops and step pictures are cut from captures made at a narrow window, so the whole message box or panel fits at a size that stays readable on a 390 px phone. chatgpt.com is captured signed out, at 540×860 CSS px at 2x (its message box then spans the frame); the popup at 800×600 at 2x, and at a 500 px wide window for the editor and the Marketplace (their dialogs take 90% of the window). The capture scripts reuse ghostype-chrome's `tests/e2e/store` helpers (`launch`, `showcaseQuickprompts`, `CURSOR`, `KEYCAPS`, `pressOption`), recording with Playwright screenshots at 2x.

| Picture | Used on | Source and cut |
| --- | --- | --- |
| `loop-sites` | home hero, Tutorial `#what` | the 4-site hero Loop: `/rew` typed, then <kbd>Tab</kbd>, the full `/rewrite` prompt held about 1 s, on ChatGPT, then Gemini, Claude and Grok, each captioned with its site's name (about 12 s, 1080×640). Made only by ghostype-chrome's `npm run media -- --step loops` (`--loop loop-sites` for it alone), named `loop-sites` in the Media record |
| `loop-tab` | the Walkthroughs | chatgpt.com, `/rew` typed, then <kbd>Tab</kbd>: 1.1–7.7 s, crop 1080×540+0+520 |
| `loop-hotkey` | `#triggers` | chatgpt.com, the ⌥ R hotkey shown as keycaps: 0.8–6.5 s, crop 1080×542+0+506 |
| `loop-undo` | `#organise` | the popup: delete /reply-email, then Undo above the list. Two bands stacked: the toolbar's buttons (crop 676×84+870+162, padded white on the left to 1014) over the first two rows (crop 1014×236+76+390). The popup's title (its old name) and the toast sit above the bands, so they are not shown. |
| `tutorial-create.png` | `#create` | the editor at a 500 px window, its top 900×580 |
| `step-trigger.png` | home step 1 | chatgpt.com with `/rew` and its grey suggestion, crop 792×528+20+610 |
| `step-buttons.png` | home step 2 | chatgpt.com: the Dock's List beside the message box (ghostype-chrome `npm run media -- --step images`, 0.5.0) |
| `step-skills.png` | home step 3 | the Marketplace at a 500 px window, crop 780×520+110+556 |

Never show the word "QuickPrompt" (the popup's old title and button labels): crop it out.

To re-cut one (no audio, 30 fps, fast start):

```sh
VF="crop=W:H:X:Y,format=yuv420p"   # add ,tpad=stop_mode=clone:stop_duration=S to hold the last frame
ffmpeg -ss START -t LENGTH -i SOURCE -an -vf "$VF" -r 30 -c:v libsvtav1 -preset 3 -crf 34 -g 300 -movflags +faststart assets/NAME.av1.mp4
ffmpeg -ss START -t LENGTH -i SOURCE -an -vf "$VF" -r 30 -c:v libx264 -preset veryslow -crf 25 -profile:v high -tune animation -g 300 -movflags +faststart assets/NAME.mp4
ffmpeg -sseof -0.1 -i assets/NAME.mp4 -frames:v 1 -update 1 poster.png && cwebp -q 82 -m 6 poster.png -o assets/NAME.webp
```

Budgets (checked by `tests/loops.spec.js`): each loop file at most 400 KB, each poster at most 60 KB, and the home page fetches one encoding of one loop.

## Tests

Playwright checks the rendered pages in Chromium, at desktop (1280 px) and phone sizes. They cover the single "Add to Chrome" call to action and its install tags (`utm_source=site`, the page's `utm_campaign` and the place's `utm_content`; the Walkthroughs' talk tag) and the Carrier's tags carried onto them, the phone's "Copy link" button and computer line standing in for the install buttons (and copying the address, sending nothing), the word budgets, the Tutorial's Chapter steps, anchors and "Watch this part" links, no Google or YouTube request before play, the player, wording and keycaps, the shared header and footer, and layout.

```sh
npm ci
npx playwright install chromium   # first time only
npm test
```

- `tests/serve.js` serves the folder the way GitHub Pages does (`/tutorial` serves `tutorial.html`, `/exemple` serves `exemple.html`). Run `npm run serve` to browse it at http://localhost:4173.
- `playwright.config.js` starts that server and defines the desktop and phone projects. It reuses a server already on port 4173; to test two checkouts at once, give one its own port: `SITE_PORT=4174 npm test`.
- `tests/sitemap.spec.js` checks that `sitemap.xml` lists every page that is live (no `noindex`), with `sitePages()` in `scripts/live-from.js`, the one definition of a page, and that `robots.txt` points to it; `tests/live-from.spec.js` checks which pages are live on which day; `tests/custom-gpts-retiring.spec.js` checks the first answer page and its claims; `tests/converter.spec.js` checks the converter. Its sample Skill, `tests/fixtures/converter/SKILL.md`, is a byte-for-byte copy of ghostype-chrome's `tests/e2e/fixtures/converter/SKILL.md`, which the extension's test imports through Import from a file: change both together.
- `tests/site.spec.js` holds checks for every page (the call to action, no Google request before play, wording, keycaps, header and footer, glossary terms, width); add new pages to its `PAGES` list. Page-specific checks go in their own `tests/<page>.spec.js` (`home`, `tutorial`, `privacy`, `walkthrough`). The shared parts have theirs: `tests/player.spec.js` (the video player) and `tests/loops.spec.js` (the silent loops, and that the hero places play the 4-site hero Loop).
- `tests/helpers.js` holds the few helpers the specs share: the store `LISTING` address, `SUPPORTED_SITES` (the four site names), `PHONE` (the phone's line and "Copy link" wording), `HERO_PLACES` (where the 4-site hero Loop plays), `WALKTHROUGHS` (the Walkthrough pages and their per-language wording, the one list of them), the word counter, `offline()` (blocks and records requests that leave localhost), `shownTextPx()` (the legibility maths for `data-text-px`) and `currentTime()`.
- `.github/workflows/site-checks.yml` runs the tests on every push and pull request.

`package.json` holds development tools only; the site never loads anything from `node_modules`.
