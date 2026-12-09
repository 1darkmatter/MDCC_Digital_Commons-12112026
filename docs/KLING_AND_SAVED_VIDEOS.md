# Kling 4.0 Flash and saved videos

Final scope: December 9, 2026. See [technical handoff](FINAL_TECHNICAL_HANDOFF.md) for the verification matrix and installation instructions.

## Current status

**BLOCKED — PROVIDER RESOURCE AVAILABILITY.** The earlier authorized five-second API attempt was rejected with HTTP 429/code 1102. The owner accepts the limitation. No new paid generation, subscription purchase or credential rotation is needed for capstone closeout.

The existing project has both provider identification columns. Migration 003 is owner-reported applied; do not rerun it unnecessarily. No migration was executed during this final cycle. Catalog-level RLS/index/grant checks and backups were not independently reverified.

## Workflow

Admin → Create ASL video uses the existing title, prompt, character image, motion reference, output length and aspect selections. Consent is required before any paid submission. The server calls `/omni-video/kling-4.0-flash` with `refer_image` (`image1`) and `feature_video` (`video1`). It adds a reference-role sentence to the supplied prompt: use `@image1` for character identity and `@video1` for signing motion/timing. No character theme is added.

Output is 720p, 5/10/15 seconds as selected, with original reference audio. This form's upload limits remain 8 MB JPEG/PNG and 100 MB MP4. Flash's documented reference-video limits are 3–20 seconds, 24–60 fps, each side 700–4553 pixels and at most 8,294,400 pixels. The app does not resize, trim or linguistically validate media automatically. For the prior authorized test only, a local copy of the small reference was resized before upload; that did not become a new deployed runtime dependency.

Set `KLING_API_KEY` and optionally `KLING_API_BASE=https://api-singapore.klingai.com` on the server. Never expose them in the browser. `start-mdcc-local.cmd` loads ignored `.env` and optional `.env.local`; hosted `npm start` expects host-provided environment variables.

A job and unique external ID are saved before the paid POST. Reusing the same request ID returns its existing job. Explicit provider rejections become failed jobs with numeric codes and safe local explanations. Timeouts/server errors remain unconfirmed; they are never retried automatically. A key being configured or a job being locally running does not establish provider acceptance. Old unconfirmed jobs remain history until reconciled.

**Check status & save** performs status lookup (saved provider ID when available, otherwise external ID), recovers the task ID, and downloads a completed MP4 into private storage. It then links the object to the same job and sets review status. Repeated collection does not resubmit generation. Collection is an explicit admin action, not a background worker. Signed input URLs expire after one hour; temporary provider result links are not permanent playback locations. Unknown media hosts are rejected rather than broadly allowing arbitrary downloads.

## Saved library and provenance

Saved videos pages durable records independently of the recent queue. Private/rejected videos require admin sign-in; published videos are intentionally served through the application playback route. The bucket itself remains private. Approve/reject controls do not certify ASL accuracy.

The existing Job 1 video was manually imported from an owner-supplied download. File dimensions, codec, duration and storage checksum were inspected; the model label is attributed to the owner's screenshot. The UI explicitly distinguishes that import from completed MDCC API generation. Do not use it as evidence that the blocked API path succeeded.

A failed public-listing write during approval attempts to restore private review. Publication is still not a database transaction: ambiguous failures need administrator reconciliation before another attempt. This is an accepted prototype limitation, not a claim of commercial reliability.

CSV batch submission remains limited to the local H3 worker. Kling rows can be saved as drafts; the individual form is the implemented API route. Character Library reuse is implemented in CSV, not as a separate Kling character-selection system.

## Verification boundary

46 automated tests and eight isolated browser persistence checks passed at final closeout. They cover authorization/CSRF, duplicate prevention, explicit rejection versus unknown outcome, private storage ingestion, playback/ranges, missing/corrupt files, session cycling and a fresh server against retained disk records. These are simulated providers/storage, never evidence of successful paid generation.

Live read-only checks confirm the existing imported MP4, its persistent job, private bucket, byte-for-byte retrieval, range response and anonymous access denial. The current live browser was signed out; a new authenticated live browser lifecycle test remains NOT TESTED. No production media was approved, rejected, deleted or corrupted during final verification.

Generated signing requires fluent Deaf ASL review. It does not replace human signers, interpreters or language expertise.

Provider references: [4.0 Flash contract](https://kling.ai/document-api/api/video/4-0-flash), [error codes](https://kling.ai/document-api/api/get-started/error-codes).
