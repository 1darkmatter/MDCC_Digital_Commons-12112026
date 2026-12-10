# MDCC Digital Commons

## Public capstone exhibition miniapp

The complete disconnected miniapp is in [`exhibition/`](exhibition/README.md). It opens directly to Admin without login and supports CSV validation, temporary drafts, loaded image/motion references and the owner-selected saved Kling output, alongside local file preview and review. It has no live APIs or persistent uploads and requires no `.env`.

**GoDaddy deployment:** `npm start` now launches the disconnected exhibition at the root URL, using the host-assigned PORT. Follow the [GoDaddy preview/publish guide](exhibition/GODADDY-UPDATE.md). The production API is not mounted by this entry point.

For a local preview, run:

```sh
node exhibition/serve.cjs
```

Open **http://127.0.0.1:3002/#admin**, or double-click `exhibition/start-exhibition.cmd` on Windows. The [exhibition submission guide](exhibition/EXHIBITION-INSTRUCTIONS.md) includes course filenames, media requirements, a project statement and hosting instructions. Publish only the exhibition runtime files for the public demo.

The protected application remains below and uses a separate startup command and authentication. Its live provider limitations still apply.

## Protected application reference

The following sections document the preserved protected prototype. They are not the current public deployment instructions. Use `start-mdcc-local.cmd` for that local application; public hosting starts the exhibition.

**Final capstone checkpoint — December 9, 2026:** Version 1.3.0 uses Kling 4.0 Flash and a private saved-video review library. Live generation is BLOCKED by provider resource availability (HTTP 429/code 1102); successful paid generation is not required for this prototype closeout. The existing database already has the provider columns; do not rerun migration 003 unnecessarily. See the [final technical handoff and verification matrix](docs/FINAL_TECHNICAL_HANDOFF.md), [Blog 010 reference](docs/blog010-final-checkpoint.md), and [current video workflow](docs/KLING_AND_SAVED_VIDEOS.md).

For the configured Windows checkout, run `start-mdcc-local.cmd` and open `http://localhost:3000/#admin`. The installation/deployment sections below are guidance for a separately authorized fresh environment, not actions performed during this freeze.

CSV administration is available in the existing protected Admin dashboard. See [CSV-UPGRADE.md](CSV-UPGRADE.md) for the required database migration, CSV workflow, verification results, and execution limits.

**Character Library:** after signing in, select **Character Library** in the sidebar or Admin dashboard. Upload an approved image, give it a name and optional notes, then use it in a selected CSV row. Existing installations must also run `migrations/002_character_library.sql`; new installations use the complete `schema.sql`. See [CHARACTER-LIBRARY.md](CHARACTER-LIBRARY.md).

This is a **separate package** from the earlier cPanel/PHP build. Upload this ZIP using **GoDaddy Node.js Hosting → Upload ZIP**, not cPanel File Manager. The ZIP has `package.json` and `server.js` at its root. The app serves a preview without secrets; admin editing and REF2V activate after the database, private storage and secrets are connected.

## Architecture

- GoDaddy Node.js Hosting: serves the PWA and protected API. It listens on `process.env.PORT`.
- Supabase: durable PostgreSQL tables and a **private** Storage bucket. Data and media survive application redeployments.
- Local Windows computer: Python worker polls the HTTPS queue and runs your own ComfyUI REF2V graph on `127.0.0.1:8188`. The GPU port remains private.

GoDaddy's build script validates the source layout; there is no compiled build output. The app needs Node.js 20+ for native `fetch`, `Request.formData()` and Web Streams. Keep `.env` and API keys out of deployment archives and Git; configure secrets through the hosting environment.

## 1. Prepare Supabase

1. Create a Supabase project. Open SQL Editor and run the entire `schema.sql` file. It creates tables and four starter links to MDCC's official pages.
2. In Storage, create a bucket with the exact name `mdcc-media`. Keep **Public bucket OFF**. Do not add public read policies.
3. In Project Settings / API Keys, obtain the project URL and a server-side **secret key** beginning `sb_secret_`. The Node app uses it solely on the server. Never paste it into `public/` or the browser console.

The current package expects Supabase's new `sb_secret_` key. If your Supabase dashboard offers only a legacy `service_role` key, create a new secret key before configuration.

## 2. Generate administrator secrets

With Node.js locally, run:

```bash
node scripts/make-secrets.js "a unique administrator password with at least 14 characters"
```

