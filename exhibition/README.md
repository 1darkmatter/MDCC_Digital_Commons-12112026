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
2. Open **Character Library** and select a JPEG or PNG you have permission to use. It becomes available in **Prepare video**.
3. Save a project draft. Generation is disconnected and cannot submit a paid request.
4. Open **Saved videos / Review**, choose your own MP4, and try local playback and the demo approval controls.
5. Reload or choose **Reset demo** to clear the temporary records and file selections.

Files selected by visitors are read in their own browser using temporary object URLs. Drafts, images and videos are held in memory, with no cookies, local storage, database, upload endpoint, analytics or service worker. Downloaded CSV copies remain on the visitor’s device until they remove them. The hosting provider will still receive normal requests for the page and its static assets and may keep access logs.

No private character image or project video is bundled. Empty library states are intentional. A file selected for playback is not represented as a new AI generation, and a demo approval does not publish or certify ASL accuracy.

## Public hosting

The public runtime is exactly:

```text
index.html
assets/style.css
assets/demo.js
assets/csv.js
```

Publish those four files with their directory structure to a static HTTPS host. Do not publish the parent production repository, its server, credentials, worker configuration or private media. The public copy has its own entry page and does not remove authentication from the original application.

The local preview server allowlists only these files and accepts GET/HEAD only. Its checks can be rerun with `node verify.cjs`. The HTML Content Security Policy blocks outbound connections, form actions, frames and workers. Keep that policy intact when hosting; a separate static origin avoids inheriting the production application’s service worker or cookies. No static host has been deployed as part of this package.

See [EXHIBITION-INSTRUCTIONS.md](EXHIBITION-INSTRUCTIONS.md) for the course submission checklist, filenames and project statement. The included embed file is a template until a real public URL replaces its placeholder.

## Verification scope

Local checks on December 10, 2026 verified opening Admin without login, CSV validation and draft saving, escaped draft titles, local MP4 metadata and review state, character-image selection and reuse in a draft, narrow-screen navigation, and clearing data on reload. A synthetic two-second test-pattern MP4 was used only for the local preview check and is not bundled. This does not verify AI generation, production persistence, a hosted iframe, or the linguistic accuracy of ASL.

The static-server checks cover successful asset responses, blocked credential/API/source paths, disabled write methods, HEAD handling and the restrictive CSP. These checks are evidence for this disconnected edition, not a claim that the protected live-service workflow is complete.
