# Video editor

A tool for journalists: put a short video (Instagram reel, story, a clip for the site) in, place the subtitles on a timeline, and download a small MP4 with the subtitles in the picture. Its own item in the main menu, **Video editor** (`?section=video`; the old link `?section=tools&tool=video-subtitles` still opens it). Until December 2026 it was called Video subtitles and lived in Tools. Code: `apps/generator/src/pages/VideoEditor.tsx` (state and actions) with its parts in `src/components/video/` (`Timeline`, `TextList`, `People`, `OnVideoEditor`, `Parts`), `lib/subs.ts` (the cards, timing, animation, SRT), `lib/subsExport.ts` (the export).

## Website or app?

**Website.** Browsers can now decode and encode H.264 video themselves, with the computer's video hardware (WebCodecs). The tool reads the video, draws the subtitles on every frame and writes the MP4 **in the browser**: nothing is uploaded, no server, no install, and an 8-second 1080x1920 clip is made in about 3 seconds. The library for reading and writing MP4 files is [Mediabunny](https://mediabunny.dev/) (`mediabunny` 1.66.0, loaded only on this page).

A separate app (ffmpeg inside) would be needed only for very long videos (an hour and more), for formats browsers cannot read, or for automatic speech-to-text on the computer. None of that is needed for short clips.

**Browsers:** Chrome and Edge on a computer (Windows, Mac) work fully. Safari 17 and newer should work. Firefox can play the preview, but its video and AAC encoding depends on the system; the tool says so when it cannot export.

## Several videos

Drop one or more videos on the page (or choose several at once); **Add videos** in the top bar, or dropping more files anywhere on the tool, adds them at the end. They play one after another:

- **Video row** at the top of the timeline, as in Premiere or After Effects: every clip has its own place in time. Drag a clip to move it (gaps and overlaps are fine); drag its **left edge** to cut from its start (the right edge stays), its **right edge** to cut from its end. Two ways to join another clip, and the only snaps (besides the start of the video): **edge to edge** (a fade through black) or **overlapping by 0.3 s** (a seamless crossfade). A clip never overlaps another by more than that: dragged further, it stops at the crossfade or jumps to the other side of the clip when there is room; trims stop there too. To swap two clips, drag the first past the second, then the second to the start. **S** cuts the clip under the playhead in two; **Delete** removes the chosen clip and leaves a gap. Undo covers all of it.
- **Fades:** every clip fades in and out at its edges (0.3 s, shown as a dark wedge on the block): from and to black where nothing is under it. Where two clips overlap, the later one **dissolves** over the earlier one. No fade at the very start of the video, nor where two pieces of one cut video meet.
- The picture keeps the **shape of the video the project started with** (moving clips does not change it); a clip of another shape fills the frame (cut at the sides or the top and bottom).
- The subtitles and cards stay at their times when clips are moved or trimmed: move them on the timeline if needed.
- Export: one whole video goes the quick way (re-encoded with the text on it); several clips, or a trimmed one, are put together frame by frame at 30 fps with the sound mixed (`lib/clipsExport.ts`). Two clips of 8 and 5 s took about 5 s.

The preview draws the clips on one canvas with its own clock; every clip has a hidden video that follows it. Editing text on the video types into an invisible box: what you see is the drawing itself, with a caret drawn on it, so the look never changes while typing.

## Vertical 9:16 from a horizontal video

Export panel, **Format**, **Vertical 9:16**. The picture becomes 1080x1920: the video fills the height and is cut at the sides, so a 1920x1080 video shows about a third of its width. Subtitles, cards and the Õ mark are placed for the vertical frame (the safe zone, the usual place).

