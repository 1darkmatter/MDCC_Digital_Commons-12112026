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

Two packages are available. Choose the standalone miniapp to experience the demo, or the full repository to explore the complete project source.

### 01 / Standalone miniapp

**[Download miniapp ZIP](https://github.com/1darkmatter/MDCC_Digital_Commons-12112026/raw/refs/heads/main/exhibition/magnabosco_david-files-01.zip)** · 11.9 MB

Contains only the disconnected interactive demo, its bundled media, and its own README with launch instructions. No production backend, database setup, or API keys are required.

Extract the ZIP. With **Node.js 20 or newer**, run:

```sh
node serve.cjs
```

On Windows, you can also double-click `start-exhibition.cmd`.

### 02 / Full GitHub source package

**[Download full repository ZIP](https://github.com/1darkmatter/MDCC_Digital_Commons-12112026/archive/refs/heads/main.zip)** · or use GitHub's **Code → Download ZIP**.

This is the complete project repository, including the exhibition miniapp, the protected application source, development documentation, database schema, and tests. It is intended for source-code exploration, not required to run the standalone demo.

To clone the full repository and start its exhibition edition:

```sh
git clone https://github.com/1darkmatter/MDCC_Digital_Commons-12112026.git
cd MDCC_Digital_Commons-12112026
node exhibition/serve.cjs
```

The full repository includes its own main README and the [exhibition README](exhibition/README.md).

### Explore the demo

Both launch methods open **[http://127.0.0.1:3002/#admin](http://127.0.0.1:3002/#admin)**. The exhibition opens directly to Admin without an account.

1. Load the example in **CSV workspace** and validate its scene rows.
2. Open **Prepare video** to inspect the prompt and loaded references, then save a draft.
3. Open **Saved videos / Review** to play the included result and explore review.
4. Reload or use **Reset demo** to restore the bundled example.

Visitor-selected files and edits stay in memory in the browser tab. Reloading clears those changes. Generation and publication are disconnected.

**Created by David Magnabosco. Academic prototype, not an official MDCC service.**
