# Update the existing GoDaddy link

The owner selected the disconnected exhibition as the landing page for the existing GoDaddy URL. The repository's `npm start` and `main` entry now target `exhibition/host.cjs`. This server reads the host-assigned `PORT`, binds to `0.0.0.0`, and exposes only the exhibition assets and a health check. It does not import the protected server, read `.env`, connect to Supabase or call Kling.

The protected source and local `.env` remain available for separate development. `start-mdcc-local.cmd` still starts the protected application locally. Do not change the public GoDaddy start command to `server.js`: that would select the protected version instead of the exhibition.

## Merge and preview before publishing

1. Record the currently published commit shown in GoDaddy so it can be restored if necessary. A Git merge, **Update Preview**, and **Publish to Live** are separate steps on the dashboard supplied by the owner.
2. Merge the reviewed GitHub PR to `main`, which is the branch shown in GoDaddy's Source field. Do not upload an archive of the entire local workspace or any environment files.
3. In GoDaddy, select **Update Preview**. Let the build finish, then open the preview link while signed in to GoDaddy. Restart Preview only if the host indicates it is necessary.
4. Check the preview before selecting **Publish to Live**:
   - The root URL opens **Admin** immediately and shows the disconnected exhibition banner.
   - **Prepare video** shows the dimmed original prompt, loaded character anchor, motion reference and existing output.
   - **Saved videos / Review** contains the existing output with its measured video properties and model-attribution note.
   - Play and seek both videos. Try the CSV example and a temporary draft. Reload restores the example.
   - `/health` returns `{"ok":true,"mode":"exhibition","api":false}`.
   - `/api?action=bootstrap`, `/.env`, `/server.js` and `/worker/worker_config.json` return 404.
5. Once those checks pass in GoDaddy Preview, select **Publish to Live** and repeat the root-page, media and health checks on the published URL.

An old browser tab may still be controlled by the previous app's service worker. The public server supplies a retirement script at `/sw.js` that removes only the old `mdcc-static-*` caches and unregisters itself. The new exhibition does not register a worker. Reload the page if the old interface appears; a fresh browser session is useful for comparison.

## Selected public media

The three selected example assets are `character-anchor.png`, `motion-reference.mp4` and `kling-output.mp4`. The owner's supplied three-hand emblem is included separately as `assets/mdcc-emblem.png` for the logo and icons, without altering the artwork. The existing output matches saved generation job 1 byte for byte (read-only check, December 10, 2026). The production job remains in `review`; no database status was changed by preparing this public copy.

The output is 1280×720, 24 fps and 5.04 seconds. “Kling 4.0 Flash · Adaptive” is attributed from the owner's Kling result screenshot, not inferred from embedded MP4 metadata. The saved output was manually imported; it is not evidence of a successful MDCC API submission. No new Kling job was submitted.

## Recovery

If preview checks fail, leave the published app untouched and fix the preview. If a published update needs reversal, restore the previously recorded source commit through a reviewed revert or the host's available rollback controls, update Preview, verify it, and publish that version. Keep the saved Supabase data and secrets in place; this exhibition release does not migrate or delete them. Git history retains the protected application. Never use a force push to repair a live deployment.

GoDaddy's documented requirements include a top-level package file, build/start scripts and listening on `process.env.PORT`: [Node.js Hosting requirements](https://www.godaddy.com/help/godaddy-nodejs-hosting-faq-42915). Public hosting is not verified merely by passing the local checks; the preview and published checks above establish that separately.
