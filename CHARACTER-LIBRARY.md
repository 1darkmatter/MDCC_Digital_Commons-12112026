# Character Library

Version 1.2 adds **Character Library** to the existing admin sidebar and dashboard (`#characters`). Sign in with the existing administrator account.

1. Add a name, optional internal notes and a JPEG, PNG or WEBP image up to 8 MB. Confirm that the image is approved for MDCC use and save it.
2. Upload or open a valid CSV in Admin, then visit Character Library. Select the scene row and choose **Use in selected CSV row** on a saved reference.
3. The working copy's `character` and `character_reference` values are updated. Prompts are untouched; notes are never appended to prompts. The original CSV remains unchanged.
4. Validate and save the revised draft, then submit. Library references use `library:<UUID>` and require no repeat image upload. Rows with ordinary filenames still require matching uploaded files. A batch may mix both forms.

Images and metadata use the existing private Supabase storage, server credentials, admin session and CSRF checks. Thumbnail URLs require administrator authentication and are not cached. Submitted jobs reuse immutable stored images, so a failed batch cleanup cannot remove a library reference. All images are administrator-supplied; no default character or generated persona is included.

For an existing installation, apply `migrations/002_character_library.sql` after migration 001, then deploy the updated application. For a new installation, run `schema.sql`. Preserve the existing private `mdcc-media` bucket and server environment. No additional service or model is needed.

Verified locally: 33 Node tests including protected library APIs, approval and image validation, storage/insert failure cleanup, CSV reuse, unchanged prompts, missing reference readiness and repeat submissions. Browser checks cover image upload, private thumbnail display, desktop/mobile layout, selecting a CSV row, saving/reloading, submission without re-upload and logout. The original CSV regression suite remains passing.

Live Supabase migration and hosted deployment are not verified. Generation readiness and existing worker limits still apply; queued does not mean generated. Image replacement, deletion, metadata editing, automated approval and the standalone Avatar studio form's library picker are outside this update. Saved library entries remain immutable so previously submitted references stay reproducible.
