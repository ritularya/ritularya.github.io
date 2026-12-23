# Ritul Arya · Sketchbook portfolio

A personal portfolio that behaves like a pencil sketchbook. It opens like a book and the
name is written in pencil. A page turns into the skills inventory, and one continuous pencil
line becomes the experience timeline. Sticky notes stick on and peel off as you scroll.
A cassette deck plays music whose notes pile up at the bottom of the page.

Plain HTML, CSS and JavaScript. No build step and no frameworks. It works on GitHub Pages as it is.

## Publish on GitHub Pages

1. Create a repository, for example `ritularya.github.io` (served at `https://ritularya.github.io/`)
   or any name (served at `https://ritularya.github.io/<repo>/`).
2. Upload **the contents of this folder** (so `index.html` is at the root of the repo).
3. In the repo: **Settings → Pages → Build and deployment → Deploy from a branch**,
   choose `main` and `/ (root)`, then save. The site is live in a minute or two.

The empty `.nojekyll` file tells GitHub Pages to serve the files exactly as they are.

## Preview locally

Opening `index.html` directly works, but a local server is closer to GitHub Pages:

    python3 -m http.server 8000
    # then open http://localhost:8000

## Things to swap in

| What | Where |
|---|---|
| Song credit + audio file | **`js/config.js`**: `title`, `artist` and `src`. The credit ("Now playing: …") appears under the deck and on the back cover. Set `title: ''` to hide it. |
| Your music | Drop the file at `assets/audio/track.mp3` (or point `src` in `js/config.js` elsewhere). Without it, a built-in lo-fi loop plays. |
| Your résumé | Replace `assets/resume/Ritul_Arya_Resume.pdf` (keep the name, or update the links in `index.html`). The included PDF is a stand-in generated from your portfolio document. |
| Text | All copy is in `index.html`. |
| Colours | CSS variables at the top of `css/style.css` (`--red`, `--butter`, `--sage`, ...). |

## Files

    index.html            all content and structure
    css/style.css         layout, paper, notes, header, responsive + reduced-motion rules
    css/fonts.css         self-hosted fonts (no Google requests at runtime)
    js/config.js          the one place for the song credit and audio file
    js/sketch.js          helpers + hand-drawn circles, underlines and boxes (rough.js)
    js/intro.js           book opening, handwritten name, sweep button, boot
    js/scroll.js          every scroll-linked effect (page turn, pencil line,
                          inventory rules, sticky notes, written-in headings)
    js/nav.js             header: section links, brand, smooth scrolling, back to the beginning,
                          the publication's long-name toggle
    js/player.js          the cassette deck drawing and controls
    js/audio.js           plays the configured track, or the built-in lo-fi loop; click sounds
    js/notes.js           music-note particles, the pile, the broom sweep, mouse nudging
    js/figure.js          fig. 02: two machines trading packets under a magnifying glass
    js/cat.js             the cat that occasionally peeks in from the edge of the screen
    js/doodle.js          the "doodle something before you go" pad
    js/name-paths.js      "Ritul Arya" as pencil outlines (La Belle Aurore)
    js/vendor/rough.js    rough.js 4.6.6 (MIT) for sketchy pencil strokes

## Behaviour notes

- **Header:** the links are Skills, Work, Education and Contact (top left); music and résumé
  sit top right. Once you scroll into
  the skills, a handwritten "Ritul Arya" appears and the links spring aside. Clicking it goes
  back to the top. When the links don't fit on one row, they fold into a "contents" card.
- **Desktop (≥ 900 px wide, ≥ 560 px tall):** the opening spread is pinned while the line is
  drawn and the right-hand page turns over.
- **Phones and tablets:** pages stack, the timeline moves to the left edge, and the music
  control becomes a round tape button that shows a red ring while playing.
- **Music notes:** a few at a time rise from the deck, then drift down like feathers and pile
  up along the bottom while the tape plays. With your own track on a web server (e.g. GitHub
  Pages) they follow its loudness. Opened straight from disk they keep a steady pace. A mouse
  brushing the pile nudges notes aside. The round broom at bottom left ("Sweep the notes") sweeps them away.
- **The cats:** black, white, tabby, orange, white-and-orange and tuxedo. Each visit picks a
  different coat and a random spot along the bottom or side of the screen. A cat appears when
  the cassette goes in and sometimes when you click the name (at most once every ~20 seconds).
  One always appears when a doodle is saved with "keep it". If no cat has shown up for about
  2–3 minutes, one peeks in on its own.
- **Reduced motion:** with "reduce motion" switched on in the operating system,
  the book starts open, nothing peels, the line is drawn in full, no notes fly and the cat
  appears without moving. Everything stays readable and usable.
- **Music** only starts after a click or tap.

## Credits

Fonts (SIL Open Font License): Caveat, DM Sans, Instrument Serif, Jost, La Belle Aurore,
Nothing You Could Do. Sketchy strokes: rough.js by Preet Shihn (MIT).
