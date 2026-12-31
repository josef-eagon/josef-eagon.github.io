# Josef's portfolio site

A tiny website that looks like an old green-screen computer terminal.
It's plain HTML, CSS, and a folder of fable text files. No frameworks, no installs.

To look at it on your computer, either:

- double-click `index.html` to open it in your browser, or
- in a terminal, go to this folder and run `python3 -m http.server`, then visit http://localhost:8000

## What's in the folder

```
site/
├── index.html          ← the home page
├── style.css           ← ALL the styling: colors, font, scanlines, glow
├── script.js           ← optional effects (typing on the home page, video motion setting)
├── build.py            ← the script that turns fable text into web pages
├── tools/              ← publishing and privacy scripts (not shown on the website)
├── fables/             ← the fables themselves (this is what you edit)
│   ├── a-man-and-his-horse.txt
│   └── ...
├── media/              ← pictures and videos (fable clips, and photos/)
│   └── photos/         ← the photo files used on the Photos page
├── stories/            ← web pages built from fables/  (don't edit these by hand)
├── photos/
│   ├── cards/          ← one text file per photo (this is what you edit)
│   └── index.html      ← the photo grid (built by build.py; don't edit by hand)
├── apps/
│   ├── apps.txt        ← the list of apps (this is what you edit)
│   └── index.html      ← the Apps page (built by build.py; don't edit by hand)
└── README.md           ← this file
```

## The 3 things you need to know

1. **The fables live in `fables/` as plain text.** Each file is one fable. That's the "source of truth" — if the website and the text file ever disagree, trust the text file and run the build script again.
2. **`build.py` makes the web pages.** After you change a fable or a photo card, run it once, then refresh your browser.
3. **`style.css` is the look.** Every page uses this one file, so a change here restyles the whole site.

Anything between `<!--` and `-->` in HTML (or `/*` and `*/` in CSS) is a note to yourself; browsers ignore it.

The green command prompts (like `josef@portfolio:~$ ls`) are just decoration. Clickable things on the pages — "Stories", "Photos", the fable titles, "← Home" — are written in plain English.

## How to edit a fable

1. Open the matching file in the `fables` folder. For example, `fables/a-man-and-his-horse.txt`.
2. Change whatever you want. Keep the header lines at the top, then the `---` divider, then the story.
3. Save the file.
4. In a terminal, go to this `site` folder and run:

   ```
   python3 build.py
   ```

5. Refresh your browser. That's the whole update.

A fable file looks like this:

```
title: The Fox and the Grapes
date: 2026-06-30
x: https://x.com/josefeagon/status/2072002262151659606
order: 01
---
A Fox stopped to behold grapes high up on a vine.

...the rest of the fable...

— — — — —

oho! a short afterword, if there is one
```

