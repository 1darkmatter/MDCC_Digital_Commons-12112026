# MDCC Digital Commons — exhibition miniapp

A small, disconnected edition of David Magnabosco’s Penn State DMD-400 capstone. It opens directly to the Admin overview, without an account. The interface is interactive even though it is served as static files.

## Open locally

Install Node.js 20 or newer, then double-click `start-exhibition.cmd` on Windows, or run:

```sh
node serve.cjs
```

Open **http://127.0.0.1:3002/#admin**. No package installation, `.env`, database, or API configuration is needed. Stop the preview with Ctrl+C. The preview listens only on this computer.

## Try the workflow

1. Open **CSV workspace**, load the example, edit it, validate it and save a draft in the tab. You can also import or download a CSV.
2. Open **Prepare video** to see the dimmed original prompt and the loaded character anchor, motion reference and saved output. Type a replacement prompt or leave the example in place.
3. Save a project draft. Generation is disconnected and cannot submit a paid request.
4. Open **Saved videos / Review** to play the included output and explore demo review. You may also select your own MP4 or add a reference through **Character Library**.
5. Reload or choose **Reset demo** to clear visitor changes and restore the bundled example.

Files selected by visitors are read in their own browser using temporary object URLs. Drafts, images and videos are held in memory, with no cookies, local storage, database, upload endpoint, analytics or service worker. Downloaded CSV copies remain on the visitor’s device until they remove them. The hosting provider will still receive normal requests for the page and its static assets and may keep access logs.

The owner explicitly selected one saved Kling output and its image/motion references for public exhibition. The output is 720p, 24 fps and 5.04 seconds; Kling 4.0 Flash / Adaptive is attributed from the owner’s result screenshot. Other private media and records are excluded. A file selected for playback is not represented as a new AI generation, and a demo approval does not publish or certify ASL accuracy.

## Public hosting

The public runtime is exactly:

```text
index.html
assets/style.css
assets/demo.js
assets/csv.js
assets/example.js
assets/mdcc-emblem.png
assets/media/character-anchor.png
assets/media/motion-reference.mp4
assets/media/kling-output.mp4
assets/media/output-poster.jpg
assets/media/motion-poster.jpg
```

Publish those files with their directory structure to a static HTTPS host. Do not publish the parent production repository, its server, credentials, worker configuration or private media. The public copy has its own entry page and does not remove authentication from the original application.

The local preview server allowlists only these files and accepts GET/HEAD only. Its checks can be rerun with `node verify.cjs`. The HTML Content Security Policy blocks API connections, form actions, frames and workers. Keep that policy intact when hosting; a separate static origin avoids inheriting the production application’s service worker or cookies. For the existing GoDaddy app, the repository now uses `exhibition/host.cjs` as its start/main entry and supports the host-assigned PORT. The standalone package also has its own `npm start` and `npm run build`. See [GODADDY-UPDATE.md](GODADDY-UPDATE.md) for preview, publish and recovery steps. A retirement script removes the previous app’s worker caches on that origin; this edition registers no new worker.

See [EXHIBITION-INSTRUCTIONS.md](EXHIBITION-INSTRUCTIONS.md) for the course submission checklist, filenames and project statement. The included embed file is a template until a real public URL replaces its placeholder.

The sidebar logo, browser icon and touch icon use the owner's supplied **Isolated Maryland Three-Hand Emblem.png**, copied unchanged as `assets/mdcc-emblem.png`. Its shape, colors and aspect ratio are preserved; CSS controls only its display size.

## Verification scope

Local checks on December 10, 2026 verified opening Admin without login, CSV validation and draft saving, escaped draft titles, local MP4 metadata and review state, character-image selection and reuse in a draft, narrow-screen navigation, and clearing data on reload. Earlier generic preview checks used a synthetic fixture, which is not bundled. The public example is the owner’s existing output; a read-only Supabase comparison confirmed a byte-for-byte match with saved job 1 on December 10, 2026. No new generation was performed. This does not verify AI generation, production persistence, a hosted iframe, or the linguistic accuracy of ASL.

The static-server checks cover successful asset responses, blocked credential/API/source paths, disabled write methods, HEAD handling, the restrictive CSP, exact video bytes and byte ranges for playback/seeking. These checks are evidence for this disconnected edition, not a claim that the protected live-service workflow is complete.