Copy the printed hash and two separate random secrets. Avoid leaving the plaintext password in shell history on a shared machine. You can use a temporary local terminal session and clear its history afterward.

In GoDaddy Node.js Hosting, add the following as app secrets (see `.env.example` for names):

| Name | Value |
| --- | --- |
| `SUPABASE_URL` | `https://YOUR-PROJECT.supabase.co` |
| `SUPABASE_SECRET_KEY` | Your `sb_secret_...` key |
| `ADMIN_EMAIL` | Administrator email used in the login form |
| `ADMIN_PASSWORD_HASH` | The entire `scrypt:...` value from the script |
| `SESSION_SECRET` | The first random secret from the script |
| `WORKER_TOKEN` | The second random secret from the script |

The administrator account is configured through these secrets. There is **no public setup page or default password**. The login form is at the app's `#admin` route. To change the password, generate a new hash, update the GoDaddy secret and restart the app. The authentication cookie lasts eight hours.

## 3. Upload to GoDaddy

1. Upload this ZIP in GoDaddy **Node.js Hosting**. Use the preview environment first. `package.json` is at the ZIP root and declares `name`, `version`, `main`, `build` and `start`.
2. The preview initially shows the static sample view. Add the secrets in GoDaddy Settings and restart the app. Open `/health`; `"api":true` means the server has its required configuration. The first real API read verifies database reachability.
3. Load the preview URL, sign in, publish a test item, refresh and verify that it persists. `https://YOUR-PREVIEW-URL/api?action=bootstrap` should return `ok:true` with the four starter items once Supabase is connected.
4. Only after review, use GoDaddy **Publish Now** and choose a domain or subdomain in Settings. Connecting the domain you currently use for another site may redirect its existing traffic. A dedicated subdomain such as `commons.yourdomain` keeps both products available until migration is intentional.

GoDaddy's Node.js product is separate from a domain registration and separate from a cPanel hosting plan. The domain can be connected after the Node preview works; owning a GoDaddy domain alone does not move the cPanel app.

## 4. Connect REF2V

1. Run your ComfyUI H3 reference-to-video workflow locally and export its **API Format** JSON. It must include image-loading reference nodes, a prompt input and an MP4 output node.
2. On the local GPU computer, copy `worker/worker_config.example.json` to `worker_config.json`, edit the HTTPS preview app URL, `WORKER_TOKEN` and your actual ComfyUI node IDs. The `api_path` for this Node build is `api`.
3. Run `python worker.py --config worker_config.json --check` from the worker directory. Then `python worker.py --config worker_config.json` with ComfyUI running.
4. In Avatar Studio, submit one to four approved images and a prompt. The video remains private until an administrator previews and approves it. A fluent Deaf review remains necessary for any ASL claim.

The model, ComfyUI workflow JSON, API keys and reference media are **not** in the upload ZIP. The worker only starts generating after those are configured. It uses HTTPS to reach the app and keeps ComfyUI bound locally. The server accepts an MP4 up to 200 MB; GoDaddy may impose a lower request limit that requires testing on your selected plan.

## Difference from the cPanel package

The front end and core screens are the same. This version replaces the PHP/MySQL endpoints with a Node server. The earlier cPanel ZIP cannot be uploaded to GoDaddy Node.js Hosting unchanged. The two packages use different databases; publishing content in one does not automatically migrate it to the other.

## Checks run in this package

`npm run build` validates required source paths. `npm test` runs an integration test through HTTP covering admin login, content creation, private image references, worker queue, video upload, review and publication. These tests use a fake repository. The real Supabase project, GoDaddy deployment and your ComfyUI workflow must be tested with your credentials and hosting account.

## Operating limits

- This is a capstone prototype with one administrator account, no public accounts, and no automatic synchronization from deafmdcc.org.
- Raw REF2V signing is generated media. The review action means approval to publish; it does not certify ASL accuracy.
- Jobs claimed before a worker crash remain `running`. At present, recover them by inspecting the job and changing its status in the database after confirming there is no ongoing ComfyUI generation. Automated leases and multi-admin audit trails are future work.
- Each completed video occupies storage in the private bucket; plan retention and backup policies before real community use.

GoDaddy requirements: https://www.godaddy.com/help/godaddy-nodejs-hosting-faq-42915 . Supabase REST: https://supabase.com/docs/guides/api . Supabase private storage: https://supabase.com/docs/guides/storage/buckets/fundamentals .
