# Capstone project exhibition — submission guide

**Project:** MDCC Digital Commons

**Author:** David Magnabosco

**Course:** Penn State DMD-400

**Edition:** Disconnected interactive exhibition prototype, December 10, 2026

This checklist follows the course exhibition brief supplied for this project. The online exhibition is public and archived. The brief permits a pseudonym; if you choose one, replace `magnabosco_david` consistently in the filenames. Use the exhibition upload form linked in your Canvas course. This guide does not submit the form or change its deadlines.

## What is ready

- The interactive miniapp, opening directly to Admin without login.
- CSV import, editing, validation and download; in-tab project drafts; local character-image and MP4 previews; and demo review controls.
- A project statement below and inside the miniapp.
- A downloadable package named `magnabosco_david-files-01.zip` supplied alongside the source.
- `magnabosco_david-embed-01.txt`, an iframe template requiring the final hosted URL.

The exhibition copy has no live generation, database, server upload, persistent library or publishing. Visitor changes clear on reset/reload. It includes the owner-selected saved output and its character/motion references. Reload restores that example. The production application and its credentials are separate.

## Prepare the exhibition media

| Item | Required format / filename | What remains |
| --- | --- | --- |
| Index card | `magnabosco_david-exhibition-card-image-1200x600.jpg`; exactly 1200 × 600 px | Create an image introducing the visual workflow. Keep text minimal; omit student/project names unless part of the branding. |
| Gallery | `magnabosco_david-gallery-image-01.jpg`, `-02.jpg`, `-03.jpg`, continuing sequentially | Minimum 3, maximum 15 images. The brief recommends 3–12. Export compressed JPEGs with neither dimension above 2000 px. |
| Explainer video | YouTube or Vimeo video ID | Upload your presentation, then enter only the ID in the form, without a full URL or time modifier. Unlisted YouTube videos are still visible through the exhibition. |
| Production blog | Your actual production-blog URL | Confirm the final URL. None is invented in this package. |
| Live project link | The miniapp’s public HTTPS URL | The existing GoDaddy URL is the target. Update Preview and verify before Publish to Live; see GODADDY-UPDATE.md. A GitHub source link is not the running miniapp. |
| PDF documentation | PDF file | Export your final project documentation. Suggested filename: `magnabosco_david-documentation.pdf` (the brief does not prescribe a PDF filename). |
| Interactive download | `magnabosco_david-files-01.zip` | Use the supplied disconnected package. Do not replace it with a ZIP of the production repository. |
| Embed | `magnabosco_david-embed-01.txt` | Replace `https://YOUR-EXHIBITION-HOST.example/` with the actual public miniapp URL and test it in the exhibition host. |
| Optional audio | `magnabosco_david-audio.mp3` | Include only if it helps explain the project and you have permission to publish it. |

Suggested gallery sequence: Admin overview; CSV editing and validation; Character Library; video review; a detail showing the project’s visual hierarchy. Any media visible in screenshots must be your own or cleared for public exhibition. Keep documentation of collaborator, Creative Commons or other permissions. Do not include copyrighted music, third-party imagery or private records without permission.

## Host and verify the interactive copy

1. Read `README.md` and preview the package locally using `start-exhibition.cmd` or `node serve.cjs`.
2. For the existing GoDaddy app, follow `GODADDY-UPDATE.md`; the Node start command serves the exhibition directly. Alternatively, publish `index.html` and the complete `assets/` directory to a static HTTPS host, preserving paths.
3. Open the published root URL in a fresh browser session. It should land on Admin immediately, show the disconnected banner and make no login request.
4. Try the CSV example, a project draft and your own local preview file. Reload and verify that visitor changes disappear and the bundled example returns. Check a narrow mobile viewport and keyboard navigation.
5. Replace the placeholder URL in the embed text file. Test the iframe on the actual exhibition host; file pickers, downloads and confirmation dialogs depend on the host’s iframe policy. The provided sandbox permits scripts, downloads and dialogs while withholding same-origin privileges. Use the normal project link if the host restricts interactive embeds.
6. Capture the approved gallery images and prepare the index card. Never show passwords, API keys, `.env` contents, private storage links or private admin records.

Local behavior has been checked. Public hosting and the exhibition’s iframe remain unverified until those steps are performed.

## Project statement — ready to adapt

MDCC Digital Commons explores an ASL-first approach to community media production for the Maryland Deaf Community Center. The project connects community information with an internal workflow for organizing character references, preparing scenes and reviewing video. Its interface emphasizes clear navigation, readable feedback and preservation of the complete signing frame.

The protected prototype uses Node.js and Supabase for records and private media, with separate local-worker and Kling generation routes. This exhibition edition isolates the interface so visitors can explore preparation and review without an account or access to live services. Visitors can validate a CSV, create a temporary draft and preview their own image or video locally. The public package does not generate or publish media.

Development verified automated workflow behavior and retrieval of an imported video from private storage. Successful live Kling generation through MDCC remains blocked by provider resource availability. The saved imported output, original prompt and loaded image/motion references are included as an owner-selected example. An imported output is not evidence of successful API generation. Experimental generated signing requires review by a fluent Deaf ASL reviewer and does not replace Deaf signers, interpreters or human language expertise.

Community announcements, event information and storytelling are potential uses. Team collaboration, shared subscriptions and direct social publishing remain future opportunities. This is an academic prototype, not an official MDCC service.

## Submit through Canvas and the exhibition form

1. Review your public name, project title, statement, production-blog link and project link.
2. Check every file’s spelling against the naming table and document rights to the displayed work.
3. Put the final project media in a ZIP and submit it to Canvas by the deadline shown in your course. The brief states that Canvas has no file-size limit for that final submission.
4. Separately complete the exhibition media form linked in Canvas. Upload the index card, gallery, PDF and interactive download; add the video IDs, statement and links.
5. Keep each individual exhibition upload at or below **42 MB**. This limit applies to the exhibition form, including a downloadable ZIP.
6. Preview the public exhibition entry and check the card crop, gallery order, video playback, project link, download and optional embed.

The card, gallery, video hosting/ID, production-blog URL, PDF and form submission remain author-supplied deliverables. They have not been fabricated or submitted by this package.
