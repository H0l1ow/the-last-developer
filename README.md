# The Last Developer — v0.9.3 Public Edition

A standalone, offline interactive C++ portfolio. Open `index.html` in a modern browser or deploy only that file to a static web host. No account, backend, third-party scripts, analytics or remote assets are used. Professional contact links open only when selected.

## Controls

- WASD / arrows, click-to-walk, or mobile directional controls.
- E: recover a nearby record. Select a sector on the map for automatic navigation.
- V or PLAYER button: switch between living human and zombie. Press Enter or tap Start on the short instruction screen. Sound starts on Enter or tap; the direct CV shortcut stays silent until you return to the district. M or SND toggles sound. Both use the same world and recovery progress, with separate 3D geometry and movement animations.
- F: flashlight; M: sound; FX button: atmospheric effects.
- Scroll or + / -: camera zoom. Map view: overview. Reset clears recovery progress, not the selected avatar.
- View CV: direct public professional dossier. Print public CV: browser print dialog (choose Save as PDF if desired).

## Privacy by construction

The public name, professional role, employment history (including Ericsson L1/L2), professional capabilities, academic qualifications, certification, languages and explicitly approved professional email and GitHub contact are retained. The direct LinkedIn profile URL supplied by the user is included alongside email and GitHub. The public dataset deliberately omits the phone number, unrelated personal interests and the original source document. The original source is not included or embedded. The public HTML is built solely from the public JSON and local source modules. Printing generates a public-only dossier from these same records.

Only display preferences are saved locally (avatar, camera zoom and overview, flashlight, visual effects). Each new page load starts at the spawn with 0/6 records. Back/forward cache restoration also starts a fresh run; merely switching tabs does not reset progress. On the first load, a legacy v2 save is overwritten with a v3 preferences-only payload, removing stored position, recovered records and ending state. Audio starts enabled on the next game start after a user gesture. Audio starts only after a user gesture, as required by browser autoplay policies. Footstep synthesis uses alternating visual gait contacts and actual displacement (approximately 2.7 contacts/s for zombie and 3.2 for human at full speed). Concrete, asphalt and gravel use different noise textures, with an asymmetric scuff on the zombie stride. No external audio assets. No game state is sent to a server. Hosting providers may have their own request logs; no hosting service is configured here.

## Build and deployment

Run `python build.py` after editing `cv.json` or `src/`. The builder embeds only the public data, CSS and JavaScript into `index.html`. The separate zombie GLB is an optional development asset, not needed at runtime; the human model is defined procedurally in `src/02-characters.js`. For static deployment, copy only the freshly generated `index.html` into a clean public repository or publishing folder; avoid reusing any previous private project history or archives. Review the public data before enabling a public URL. No external publication has been performed.

## Sector order

01 Professional Profile (Radio Tower), 02 Experience, 03 Skills, 04 Team Operations, 05 Education, 06 Contact (Quarantine Gate). Physical terminal positions remain as in v0.9. The direct CV uses the PDF reading order: contact header, About Me, Education, Professional Experience (additional team responsibilities under Knowit before Scythe Studio), Hard Skills, Soft Skills, Certificates, Languages. Unapproved private data stays omitted.

## Architecture

`src/00-dossier.js`: public record UI and print; `00-save.js`: local state; `01-world.js`: geometry and sector mapping; `02-characters.js`: separate avatar geometry and animation; `03-webgl.js`: WebGL renderer; `04-gameplay.js`: navigation and interactions; `05-software-renderer.js`: CPU fallback; `06-atmosphere.js`: visual effects; `07-audio.js`: procedural audio; `08-lifecycle.js`: state, avatar controls and rendering loop. The standalone build concatenates these ordered modules; there is no npm dependency.

## Source readability (v0.9.3)

All HTML, CSS, JavaScript (including embedded GLSL), JSON and the Python builder are expanded and formatted using four-space indentation. `index.html` is generated without minification, with named boundaries between source files. Edit the sources, not the generated HTML, and run `python build.py` again. The `.editorconfig` file defines the whitespace conventions. This is a formatting pass, not an engine rewrite; existing shared script initialization order is preserved.

### Save behavior

`src/00-save.js` owns the preferences-only serialization and legacy migration. `src/08-lifecycle.js` handles back/forward-cache restoration; `src/04-gameplay.js` owns the session-only recovery and reset logic. There is no periodic progress write. The preference toggles save on change and on page exit.
