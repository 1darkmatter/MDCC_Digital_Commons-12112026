<p align="center">
  <img src="exhibition/assets/mdcc-emblem.png" width="112" alt="MDCC Maryland three-hand emblem">
</p>

<h1 align="center">MDCC Digital Commons</h1>

<p align="center"><strong>Visual language. Community voice.</strong><br>
An ASL-first community media prototype by David Magnabosco<br>
Penn State · DMD-400 Capstone</p>

<p align="center">
  <a href="https://youtu.be/TZmfXL1rtc0"><strong>Watch the walkthrough</strong></a>
  &nbsp; · &nbsp;
  <a href="#try-the-exhibition">Try the exhibition</a>
  &nbsp; · &nbsp;
  <a href="exhibition/EXHIBITION-INSTRUCTIONS.md">Exhibition guide</a>
</p>

## See the project in action

<a href="https://youtu.be/TZmfXL1rtc0">
  <img src="docs/showcase/walkthrough-poster.jpg" width="960" alt="Watch the captioned MDCC Digital Commons capstone walkthrough on YouTube">
</a>

**[▶ Watch the captioned walkthrough · 1 min 49 sec](https://youtu.be/TZmfXL1rtc0)**  
A tour of the workspace, the original signing reference, and the existing saved Kling result. Includes English captions and stock synthetic narration.

MDCC Digital Commons explores how a visual production workflow could support community announcements and storytelling. The public exhibition edition lets visitors prepare a scene, organize references, and explore video review.

## A workspace you can explore

<img src="docs/showcase/admin-overview.jpg" width="960" alt="MDCC exhibition Admin overview showing project drafts, saved videos, Character Library and the visual production workflow">

| Prepare | Organize | Review |
| --- | --- | --- |
| Start with a character anchor, motion reference and an editable prompt. | Validate CSV scene rows and save temporary drafts. | Play the existing output, inspect its details and try local review controls. |

<details>
<summary><strong>Look inside “Prepare video” — prompt, loaded references and saved output</strong></summary>

<br>
<img src="docs/showcase/prepare-video.jpg" width="960" alt="Prepare video screen with the original prompt, loaded character anchor, motion-reference player, saved Kling output and draft controls">

The dimmed prompt is the original example. Visitors can replace it and save a draft in the current tab.

</details>

## From reference to saved result

<table>
  <tr>
    <th width="33%">01 · Character anchor</th>
    <th width="33%">02 · Motion reference</th>
    <th width="33%">03 · Saved output</th>
  </tr>
  <tr>
    <td align="center">
      <a href="exhibition/assets/media/character-anchor.png"><img src="exhibition/assets/media/character-anchor.png" width="280" alt="Retro store associate character anchor in a signing pose"></a>
    </td>
    <td align="center">
      <a href="exhibition/assets/media/motion-reference.mp4"><img src="exhibition/assets/media/motion-poster.jpg" width="280" alt="Preview of the original signing motion reference; open the source MP4"></a>
    </td>
    <td align="center">
      <a href="exhibition/assets/media/kling-output.mp4"><img src="exhibition/assets/media/output-poster.jpg" width="280" alt="Preview of the existing Kling-generated character video; open the saved MP4"></a>
    </td>
  </tr>
  <tr>
    <td>Owner-selected image<br>Retro store associate</td>
    <td>720p · 5.40 seconds<br>60 fps source</td>
    <td>720p · 5.04 seconds<br>24 fps · Pending ASL review</td>
  </tr>
</table>

[View anchor image](exhibition/assets/media/character-anchor.png) · [Open motion MP4](exhibition/assets/media/motion-reference.mp4) · [Open saved MP4](exhibition/assets/media/kling-output.mp4)

**Result attribution:** Kling 4.0 Flash · Adaptive, as shown in the owner's result screenshot. File inspection confirms 1280 × 720, 24 fps and 5.04 seconds. This is an existing download manually imported into the project, not evidence of a successful live MDCC API generation.

> **Human review comes next.** Generated motion is not verified ASL. A fluent Deaf ASL reviewer must assess the signing before anyone relies on it. Demo approval does not publish or certify the video.

## Try the exhibition

With **Node.js 20 or newer**, run:

```sh
git clone https://github.com/1darkmatter/MDCC_Digital_Commons-12112026.git
cd MDCC_Digital_Commons-12112026
node exhibition/serve.cjs
```

Open **[http://127.0.0.1:3002/#admin](http://127.0.0.1:3002/#admin)**. On Windows, you can also double-click [start-exhibition.cmd](exhibition/start-exhibition.cmd).

The exhibition opens directly to Admin. It needs no login, package installation, database, API keys or `.env`.

1. Load the example in **CSV workspace** and validate its scene rows.
2. Open **Prepare video** to inspect the prompt and loaded references, then save a draft.
3. Open **Saved videos / Review** to play the included result and explore review.
4. Reload or use **Reset demo** to restore the bundled example.

Visitor-selected files and edits stay in memory in the browser tab. Reloading clears those changes. Generation and publication are disconnected.

## Project notes

- **[Exhibition documentation](exhibition/README.md)** — interaction guide, public runtime and verification scope.
- **[Course submission guide](exhibition/EXHIBITION-INSTRUCTIONS.md)** — statement, media formats and filenames.
- **[GoDaddy preview and publishing](exhibition/GODADDY-UPDATE.md)** — the repository's `npm start` selects the exhibition; hosting preview and publication are separate steps.
- **[Technical handoff](docs/FINAL_TECHNICAL_HANDOFF.md)** — evidence, remaining dependencies and the preserved protected prototype.

The emblem is the owner's supplied Maryland three-hand artwork. Media shown here was selected for the public exhibition. **Academic prototype · Not an official MDCC service.**

---

<details>
<summary><strong>Developer reference: preserved protected application and setup notes</strong></summary>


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

</details>
