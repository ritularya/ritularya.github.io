# Ritul Arya · Sketchbook portfolio

A personal portfolio that behaves like a pencil sketchbook: it opens like a book,
the name is written in pencil and erased as you scroll, a page turns into the skills
inventory, one continuous pencil line becomes the experience timeline, sticky notes
stick on and peel off with scroll, and a cassette deck plays music whose notes pile up
at the bottom of the page.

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
| Your music | `assets/audio/track.mp3` (see `assets/audio/README.md`). Without it, a built-in lo-fi loop plays. |
| Your résumé | Replace `assets/resume/Ritul_Arya_Resume.pdf` (keep the name, or update the 3 links in `index.html`). The included PDF was generated from your portfolio document as a stand-in. |
| Text | All copy is in `index.html`. |
| Colours | CSS variables at the top of `css/style.css` (`--red`, `--butter`, `--sage`, ...). |

## Files

    index.html            all content and structure
    css/style.css         layout, paper, notes, responsive + reduced-motion rules
    css/fonts.css         self-hosted fonts (no Google requests at runtime)
    js/sketch.js          helpers + hand-drawn circles, underlines and boxes (rough.js)
    js/intro.js           book opening, handwritten name, eraser, boot
    js/scroll.js          every scroll-linked effect (eraser, page turn, pencil line,
                          inventory rules, sticky notes, written/erased headings)
    js/player.js          the cassette deck drawing and controls
    js/audio.js           plays track.mp3, or the built-in lo-fi loop; click sounds
    js/notes.js           music-note particles and the pile at the bottom
    js/doodle.js          the "doodle something before you go" pad
    js/name-paths.js      "Ritul Arya" as pencil outlines (La Belle Aurore)
    js/vendor/rough.js    rough.js 4.6.6 (MIT) for sketchy pencil strokes

## Behaviour notes

- **Desktop (≥ 900 px wide):** the opening spread is pinned while the name is erased,
  the line is drawn and the right-hand page turns over.
- **Phones and tablets:** pages stack, the timeline moves to the left edge and the notes
  sit to its right. All controls are touch friendly.
- **Reduced motion:** with "reduce motion" switched on in the operating system,
  the book starts open, nothing peels, the line is drawn in full and no notes fly.
  Everything stays readable and usable.
- **Music** only starts after a click or tap. "Silence the music" in the top-right
  pauses it from anywhere on the page.

## Credits

Fonts (SIL Open Font License): Caveat, DM Sans, Instrument Serif, Jost, La Belle Aurore,
Nothing You Could Do. Sketchy strokes: rough.js by Preet Shihn (MIT).
