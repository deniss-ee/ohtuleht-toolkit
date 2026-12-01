# Video editor: plan

Status (2026-12-02): **step 1 (plain subtitles) and step 2 (several clips) built**, with the defaults below; steps 3 to 5 waiting. The tool today is Video subtitles ([VIDEO-SUBTITLES.md](VIDEO-SUBTITLES.md)): one video, design cards on a timeline, MP4 made in the browser. The owner wants it to grow into a **simple video editor** for journalists: shoot a few clips on a phone, put them in, cut and arrange them, add subtitles and music, download one MP4.

## What it should do (owner, 2026-12-02)

1. **Several clips** on one timeline: put them next to each other, trim the ends, cut a piece out (split, then delete), move a piece to another place.
2. **Always a smooth transition** between clips, with no choice to make (a short crossfade).
3. **Background sound**: one music track under the clips.
4. **Plain subtitles** ("captions"): what people say, one or two lines at the bottom, in and out at set moments, typed by hand now, later made by **AI from speech**.
5. **Cards** (the current design: title, text, name, role) stay as they are, on their own row.
6. As simple as possible: a non-technical person must manage it on a laptop; the result must work on Instagram, TikTok, Facebook and the site.

## Proposed shape

One timeline with fixed rows, top to bottom:

| Row | What | Actions |
|---|---|---|
| Cards | the design cards (today's subtitles) | as today |
| Captions | plain subtitles | add, type, drag, resize; SRT in and out |
| Video | the clips, one after another, no gaps | drop files, drag to reorder, trim ends, split (S), delete; a 0.3 s crossfade at every join, made automatically |
| Music | one sound file | drag to start later; volume; fades in and out by itself |

The picture is always **1080x1920** (vertical). A clip of another shape fills the frame (cut at the sides) or sits on a blurred copy of itself; see question 1.

## How it is built (same library, nothing new)

- **Export**: Mediabunny reads each clip frame by frame (`VideoSampleSink`), the page draws the frame of the right clip (two clips during a crossfade) plus captions and cards on one canvas, and Mediabunny encodes the canvas (`CanvasSource`) to H.264. Sound: every clip's sound and the music are mixed in an `OfflineAudioContext` and encoded to AAC. Still in the browser, nothing uploaded.
- **Preview**: one hidden `<video>` per clip; the canvas shows the clip under the playhead and switches at the joins (a crossfade draws both).
- **Project kept in the browser** like today (clip names and sizes, cuts, texts, music settings), never the videos themselves.
- **AI captions (later step)**: a speech model in the browser (Whisper, a 40 to 150 MB download once) or a paid service through our Worker (the video's sound is sent out). Test both when the editor is in use.

## Steps (one pull request each)

1. **Captions row** on today's tool: plain subtitles with a placeholder style (question 2), SRT goes to captions. Small, useful at once.
2. **Several clips**: drop many, reorder, trim, split, delete, automatic crossfade; export joins them.
3. **Music row**: one file, volume, fades, the clips' own sound level.
4. **Rename** the tool (Video editor) and its texts; docs.
5. **AI captions**: try the in-browser model; if too slow or poor, a service.

## Questions for the owner

1. **Picture**: always vertical 1080x1920, or also square (1080x1080) and landscape? A clip of another shape: fill the frame (cut off the sides) or fit on a blurred background?
2. **Caption style** until there is a Figma design: white Fira Sans Condensed SemiBold 56 px on a black box at 70 %, centred at the bottom of the safe zone, at most two lines. Good as a placeholder, or will you draw it in Figma first?
3. **Sound**: should the music get quieter by itself while people speak (ducking), and should a clip's own sound be on by default?
