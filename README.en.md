# Sound & Picture Desk · DSH Plugin

<p align="center"><img src="icon.svg" width="88" alt="声画工作台"></p>

[中文](README.md) | **English**

Turn a topic, a slice of history, or a book into a vertical narrated video: script → character references → voice → images → final cut, all inside one panel.

It is a plugin for [DeepSeek Harness](https://github.com/deepseek-ai) (DSH). No editing software involved — it outputs a 1080×1920 (or 1920×1080 for long-form) `.mp4` plus an `.srt` subtitle file, then builds ready-to-upload publish packages (copy, cover, checklist) for Xiaohongshu, X and YouTube.

<p align="center">
  <img src="docs/assets/panel-overview.jpg" width="31%" alt="Panel overview">
  <img src="docs/assets/topic.jpg" width="31%" alt="Topic page">
  <img src="docs/assets/storyboard.jpg" width="31%" alt="Storyboard page">
</p>

> Naming: the Chinese name 声画工作台 is "sound & picture", hence `dsh-sound-picture-desk`. Environment variables keep the shorter `PICTURE_DESK_*` prefix (the legacy `STORY_DESK_*` still works).

---

## What it does

The usual workflow is "write a script → hunt for footage → record voiceover → edit", hopping between five or six tools per video. This plugin collapses the whole chain into one panel, and **lets you stop and fix any step**:

- Script doesn't sound right? Edit the text inline, then move on.
- Need characters to look consistent? Lock a reference portrait first; every later shot follows it.
- Unsure about the voice? Nine voices, click and listen, then decide.
- Bad image? Regenerate that one shot instead of the whole batch.

**Output**: a vertical mp4 (1080×1920, optionally with burned-in subtitles), a matching `.srt`, and a per-platform publish package under `projects/<id>/exports/`.

---

## Requirements

| Dependency | Notes |
|---|---|
| **DSH** | DeepSeek Harness itself; the plugin renders inside its panel |
| **ffmpeg** | Required for rendering (`ffmpeg` and `ffprobe` on PATH) |
| **Writing model** | Uses models already configured in DSH — no extra key |
| **Speech synthesis** | Xiaomi MiMo TTS (audio returned via `chat/completions`); without it you can pick a voice but not dub |
| **Image generation** | Any OpenAI-compatible `/v1/images/generations`, or a local service; MiniMax `image-01` uses its own native endpoint |

Any OpenAI-compatible image endpoint works: Alibaba MaaS, MiniMax, OpenAI, or self-hosted. Presets for these ship with the plugin.

MiniMax ships two lanes, routed automatically by model name: `image-01` / `image-01-live` use the native `POST /v1/image_generation` (flat ¥0.025 per image, slower), while the `MiniMax-H3-Image` family uses the OpenAI-compatible entry (token-billed, ~¥0.25 per 1024×1792 image but only a few seconds). Both appear in the provider dropdown.

---

## Installation

### 1. Get the code

```bash
mkdir -p ~/src
git clone https://github.com/huihui308/dsh-sound-picture-desk.git ~/src/dsh-sound-picture-desk
cd ~/src/dsh-sound-picture-desk
```

### 2. Install into the profile

DSH loads plugins from the profile's `node_modules`. Use `dsh plugin` to install the local directory (it links rather than copies, so code changes take effect immediately):

```bash
# <profile> is your actual profile name (default: web)
dsh plugin --profile web add ~/src/dsh-sound-picture-desk
```

Or symlink it manually:

```bash
ln -s "$(pwd)" ~/.dsh/profiles/web/node_modules/dsh-sound-picture-desk
```

### 3. Enable it

Restart `dsh web`, open **Plugins**, find **dsh-sound-picture-desk** and flip the switch.

"声画工作台" (Sound & Picture Desk) appears in the sidebar when it's working. If not, refresh the page.

### 4. Configure channels once

Click the gear icon → tabs **Image** and **Voice** — fill in endpoint and key for each:

Settings has three tabs: **Image** / **Voice** / **General**.

- Pick a provider from the dropdown (Alibaba MaaS / MiniMax / OpenAI / Xiaomi MiMo…); endpoint and model auto-fill but stay editable.
- **General** holds the trash retention period and defaults for new projects. Motion, grading, transitions and intro are chosen per project on the Final cut tab.
- Voice requires a key, otherwise dubbing is unavailable.
- For a local image service (no key), enter the endpoint up to `/v1`.

---

## Managing projects

The left list holds every project; hover a row and a small × appears on its right:

- Click it → confirm → the project moves to **Trash** (not deleted outright; script, images and render are kept)
- The Trash entry sits at the bottom of the list with a count badge; from there you can **restore**, **delete permanently**, or **empty it**
- Retention defaults to **7 days**, configurable under Settings → General (1–365). Expired entries are removed together with their project folder

Once a task is running, a **Stop** button appears next to the progress bar. It kills the ffmpeg child process directly, so it stops within a second instead of finishing the current step; you can start a new run immediately after.

## Quick start

Six production tabs, walk them top to bottom, then use the separate **Publish** entry after the final cut. Each tab shows its state (`✓` done / `●` current).

### ① Idea

Enter a **topic** (e.g. "The Xuanwu Gate Incident", "An Lushan Rebellion", "1587, A Year of No Significance"), set **target duration** and **seconds per segment**, then click **Generate script**.

- Paste source material into "Raw material" — the script follows it without copying sentences.
- Paste links to reference videos into "Reference videos" — the writer learns their angle and pacing.
- Pick which model writes the script here (defaults to DSH's current model).

> A 3-segment script takes roughly 1–3 minutes depending on the model. Reasoning-heavy models think for a long time first; the UI shows "model is reasoning (N chars)".

### ② Script

Segments with narration and a visual description. **Edit inline — saves on blur.** Confirm the script before moving on.

Changing text invalidates that segment's audio and image.

### ③ Reference images (optional but recommended)

Click **Extract characters and scenes**. The model picks out characters and key locations that **actually recur**, with image-ready descriptions.

- Draw them one at a time; unhappy with one? Type "too young", "armor too bright" and hit **Redraw with this note** — the change accumulates.
- Happy? Hit **Approve**. The approved description is appended to every following shot, and the approved **portrait** is passed as an image reference to shots that name this character (one per shot, local Qwen endpoint only; toggle it under Storyboard → "Approved character as reference").

> Two layers of consistency: the description is the text layer (every channel); the portrait is the image layer — local Qwen only, at most one per shot, and only when the shot names the character. Cloud channels use the text layer alone. Measured with the same seed: ~2× slower (12s → 25s), but clothing and face match the approved portrait far better. Scene images are never passed (they would lock composition and lighting too).
>
> Unapproved entries take effect in neither layer.

### ④ Voice

Nine voices, ranked (narrator-suitable male voices first). **Click any row to synthesize a ~15-second sample on the spot and play it**, which also selects that voice.

This tab only picks the voice — bulk dubbing happens in the final step.

### ⑤ Storyboard

Choose **visual style** (cinematic / gongbi / comic / ink / flat story / flat explainer / whiteboard / dark mystery) and **aspect ratio**, then **Fill missing images**. It only requests shots that have no image yet; to overwrite existing images, click **Regenerate all**.

- Generation runs 3 shots in parallel by default, with automatic backoff/retry on 500s, rate limits and timeouts. Failed shots are marked; click **Fill missing images** again to retry only those.
- **Preview all styles** renders the same line in every available style so you can pick before batch generation.
- Regenerate any single segment. Click an image for a zoomable viewer. When **one shot per sentence** is on, each sub-shot can be regenerated separately.

### ⑥ Final cut

Click **Dub and render**: missing audio is filled in first (2–3 segments in parallel), then shots are rendered, concatenated, and subtitled — all in one pass. English projects wrap subtitles by word (about 42 characters per line in 16:9, 30 in 9:16) and use a Latin font; Chinese keeps 17 characters per line.

**Effects** (applied at render time):

| Option | Choices | Notes |
|---|---|---|
| Motion | slow push-in / slow pull-out / static | zoompan-based; upscales 2× first to avoid jitter |
| Grade | none / warm / cool / film | ffmpeg colorbalance + eq; film adds a vignette |
| Transition | cut / fade / through black / dissolve / wipe left / circle open | xfade + acrossfade; requires re-encoding |
| Intro | none / title card | HyperFrames renders an HTML title card (3 s) with the project title |
| Background music | none / files under `assets/bgm/` | Loops across the whole film with fade in/out; sidechain automatically ducks it under narration; volume 10/18/25/35% |
| Parallel render | auto / 1 / 2 / 4 / 8 workers | Renders several shots at once. Auto mode derives from the logical core count (one worker per 4 cores, clamped to 1–8) |

**Rendering prefers a hardware encoder** — Apple VideoToolbox, NVIDIA NVENC, Intel QSV, AMD AMF — and falls back to CPU when none is usable. The active encoder is shown at the bottom of this tab.

Measured on the same 10-second clip: CPU 35.4 s → NVENC 3.97 s; a 2-minute video went from 640 s to about 100 s.

Force CPU with `PICTURE_DESK_ENCODER=cpu` (the legacy `STORY_DESK_ENCODER` still works).

Preview the result in place, or **Export** to a chosen folder (defaults to `~/Downloads`), named after the project title.

---

## Long-form (YouTube)

Besides vertical short videos, the plugin can produce a 10–30 minute history documentary in 16:9:

- When creating a project, choose **Long-form**: 16:9, 18 minutes by default, 90 seconds per chapter. Five structures: entire history / second-person ordeal / daily life / thesis-driven / POV ladder.
- The outline includes a **20–30 second cold open**, separate from the main chapters. Expansion writes the cold open first, then the chapters. You can edit its title, seconds and beats, remove it, or add it back.
- Writing is two steps: **Generate outline**, edit chapter titles / seconds / beats inline, then **Expand from outline**. Segments are packed by sentence; one shot per sentence yields about 250 images for an 18-minute film.
- After all images exist, **Derive English / Chinese version** copies the shared storyboard and images, translates the outline, and rewrites the narration shot by shot in the target language (not a sentence-by-sentence translation).
- Published to YouTube only: the package contains title / description / tags, chapters from the real timeline, a 1280×720 thumbnail, SRT and the AI-content disclosure.

---

## ⑦ Publish (Xiaohongshu / X / YouTube)

After the final cut, open the separate **Publish** entry. It never logs into a platform and never posts for you. Short-form projects publish to Xiaohongshu / X; long-form projects publish to YouTube only.

- **Preview pane**: the right column lays out the copy in the same order the platform shows it — 3:4 cover + title + body + topics for Xiaohongshu, per-post weighted counters for X, 16:9 thumbnail + description for YouTube. Character counters sit next to each field and turn red when over the limit. This is a layout check, not a live platform preview.
- **Publish ledger**: one row per platform. Paste or clear the published URL, mark/unmark published, and see the last 20 exports (folder, time, platforms) for reconciliation. Links and notes are kept when you unmark a platform.
- **Platform tabs**. Each page has its own **Generate** action. X generates a **main post + reply thread** with 280 weighted characters per post; each post can be edited, copied, or added/removed, and a **60-second main-post clip** can be cut from any segment start (`x/video-60s.mp4`). Xiaohongshu generates title / body / topics plus **3:4 image cards** (`xiaohongshu/cards/`). YouTube generates a title, a description, tags, chapters generated from the real timeline, a **1280×720 thumbnail**, an SRT and the Altered content (AI) disclosure.
- Xiaohongshu gets a 1080×1440 cover, optional card set and an optional **pinned comment** (up to 1000 characters) to post after publishing; X uses the video's first frame. Inputs auto-save after about one second, so pre-flight checks follow the draft.
- **Pre-flight checks** cover copy length, per-post X weighted length, video duration / size, aspect ratio and cover. Copy errors block export; video over-limit is a warning only. YouTube expects 16:9; Xiaohongshu/X expect 9:16.
- **Export package** writes `exports/<timestamp>/` with `xiaohongshu/`, `x/`, `youtube/` subfolders as applicable (video, copy.md, optional `video-60s.mp4` for X, optional `cards/` and `comment.md` for Xiaohongshu, optional cover, thumbnail / chapters / subtitles for YouTube) plus `README.md`, `checklist.md`, `manifest.json`. The package is an immutable snapshot: re-rendering the source video later does not rewrite an old package.
- **Revise by feedback**: click Ask on the title, body or cover; pick a quick chip or write your own note. The plugin proposes a change first (only the checked fields), shows old vs new, and writes back only after you choose Adopt; every accepted revision can be reverted. Cover has separate Text / Base image / Layout tabs.
- Upload, paste and publish yourself, then record the URL in the publish ledger.

---

## Where data lives

```
$DSH_HOME/sound-picture-desk/
├── state.json              projects, scripts, settings
├── secrets.json            channel keys (0600)
└── projects/<id>/
    ├── audio/              per-segment narration mp3
    ├── anchors/            reference image candidates and finals
    ├── images/             per-segment visuals
    ├── renders/            final mp4 / srt / ass
    ├── samples/            voice audition samples
    ├── publish.json        Xiaohongshu / X copy, cover and publish records
    ├── exports/            generated publish packages (video, cover, copy, manifest)
    └── work/               render intermediates
```

`$DSH_HOME` defaults to `~/.dsh`. Scripts live in `state.json` under `items[].segments[]` — there is no separate script file.

---

## Troubleshooting

**"Model returned no body text, truncated by length limit"**
The model spent its whole token budget reasoning. Switch to a direct model such as DeepSeek-V4-Pro (~3 min). Long-reasoning models like glm-5.3 or mimo-flash are a poor fit for script writing.

**Image generation returns 503 / ComfyUI unreachable**
Your local image model isn't running. Start Qwen-Image from the Gen Studio console, or switch to a hosted provider in Settings.

**No audio / key error when dubbing**
Fill in the key under Settings → Voice. Keys are stored in `secrets.json`, never committed.

**Script generation feels stuck**
Read the progress text: "model is reasoning (N chars)" means it's thinking — if the count climbs, it's alive. Hard timeout is 20 minutes.

---

## Development

```
index.js           entry, re-exports host
client.js          panel UI (hand-written single-file bundle, uses DSH-injected react)
src/host.js        routes, task orchestration
src/script.js      writing prompt and parsing
src/tts.js         voice list and speech synthesis
src/images.js      image channels and error translation
src/render.js      ffmpeg pipeline (Ken Burns, concat, subtitles)
src/store.js       persistence, default settings
src/jobs.js        background tasks, progress, timeouts
src/llm.js         model calls, streaming progress, empty-output fallback
src/publish/       platform rules, copy generation, export packages
test/              node:test coverage for publish rules / export / store
docs/PUBLISH-V1.md publish feature design and implementation notes
docs/DETAIL.md     implementation notes
```

After editing: a `client.js`-only change needs a page refresh; a Host change (`src/*`, `index.js`) needs a dsh web restart (`systemctl --user restart dsh-web.service`). Toggling the plugin does not reload Host modules.

No build step — source is deployment. Note that `dsh plugin --profile web <pnpm args>` only installs packages; there is no separate enable/disable subcommand.

---

## License

MIT License. See [LICENSE](LICENSE).