- `title` is the heading on the page. You can write it naturally; the site shows it in title case (major words capitalized, small words like "a", "and", and "the" left lowercase unless they're the first word).
- `date` is when this version was posted, as YYYY-MM-DD (year-month-day).
- `x` is the link to the original post on X. It's kept for your records and isn't shown on the page (see `SHOW_X_LINKS` below). You can leave this line out if there isn't one.
- `order` is just a number to remember the original sequence (01, 02, 03…). It is not shown on the site; it is only used if you switch the stories list back to “newest first” (see the toggles below).
- Everything below `---` is the fable, copied exactly, including line breaks and the `— — — — —` coda divider if there is one. Typos and all — the site won't "correct" anything.

## Dates and the order of the list

Near the top of `build.py` there are three easy settings. Change one, save the file, then run `python3 build.py`.

- `SHOW_DATES = False` hides the dates on the stories list and on each fable page. The dates stay in the fable files, so nothing is lost. To show them again, change it to `True` and rebuild.
- `SHOW_X_LINKS = False` hides the "original post on X" link on each fable page. The links stay in the fable files. To show them again, change it to `True` and rebuild.
- `SORT = "alpha"` lists the fables A to Z by title, ignoring a leading “The”, “A”, or “An” (so “The Fox and the Grapes” sits with the F’s, like a library catalogue). To go back to newest-first, change it to `SORT = "newest"`.

## How to add a picture or video

Some fables have a short clip or a picture, shown between the title and the story.

A fable with one also gets a small card icon after its title in the stories list. That happens by itself when you add the `media:` line.

1. Put the file in the `media/` folder. Use a simple name, like `a-man-and-his-horse.mp4` or `the-fox-and-the-grapes.jpg`. Pictures can be `.jpg`, `.png`, or `.webp`. Videos should be `.mp4`.
2. Open the fable's `.txt` file and add a `media:` line in the header, naming that file:

   ```
   title: A Man and His Horse
   date: 2026-12-04
   x: https://x.com/josefeagon/status/1844381767911997587
   order: 14
   media: a-man-and-his-horse.mp4
   ---
   ```

3. For a video, you can also drop a still image with the same name (for example `a-man-and-his-horse.jpg`) into `media/`. That's the "poster" — the frame people see before the clip plays.
4. Run `python3 build.py` from this folder, then refresh your browser.

If a fable has no `media:` line, its page looks like a regular story — no empty box. To take a picture or video off a page, delete the `media:` line (and the file from `media/` if you like) and run `python3 build.py` again.

Videos play on their own, silently, and loop like a short clip. If someone has "reduce motion" turned on in their device settings, the clip won't autoplay; they'll get play controls instead.

## How to add a new fable

1. In the `fables` folder, copy an existing file and rename the copy. Use lowercase and dashes, like `the-crow-and-the-pitcher.txt`.
2. Open the copy and change the `title`, `date`, `x` link, and `order` (use the next number, for example 68). Then replace the story text below the `---` line. Add a `media:` line if you have a picture or video for it.
3. Run `python3 build.py` from this folder.
4. Refresh your browser. The new fable will show up on the stories list automatically.

To take a fable off the site, move its `.txt` file out of `fables/` (or delete it) and run `python3 build.py` again.

## How to add a photo (or write on the back)

Each photo is a little card. The front is the picture; click or tap it and it flips over to show whatever you write.

A card file looks like this (`photos/cards/beach-cove.txt`):

```
title: Beach Cove
image: beach-cove.jpg
order: 01
---
The text on the back of the card goes here.

You can use more than one paragraph.
```

- `title` is the short name on the back of the card (and the label for the picture).
- `image` is the picture's filename in the `media/photos/` folder.
- `order` is a number that sets the order on the page, smallest first (01, then 02, then 03…). To rearrange photos, change these numbers and rebuild.
- `focus` is optional. If a picture looks cropped oddly in the square card, add a line like `focus: center 30%` (that's CSS object-position: how the photo is framed inside the square). Most photos don't need this.
- Everything below `---` is the writing on the back. If you leave it blank, the back will say “(words coming soon)” until you add some.

**To add a new photo:**

1. Put the picture file in `media/photos/`. Use a simple lowercase name with dashes, like `beach-cove.jpg`.
2. In `photos/cards/`, copy an existing `.txt` file and rename the copy to match, like `beach-cove.txt`.
3. Open the copy and change the `title`, `image` filename, and `order` (use the next number). Type the back-of-card text under the `---` line, or leave that part empty for now.
4. Run `python3 build.py` from this folder, then refresh your browser.

**To change the writing on a card:** open its `.txt` file in `photos/cards/`, edit the text below `---`, save, and run `python3 build.py` again.

**To take a photo off the page:** move (or delete) its `.txt` file from `photos/cards/` and run `python3 build.py`. You can leave the picture in `media/photos/` or remove it too.

On github.com you can edit a card file with the pencil icon, commit the change, and the live site will rebuild itself in about a minute — same as with fables.

## The home page

- The introduction under `whoami` on the home page lives in `index.html`. You can rewrite it there any time. No need to run `build.py` for that — the home page is just that one file.
- The blog isn't linked yet. We can add it later; it'll be a short job.

## Changing the look

- **Green → amber:** open `style.css`; at the very top there are two color lines for green and two (commented out) for amber. Swap which pair is commented out.
- **Turn off the flicker / blinking:** they already switch off automatically for anyone whose device is set to "reduce motion". To remove them for everyone, delete the `animation:` lines in `style.css`.
- **Font:** the retro font is "VT323", loaded from Google Fonts in each page's `<head>`. If you open the site without internet (or from a saved file), it falls back to a normal monospace font.

## The live website

The site is online at **https://josef-eagon.github.io/**

The files live in the GitHub repository https://github.com/josef-eagon/josef-eagon.github.io

## How updates go live

You don't have to run anything on your computer to update the live site.

1. Open the file you want to change, for example a fable in the `fables/` folder. You can do that on github.com: go to the repository, click the file, then click the pencil icon to edit it. (You can also send the change to the bot and ask it to update the file for you.)
2. Save the change (GitHub calls this a commit).
3. The site rebuilds itself. In about a minute, refresh https://josef-eagon.github.io/ and you should see the update.

The stories pages are built automatically from the files in `fables/`, and the Photos page is built from `photos/cards/` and `media/photos/`. You don't need to edit anything in `stories/` or `photos/index.html`, or run `python3 build.py`, for a change to go live — that's only for previewing on your own computer.

### Which files visitors get

`python3 build.py` builds the pages, and `python3 tools/assemble.py` then copies the public files into `_site/`. GitHub runs both steps automatically. `_site/` is not saved in Git, and every assembly recreates it, so deleted pages don't linger.

The assembly includes every file except:

- Git and GitHub files (`.git/`, `.github/`, `.gitignore`), other hidden files (the empty `.nojekyll` file is the exception), and `_site/` itself.
- Source material: `fables/`, `photos/cards/`, `collectibles/pokemon/graded/`, other `.txt` source files, and README files.
- Building and maintenance files: `build.py`, `tools/`, caches, and files Git ignores (except the pages `build.py` generates).

Folders inside `apps/` are copied whole, including the apps' own README and license files, which were already public. The Apps page's source list, `apps/apps.txt`, stays out.

To add a new section, create a folder with an `index.html` file and link to it. Everything in that folder that isn't excluded above will be published, so keep private files outside this repository. If you later make `build.py` generate another page and add that page to `.gitignore`, add it to `GENERATED_FILES` in `tools/assemble.py` too, so it still gets published.

### Publishing from the bot's computer

Only publish after Josef has approved the change.

```sh
tools/publish.sh --dry-run          # build and check; don't commit or push
tools/publish.sh "Describe the change"
tools/publish.sh status             # check GitHub Actions once
```

The publish command:

1. Builds the pages and assembles `_site/`.
2. Checks for private information in the repository files, the published files, and the commit message.
3. Serves `_site/` on a free local port and checks that the main pages open.
4. Shows a summary of the changes, commits, and pushes to `main`.
5. Prints the GitHub Actions run number and exits without waiting for the site to go live.

It publishes **all** current changes, including new and deleted files. Put several related changes into one publish. If a check fails before the commit, nothing is committed or pushed, and the staging area is restored to how it was. The script never force-pushes.

If GitHub is slow, use `tools/publish.sh status` to check once in a while. If a commit was made but the push failed, `tools/publish.sh push` runs the checks again and retries the push (only for an approved commit).

### Privacy checks

The local privacy check reads the private list from outside the repository, by default `/workspace/portfolio-site/incoming-cards/`:

- `cert-map.txt` and `psa-certs.json`: every 7–10 digit number is treated as private.
- `private-strings.txt`: other private words or phrases, one per line.

Set `SITE_PRIVACY_DIR` to use a different folder outside the repository. If any of these files is missing or unreadable, the check stops. Errors say where a problem was found without repeating the private value.

Git runs this check automatically before each commit and on each commit message, and again before a push. On a new copy of the repository, install those hooks once:

```sh
python3 tools/install-hooks.py
```

To run the check yourself on staged files:

```sh
python3 tools/privacy-check.py --staged
```

GitHub also runs `tools/public-check.py` before deploying. It doesn't have or need the private list: it fails if any text file in the published `collectibles/` folder contains 8 or more digits in a row. Still check card photos yourself; these scripts can't recognize numbers drawn inside a picture.

## Collectibles (Pokémon cards)

The Collectibles page lives in `collectibles/`. `python3 build.py` creates `collectibles/index.html` and `collectibles/pokemon/index.html`. Don't edit those two by hand.

### Graded cards

Each graded card has one small file in `collectibles/pokemon/graded/`, named with a short nickname, for example `magmar-fossil.txt`. Don't use the PSA cert number in file names or anywhere else: this repo is public.

```
order: 01
name: Charizard
year: 1999
set: Base Set
number: 4
variety: Holo
grade: 9
image: magmar-fossil.jpg
---
An optional sentence about the card goes here.
```

- Any line you leave blank is simply not shown. A card with no `name:` shows "Card details coming soon".
- `image:` is a filename in `media/cards/`. Leave it blank and the card shows a "photo coming soon" box.
- `order` is the Pokémon's National Pokédex number with 3 digits (Charizard `006`, Raticate `020`, Mew `151`). Cards show in Pokédex order. Keep `151.txt` in Pokédex order too.
- On the page, each slab is a flip card like the photos: the front is the slab picture, and clicking or tapping it flips it to show these details plus any note you wrote under `---`.
- Cert numbers are deliberately not shown or stored here. Blur the cert number and barcode on the slab photo before adding it to `media/cards/`.

### The original 151

List the cards you own in `collectibles/pokemon/151.txt`, one per line: the Pokémon's name, then the set if you know it.

```
Charizard, Base Set
Pikachu, Jungle
```

Lines starting with `#` are notes and don't appear on the site. The page shows how many *different* Pokémon you have, like `2/151`. It uses the name before the comma and ignores extras like "Radiant", "Misty's", "ex", or "Holo", so "Mew ex" and "Mew" count as one Pokémon. Listing a second Charizard card won't raise the count. While the list is empty, it shows a friendly "just getting started" note.

### Adding another kind of collectible later

Add a line to the list in `collectibles_page()` in `build.py`, next to "Pokémon Cards".

## Contact page

The Contact page is built from `contact/contact.txt`. Each line is one way to reach you, written as `what people see | the link`:

```
Josef on X (@josefeagon) | https://x.com/josefeagon
More ways to reach me coming soon.
```

A line without a `|` shows as a small note. Lines starting with `#` are notes to yourself. Run `python3 build.py` after editing. (There's deliberately no email address on the site for now.)

## Apps page

The Apps page is where links to the apps and games you build will go. It's built from `apps/apps.txt`. Each line is one app, written as the name, the link, and a one-line description, separated by `|`:

```
Oregon Trail | oregon-trail/index.html | A journey west, with a few detours.
```

**To add an app:**

1. Open `apps/apps.txt`.
2. Add a new line at the bottom, like the example above. The order of the lines is the order on the page.
3. The link can be a full web address (starting with `https://`) or a folder on this site, like `oregon-trail/index.html`, if the app lives here.
4. The description is optional. You can stop after the link if you don't want one.
5. Save, then run `python3 build.py` from this folder, and refresh your browser. (On github.com, just edit the file with the pencil icon and commit; the live site rebuilds itself.)

Lines starting with `#` are notes to yourself and don't show on the page. While the file has no apps, the page says "No apps yet. First one loading...". To take an app off the page, delete its line (or put a `#` in front of it) and rebuild.

Fable Quest lives in `apps/fable-quest/` on this site. Each app gets its own folder under `apps/`. New app folders and new pages are published automatically; you don't need to edit the publishing workflow.
