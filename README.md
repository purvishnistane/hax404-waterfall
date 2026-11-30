# The Last Transmission (The Waterfall): a 404 for haX.baby 404 Hackathon (Transmission #002)

A missing URL is the last frequency of a station that went silent. This page is its receiver.
The final broadcast is hidden in the noise of a spectrum display. Bring it into focus and it names the URL you asked for and points the way home.

- **Live URL:** https://splendid-paprenjak-3838c5.netlify.app  (replace with your final URL)
- **Try a broken URL:** https://splendid-paprenjak-3838c5.netlify.app/this/page/does-not-exist, `/deep/missing/route`, `/abuot` (it guesses "About")
- **Real 404:** the document status is `404` on direct load and reload (nested paths included), served from root `404.html`.

## What it does
- **The Waterfall:** a spectrum monitor scrolls noise down the screen. The last broadcast is hidden in it as an image. Two controls, **Gain** and **Bandwidth**, bring it into focus: Gain sets how strong the message is (a narrow peak), Bandwidth sets how smeared it is. A signal bar shows how close you are.
- **Same URL, same hiding place:** the broken path is hashed (cyrb53) into the exact Gain/Bandwidth setting and picks the message wording (mulberry32). No `Math.random()` decides content; it is only used for visual noise.
- **A way home inside the picture:** once in focus, the "HOME →" lettering on the display is clickable.
- **It knows the way back:** Levenshtein/prefix matching against the real routes suggests "Maybe you meant ...".
- **Sound, with a mute:** silent by default; a visible `Sound: off/on` toggle starts quiet synthesised static + hum (Web Audio, no files). Mutes itself when the tab is hidden.
- **Secret:** push Gain all the way up and Bandwidth all the way down.
- **Lost in three languages:** EN / हिन्दी / ES switch everything a lost visitor needs (UI, explanation, hidden message).
- **Never stranded:** `← Home` top-left, a large "Take me home" button on the first screen at 360px, a list of real pages, and "Show me what it says" for anyone who doesn't want to play. With JavaScript off, the explanation and Home links still render.
- **Accessibility:** native range inputs, visible focus rings, live-region status and the full message for screen readers, a **Freeze frame** pause control, `prefers-reduced-motion` starts frozen, contrast 6.5:1 or better.

## Run locally
```bash
node scripts/dev-server.mjs 8080        # mimics Netlify: real files 200, everything else 404.html with HTTP 404
bash scripts/check-404.sh http://localhost:8080 /about/ /errors/
```
No build step, no dependencies.

## Deploy (Netlify)
Connect the repo (or drag the folder into Netlify Drop). `netlify.toml` publishes the repo root. **Do not add a
catch-all `/* /index.html 200` redirect.** Netlify serves `/404.html` with status 404 for unmatched paths automatically.
Cloudflare Pages and Vercel (static) behave the same with a root `404.html`; GitHub Pages also serves `404.html` with 404.
After deploying, run:
```bash
bash scripts/check-404.sh https://YOUR-SITE.netlify.app /about/ /errors/ /favicon.svg /favicon.ico
curl -I https://YOUR-SITE.netlify.app/this-does-not-exist     # expect 404
curl -I https://YOUR-SITE.netlify.app/a/b/c                    # expect 404
```

## Structure
```
404.html                the receiver
index.html about/ errors/   small host site (so there is something to be missing from)
assets/css/lost.css site.css
assets/js/hash.js       cyrb53, mulberry32, path normalisation
assets/js/fuzzy.js      route list + typo matching
assets/js/message.js    seeded message + the setting that reveals it
assets/js/waterfall.js  canvas waterfall, message mask, blur, colour map
assets/js/audio.js      opt-in Web Audio static
assets/js/i18n.js       EN / HI / ES strings
assets/js/main.js       wiring
scripts/                dev-server.mjs, check-404.sh
```
Path text only ever reaches the DOM through `textContent`.

## Credits
- cyrb53 hash by bryc (public domain); mulberry32 by Tommy Ettinger (public domain).
- No fonts, images or audio files: system font stacks, inline SVG, synthesised audio.
- Palette from the event's suggested tokens.

## AI disclosure
Claude (Anthropic, Sonnet 5.5) was used during the sprint window for the concept, art direction, nearly all of the code (HTML/CSS/JS), the English/Hindi/Spanish copy, this README and local testing, directed and reviewed by the author. Hindi and Spanish copy is machine-written and not yet reviewed by a fluent speaker. Full log: `AI_DISCLOSURE.md`.

## Made for
haX.baby 404 Hackathon, Transmission #002 (29-30 Nov 2026), Haunted world: "The Last Transmission".