**Which part shows** follows the people (code: `lib/reframe.ts`; see [People and who speaks when](#people-and-who-speaks-when)):

- The video is divided into **parts**. The first starts at 0; each lasts until the next starts. Every part after the first belongs to a person, and only the first part can have nobody (before any person is added). A part is at least 0.3 s.
- **A framing** is a position sideways (0 is the left edge of the picture, 0.5 the middle, 1 the right edge), up and down in the same way, and a **zoom** from 100 % (the frame is just filled) to 300 %. It belongs to the **person**, not to the part, so every part of one person looks the same.
- **Zoom** is for videos that are already vertical: a 9:16 video has nothing to slide, so zoom in and choose which part shows (a 3:4 or 4:5 video can also be slid up and down only when zoomed, sideways at once).
- The framing is set by **dragging the video** in the big preview (a press without a drag still plays and pauses), by the **five places** and the **Zoom** slider in the bar above the timeline (they change the person on screen now), or by the five places in a person's card.
- **Move smoothly between parts** (off by default): the first 0.4 s of a part glide from the framing before it. Off, the picture jumps, as when switching between two speakers.
- The parts, the people, the format and the smooth switch are kept in the browser with the subtitles, and Undo covers them.
- The vertical reframe is always made frame by frame (`exportClips`, the same as for several clips); only "as the video" with one whole video uses the quick way. When a person is zoomed, the frames are read larger (up to the video's own size), so the picture stays sharp.
- The parts on the **Who speaks** row show the person's name and colour, with a tiny picture of the frame: the light box shows where the window is. No numbers: a percentage would be mistaken for a share of the timeline. Only the head of the playhead (over the time marks) can be grabbed, so a part under the red line can still be pressed.
- The format is offered for every video. A video that is already 9:16 has nothing to cut off until it is zoomed (the panel says so); a square or 4:5 video is cut at the sides like a horizontal one.
- The parts only change which part of the picture shows; they never touch the sound. The sound of the clips is mixed on its own, so it goes on without a gap at a change (checked with a test tone). In the vertical format the right column scrolls inside the height of the video, so the timeline stays in view on large screens.

### People and who speaks when

In the vertical format the picture follows **who speaks**. There are no cuts without a person:

1. **People** (panel on the right, or **Add the first person** in the bar above the timeline): type a name and press **Add** (or Enter). At most **5 people**, one for each of the five ready-made places. A new person gets a place nobody has, as far as possible from the picture shown now; change it with the five buttons in their card, or drag the video while they speak.
2. **One framing per person.** A person's place and zoom are used in every part where they speak. Dragging the video, the five places and the zoom in the bar change the person on screen now (the bar says "Framing of Mari"); with nobody yet, they change the whole video. So one name never has two different crops.
3. **Who starts speaking when**: the bar above the timeline reads *At [time] starts speaking: [Mari] [Jaan] [+ Person]*. The time follows the playhead; type a time (0:12, 1:05 or 75) to move the playhead there. Press a name: from that moment this person speaks, and the preview moves at once. Pressed at the very start of a part (or on the empty first part), it changes that part instead of starting a new one. Two parts in a row with the same person become one.
4. **The Who speaks row** of the timeline shows each part in its person's colour. Press a part for its menu: another person, the start time, or **Remove this change** (the person before goes on). Drag a part's left edge to move the change.
5. **Removing a person** (the bin in their card): their parts go on as the part before; a toast offers **Undo**.
6. **Add a name card when a person first speaks** (off by default): a card with the person's name, 3 s long, where each person first speaks. Cards made this way follow the parts; cards you made by hand are never touched. The flask button (**Try an example**) fills in two people and a few parts.

The people and the parts are kept in the browser (`Speaker` and `Shot.who` in `lib/reframe.ts`), and Undo covers them. Work saved before this version is brought up to date when the video is opened again: each person takes the framing of their first part, and parts with nobody go on as the part before. Automatic transcription (speech to text) is not part of this: it needs a speech model in the browser (a 40 to 150 MB download) or a paid service.

## Subtitles and cards

Two kinds of text, in two tabs of the list on the left:

- **Subtitles**: what people say, white on a dark box, centred at the bottom of the safe zone, one or two lines. They follow each other on one row of the timeline and never overlap. Type a talk in one go: **Enter** in a subtitle starts the next one right after it (or goes to the next one when there is no room), **Shift+Enter** is a new line. An SRT file comes in as subtitles, and **Download subtitle file (.srt)** gives the subtitles (the text of the cards when there are no subtitles). The look is a placeholder (white Fira Sans Condensed SemiBold 56 px on black at 70 %) until there is a Figma design.
- **Cards**: the design boxes (red title, text, name, role) below. Any one of the four is enough: a card with only a name is fine. The timeline labels each block with its text, title or name. A card or subtitle left blank is removed when you choose something else or close it. When the video has subtitles, the cards' usual place moves up above the room of a two-line subtitle, so the two never cover each other.

**Add** (the button, N, or a double-click on the timeline) adds the kind of the open tab. Choosing a subtitle or card on the timeline or the video opens its tab.

## How to use

1. Drop a video on the page (or choose one). MP4, MOV or WebM.
2. Play it; stop where someone starts speaking and press **Add subtitle** (or **N**, or double-click the timeline). A subtitle is 3 seconds, or until the next one.
3. Type the text. Open a subtitle (the arrow) for the optional **title** (red bar), **name** and **role** (chips under the text) and exact start and end times.
4. On the timeline: drag a block to move it, drag its ends to make it longer or shorter; the edges snap to the playhead and to the other subtitles. Press and drag on the time marks or the red playhead to move through the video. The sound wave shows where people speak. Zoom with **−** and **+** above the timeline or Ctrl + scroll over it; click the level (100 %) to see the whole video again. **Split** (the labelled button under the video, or S) cuts the subtitle or clip under the playhead in two.
5. **On the video:**
   - **Drag a subtitle** to put it somewhere else inside the **safe zone** (the thin dashed frame on a paused video: 64 px in from the left and right, 1350 px high in the middle of a 1080x1920 video).
   - **Drag the right edge** of the chosen subtitle to make it narrower or wider.
   - **Double-click a part** (title, text, name, role) to change its text right there, in the card's own look (same font, size, colours); Enter or Esc closes it, Shift+Enter starts a new line.
   - A click elsewhere on the video plays or pauses. The chosen subtitle has a dashed frame while the video is paused.
6. **Place and width.** A subtitle starts in the bottom left corner of the safe zone and grows upwards as its text gets longer. The title bar and the text box are **640 px** wide (about two thirds of the 952 px safe zone, rounded to the 8 px grid); type another width (320 to 952) in an open subtitle, or drag its right edge on the video. Name and role sit side by side under the text, or one under the other when they do not fit. **Centre** (in an open subtitle, or the icon under the video for the chosen one) puts the card exactly in the middle of the safe zone, left to right and top to bottom. **Usual place and width** undoes both.
7. **Try examples** fills the video with every kind of card the design allows (title, text, name and role; text and name; only text; only a title, high up; name and role in the middle; title and text), at least 2.5 s each: a short video gets the first kinds, a longer one all six.
8. Right column: the **Õ mark** on or off, the **quality** (starts on Better quality; the subtitle animation is always Rise, there is no choice), and **Remove the sound** (the preview goes silent and the MP4 has no sound track).
9. **Download MP4** (the video with subtitles in the picture; subtitles are optional: a video without any text can be downloaded too) or **Download subtitle file (.srt)** (the subtitles as a separate file, for YouTube, Facebook or the video player of the site). **Open a subtitle file (.srt)** (the icon above the text list) reads subtitles made elsewhere.

The page fits one screen on a laptop: the video takes the height that is left above the toolbar and the timeline, and the list of subtitles scrolls in its own column. The keys are listed behind the **Keys** button in the timeline header. The panels carry step numbers in the order of the work: 1 Format, 2 People (vertical only), then Text on the video and Export. A button that cannot be used right now is greyed and its tooltip says why (for example Centre: choose a card first).

**Timeline rows:** every subtitle has its own thin row, in the order the subtitles were made, so blocks never cover each other. The timeline keeps one height (three rows show); with more subtitles the rows scroll inside it, and the chosen subtitle's row scrolls into view. The video above never gets smaller.

Keys work whenever you are not typing in a text field (a radio button or the zoom slider does not count; pressing the timeline or the video leaves a text field): Space play or pause, N new subtitle, S split, Delete or Backspace remove the chosen one (a subtitle, card, clip or a change of speaker: click its block first; in a text field they only edit the text), arrows one second (Shift: a tenth), Ctrl+Z undo, Ctrl+Shift+Z (or Ctrl+Y) redo. Undo covers adding, removing, splitting, moving, dragging, placing and resizing; typing in a field has the field's own undo. The keys work with any keyboard layout (a Russian layout too), and a click that only chooses a subtitle is not a step to undo.

The subtitles and the look are **kept in the browser for each video** (by file name and size): opening the same video again brings them back. The video itself is never stored.

## The look (Figma)

Figma "Õhtuleht - Brand hub", page "Adobe Express", frame `subs-1` (1080x1920), and the watermark frames.

| Part | Design |
|---|---|
| Title | Red bar (brand red 600), white Fira Sans Condensed Bold 60 px, line 1.25, padding 32 px |
| Text | White box, Magazine grey 950, Fira Sans Condensed Medium 48 px, line 1.5, padding 32 x 48 px |
| Name and role | Chips under the text (48 px gap): name on grey 950, role on grey 800, white Medium 48 px |
| Place | 64 px from the left, at most 952 px wide; the card ends 260 px above the bottom (portrait) |
| Watermark | The Õ mark, 112 px, white 25 % with black 12.5 %; portrait in the top right corner of the safe zone (64 px from the right and 285 px from the top of a 1080x1920 video; lower in a taller one), landscape 128 px from the right and bottom |
| Animation | The parts come in one after another, 250 ms apart: each rises 32 px and fades in over 500 ms (the design's curves); at the end they fade out in 250 ms |

All sizes are for a 1080 px short side and scale with the video (a 720x1280 video gets two thirds). The third Figma example (`subs`, the "Kahtlased valikud" card with the logo in the title) is a picture of a reference, not a design yet.

## Export settings

From the HandBrake preset "OL" (`oleht.json`), translated to the browser:

| | HandBrake "OL" | This tool |
|---|---|---|
| Video | x264, High profile, level 3.2, average 2250 kbit/s, 2 passes, slow | H.264 High (level chosen for the size, e.g. 4.0 for 1080x1920), **2250 kbit/s** ("Small file"), or 4000 kbit/s ("Better picture"); one pass, hardware encoder |
| Size | Keep, never upscale | Keep, never upscale; **at most 1080 px on the short side** (what Instagram and the site show) |
| Sound | AAC 160 kbit/s stereo | AAC is **copied as it is** (phone videos are AAC); anything else becomes AAC 160 kbit/s |
| File | MP4, "web optimized" | MP4 with the index at the start (`fastStart: 'in-memory'`), so it starts playing before it has fully loaded |

A hardware encoder at the same bitrate gives a slightly softer picture than x264 "slow" with two passes. "Better picture" is there when it matters.

## Limits and ideas for later

- The whole result is made in memory: fine for clips of a few minutes, not for hour-long videos.
- One style (the design card). Ideas: a plain one-line subtitle style, word-by-word highlighting, square and landscape crops for other platforms (the vertical one is done), following a speaker automatically, a picture strip on the timeline.
- No automatic speech-to-text. It would need a speech model (in the browser it is a download of 40 to 150 MB, or a paid service with the video sent to it); worth a test when the tool is in use.
