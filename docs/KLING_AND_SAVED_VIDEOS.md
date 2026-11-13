# Kling motion and saved videos

Apply `migrations/003_kling_tasks.sql` to the existing Supabase project after migrations 001 and 002, then deploy this version. Fresh installations can use `schema.sql` instead. The migration adds two nullable provider identifiers and an index; it does not delete existing content. Keep the `mdcc-media` bucket private. Its upload limit must accommodate the reference video (up to 100 MB) and output (up to 200 MB).

Set `KLING_API_KEY` and `KLING_API_BASE=https://api-singapore.klingai.com` in the server environment. The key stays on the server. A `.env` file is loaded only when starting Node with `node --env-file=.env server.js`; `npm start` uses environment variables supplied by hosting. Do not commit `.env`.

In Admin, open **Kling motion**. Supply an approved JPEG/PNG character image, a continuous MP4 motion reference, title and prompt. Select the reference's length and aspect, then confirm media rights and the paid API submission. This implementation uses Motion Control 2.6, 720p, video orientation, original audio off. MDCC accepts 5, 10 or 15 second references; Kling validates the actual media and may return a shorter output. UI selections describe the reference; they do not trim or resize it.

After generation, click **Check status & save**. This queries the persisted external task identifier, downloads the completed MP4 and saves it in private Supabase storage before changing the job to `review`. Open **Saved videos** to play, approve or reject it. The library pages independently of the most recent 100 queue entries. Published videos use the existing public playback route; unapproved/rejected videos require an admin session.

Collection is an explicit admin action, not a background worker. Reopen the Kling screen to collect after leaving or restarting MDCC. Collect within Kling's 30-day result retention. Provider download URLs are not stored as permanent playback URLs. Signed input links last one hour. Only documented provider media hosts are accepted; an unrecognized output host leaves the job available for collection retry and requires code review before extending the allowlist.

The app records a unique external identifier before submitting. Repeated submissions of the same request ID return the existing job. If the provider response is lost, **Check status & save** recovers by that identifier without sending another paid POST. A server crash before submission can leave a running record with no provider task; inspect the provider console before creating a fresh request. Failed and interrupted uploads also remain visible for investigation. This version does not retry failed paid submissions automatically.

CSV bulk submission remains limited to the local H3 worker. Kling rows can be saved as drafts, but use the individual Kling form for paid generation. No character defaults or extra prompt text are added.

## Verification

Run `npm test` and `npm run build`. Tests cover provider request format, admin/CSRF protection, duplicate submissions, recovery after a lost provider response, durable output ingestion, private playback and reopening a fresh server against retained repository state. These use simulated storage/provider responses, not paid generations.

For deployment acceptance, generate one approved short reference, collect it, note its job ID, play it, sign out, reopen and sign in, then play the same ID. Restart the deployed application and repeat. Check that the stored MP4 remains in `mdcc-media` and the job points to that object. Test video seeking. This live persistence test requires the deployment URL and working database migration; local fixtures alone do not establish it. Publication review does not verify ASL accuracy: signing requires a fluent Deaf ASL reviewer.

Official contract: https://kling.ai/document-api/api/video/motion-control/2-6
