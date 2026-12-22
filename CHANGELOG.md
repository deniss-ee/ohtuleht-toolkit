# Changelog

Format follows [Keep a Changelog](https://keepachangelog.com/). Versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Changed

- Work already saved in the browser that still had the old default time (2 s per picture, Image slider also Normal speed) now opens with the new default (3 s, Fast). Times you set yourself are kept.
- Every banner with several pictures now starts at 3 seconds per picture (the Image slider and the Picture loop started at 2). The Image slider also starts with a fast 0.25 s change.
- Picture loop with a background: the old picture now fades out at the same time as the next one fades in (before, it stayed under the new one until that was solid). Without a background nothing changes. Banners already online keep the old look until downloaded again.
- One way to add pictures in every banner editor: a dashed block under the list (or under the single picture) with a button inside. Pictures can now also be dropped on it. The Image slider had no drop; its Add button moved from the top of the list to the bottom, like in the Picture loop.
- Image slider: the campaign name is the first field next to the slides, as in the Picture loop. The settings tab on the right is now called Background (desktop only); the mobile slider has just Layout & motion.
- Slide speed is Fast / Normal / Slow in every banner with several pictures (the Picture loop and the Responsive banner used seconds for the fade). New Picture loop and Responsive banners start on Normal.
- Easier to read: grey text on the light theme is a little darker, and the welcome line of the Guide has more contrast.

### Fixed

- The ⋯ menu of a banner editor: the file size is shown inside the menu. Before, it popped up on hover and covered Full size and Try an example.
- Phones and narrow windows: the desktop / mobile switch shows its icons again, long download buttons wrap inside their box, and article titles stay visible in the list.
- Firefox: number fields look like in other browsers, and scrollbars and drop-down lists follow the dark theme.

### Security

- A banner zip made by somebody else can no longer put its own code into the toolkit or the banner, and "Full size" runs the banner in a closed box.
- Banners no longer follow a click address from the page link that would run code (`javascript:`). Banners already uploaded need to be downloaded again to get this.
- The unused briefs and clients routes of the API are removed (takes effect when the Worker is deployed).

### Fixed

- A banner with a missing picture or video can no longer be downloaded; "to fix" says which one to add again.
- You are told when the browser cannot keep your pictures, when a download or upload fails, and when the page needs a reload.
- Starting or opening another banner offers your earlier unfinished one back.
- Typing while pictures are still being prepared no longer gets undone.
- The article limit field takes digits only.
- Video editor: name cards keep the changes you made to them; a clip moved later exports with its subtitles in the right place; removing the first video no longer overwrites another video's subtitles; a wrong subtitle file no longer deletes your subtitles; an export never comes out silently without sound; leaving the editor stops a running export, and closing the tab asks first.

### Changed

- Brand manual: the font families now download from the project's GitHub releases. The site is 12 MB smaller.
- Inside the code (nothing looks or works differently): each banner type has its own folder, the editors share their top bar, navigation is simpler and a code checker runs before every release.

### Fixed

- Mobile articles banner: with more than 7 articles, the dots no longer fly in from the side when the banner loads.

### Added

- Mobile articles banner: **Articles on mobile** in the Articles panel: No limit, or Limit with any number (default 10); desktop always shows all. With a long list, the banner keeps every article but each load shows only that many, a different set every time when random order is on. The control appears when there are more than 10. Banners with 10 articles or fewer are written as before.
- Mobile articles banner: **sliding dots**. With more than 7 articles only 7 dots show, smaller at the edges, and they slide along as you swipe.

## [0.6.0] - 2026-12-09

### Highlights

The **video editor** is now its own part of the toolkit: it can make a vertical 9:16 video from a wide one and move the picture to whoever is speaking, with one soft colour per person. Every screen was made **lighter**: fewer buttons and less text at once, with the explanations a tap away. The README is written for colleagues, and there is a hand-over for putting the toolkit on the company web server. Under the hood the banner code was tidied (one list of banner kinds, one saved-work format) without changing a single generated banner.

### Added

- **Video editor** in the main menu (between Content marketing and Tools) and on Home: the tool formerly called Video subtitles, renamed and moved out of Tools. Back returns to the page it was opened from; old links (`?section=tools&tool=video-subtitles`) still open it. The MP4 is now named `…_video.mp4`. On a phone the menu row shows a fade where more sections follow, and the open section scrolls into view. Docs: `docs/VIDEO-SUBTITLES.md` is now `docs/VIDEO-EDITOR.md`.
- Video subtitles: **clearer editor**. The panels carry step numbers in work order (1 Format, 2 People, then Text on the video and Export), the split button under the video has a label (Split) and also splits clips, the long line of keys became a **Keys** button with a short list, the People panel says what to do when it is empty, and a greyed button tells in its tooltip why it cannot be used now.
- Video subtitles (vertical): **who speaks when, simpler**. Each person has one framing used in all their parts (never two crops for one name), at most 5 people, each starting on a free place away from the current picture. The bar above the timeline reads *At [time] starts speaking: [names] [+ Person]*: press a name to switch to that person; there are no cuts without a person any more (Cut here, the C key and the typed-cut field are gone). The timeline row **Who speaks** shows each person in a colour; press a part to change its person, its start or remove the change. A person is added only after their name is confirmed with **Add**; removing one offers Undo. Older saved work is brought up to date.
- Video subtitles: **Who speaks when** (vertical format). Five ready-made positions (left, centre-left, centre, centre-right, right) picked with one click, and one button per person: play to the moment someone starts talking and press their name; a cut starts there and the picture moves to them at once. Moving a person's place moves all their parts, and optional name cards follow the cuts. A flask button shows an example.
- Video subtitles: **Remove the sound** switch (Export). The preview goes silent and the MP4 has no sound track.
- Video subtitles: **vertical 9:16**. A horizontal video (for example 1920×1080) becomes a 1080×1920 video that fills the height and is cut at the sides. The video is divided into **cuts** (Cut here, or drag their edges on the new Framing row of the timeline), and each cut says which part of the width shows: drag the white window on the small picture, drag the video itself, or press Left, Centre, Right. Optional smooth moves between cuts.
- Video subtitles: **Zoom** and an up-and-down position for every cut of the vertical format, so a video that is already 9:16 can be cut in on the part that matters. **Cut here** now sits next to the timeline's title (key **C**).
- Video subtitles: small icons that explain the vertical format: the shape choice, the two how-to lines, Left, Centre and Right, the ends of the zoom slider and the names of the timeline rows.
- Docs: the README is now short and friendly; the technical part moved to `docs/FOR-IT.md`, and the other READMEs were brought up to date.
- Docs: `docs/COMPANY-SERVER.md`, the hand-over for putting the same build on the company web server next to GitHub Pages.
- Docs: the README is rewritten, with screenshots, a guide for colleagues and a technical part for IT.

### Changed

- Video editor: the colours of the people are one palette of five soft tones (same lightness, only the hue changes), instead of a mix of bright and muddy brand tones.
- **Lighter screens across the site.** Less to read and fewer buttons at once; nothing removed that you need:
  - The top bar of every editor and tool keeps Back, the name, Desktop/Mobile, the status and the downloads. File weight, Full size, Try an example, language and theme moved into one **⋯** menu.
  - The grey explanation lines under fields became a small **?** beside the field name (hover, or tap on a phone). The same for section descriptions and the long explanation boxes in Picture loop and Responsive banner. Warnings (something to fix) still show in full.
  - Articles banner: the bookmark help shows only in the empty preview; once there are articles, the paste box folds into one **Add articles** button. The preview's zoom note and pin are quieter.
  - Home: "Open a banner you made before" is one line, and the tips fold into **Good to know**. Content marketing: the 3-step bar is gone.
  - Article scraper: the disabled "coming soon" field is gone. Email signature: the note for developers is gone.
- **Lighter tool pages**: Gift card, Image cropper and Movie banner no longer repeat their subtitle in an intro paragraph; the gift card's long print note is one line, with the details in a tooltip. The plan for the other pages: `docs/SIMPLIFY.md`.
- Video editor: **less text to read**. The intro under People is gone, hints for format and quality are tooltips, the Export panel says only the size and whether there is sound (for example "1080 × 1920, with sound"), and empty lists say the next step in one line. Plain words: SRT is now **subtitle file (.srt)**, and the "cannot export" messages no longer name codecs.
- Video editor: a person's **coloured dot stays** on their name button when they are chosen (the chosen button turns dark instead of taking the person's colour), so switching between names keeps each person recognisable.
- Video subtitles: the **Look** panel is gone (the subtitle animation is always Rise; the watermark switch moved to Export), and the export quality starts on **Better quality** (Small file is still one click away).
- Video subtitles (vertical): the small duplicate picture with the white window is gone (drag the video in the big preview). A bar right above the timeline works on the chosen part: press a person's name, or one of the five positions, and the preview moves at once.
- Video subtitles (vertical): one place for everything about a part, the bar above the timeline: Cut here at the playhead or at a typed time, the part's start time (editable), who speaks, the five positions, zoom and remove. The Framing panel is gone (the smooth-move switch moved to Format), and the right panel is now **People** (a name and a usual place each; a new person stands where the picture is). The position of a part belongs to that part alone: dragging or choosing a position no longer moves the other parts of the same person.

- Under the hood (no change in what people see; the generated banners stay byte-identical): one list of the five banner kinds, one draft shape and one save and load path for saved work (older saves are read once and converted), one module for the picture sizes (54 and 48), page fonts as `.woff2` only, and the video editor split into files. Plan and numbers: `docs/REFACTOR.md`.

### Fixed

- Video subtitles (vertical): one **Cut here** only (in the bar above the timeline; the one in the timeline's header is gone). A person remembers the place their last part was given (drag or the five positions), so pressing their name again goes there, and other parts are not moved. Add person takes the chosen part, or starts a new part at the playhead when that part already has someone.
- Video subtitles: dragging the video while it plays no longer leaves the sound going with a frozen picture (a pause now stops the play loop and every video at once), and pressing Play again continues from where it stopped.
- Video subtitles (who speaks when): the selected person, the preview, the bar and the person's five buttons now move together. Pressing a person's card shows them on the preview; dragging the video moves the selected person (not another one) and lights up the nearest of their five places. Undo and Redo include the people's places.
- Video subtitles: choosing a person's position now shows it on the preview at once, and moving the picture by hand while a person's part is shown saves that place with the person.
- Video subtitles: the MP4 no longer needs a subtitle: a video can be reframed, trimmed or joined without any text.
- Video subtitles: the shortcuts (C, Delete, Backspace, Space, S, N) work after clicking a radio button, a switch or the zoom slider, and pressing the timeline, the video or the empty space takes the focus out of a text field at once.
- Phones: the pictures on the tool and banner tiles are the desktop pictures made smaller, so nothing is cut off or cramped.
- Video subtitles: a card with only a name (or only a role) no longer blocks the MP4 download, and the timeline shows the name instead of "Empty card".
- Video subtitles: a card or subtitle left blank is removed by itself and never blocks the download.
- Video subtitles: **Delete** and **Backspace** remove the chosen subtitle, card, clip or cut right after clicking its block on the timeline (the text field no longer keeps the keys); while typing they still only edit the text. A cut of the vertical format can now be chosen on the timeline too.

## [0.5.0] - 2026-12-02

### Highlights

Video subtitles grows into a simple **video editor**: several videos on one timeline with fades and crossfades, free trimming and moving, plain subtitles next to the design cards, a safe zone, and text edited right on the video; the MP4 is still made in the browser. The toolkit can be **installed as an app** on a computer and a phone. The brand manual has the **logos of all 15 titles**, the top bar the Õhtuleht logo, and everything was checked down to the smallest phones.

### Added

- Video subtitles: several videos (move, trim, split, fades, crossfades), plain subtitles (type a talk with Enter), a row per card on the timeline, the safe zone, a Centre button, card width, editing text on the video.
- Install the toolkit as an app (computer, Android, iPhone).
- Brand manual: the logos of the 15 titles in colour, white and black, as SVG, PNG and the design team's PDF.
- The Õhtuleht logo in the top bar.

### Changed

- Editors and tools use the whole screen, with an even margin.
- Thin scrollbars; secondary buttons with a soft shade instead of an outline; the dark theme one tone lighter.
- Phones: one-line switches, even button rows, a compact editor bar with a ⋯ button, notes at the top.

### Fixed

- No sideways scrolling on phones; the Android menu; cut-off outlines; shortcuts with a Russian keyboard layout; undo after a plain click.

### In detail


#### Install as an app

- The toolkit can be **installed as an app** on a computer (Chrome, Edge), Android and iPhone: the red Õ icon, its own window, always the latest version. How: `docs/INSTALL-APP.md`.
- Test files of the dev server (`public/__test-*`) are no longer copied into the build, so they are never published.

#### Video editor, step 2: several videos

- Drop or choose **several videos**: they play one after another with a **0.3 s crossfade** of picture and sound at every join; **Add videos** in the top bar (or drop more anywhere) adds them at the end.
- A **Video** row on the timeline: drag a clip to move it, drag its ends to trim it, **S** cuts it in two at the playhead, **Delete** removes it; undo covers it all.
- The MP4 is put together in the browser: the shape of the video the project started with (at most 1080 px on the short side), other shapes fill the frame, the sound mixed with the same fades.
- The timeline shows seven rows at once (the clips, the subtitles and five cards); the video above is a little smaller.
- **Typing on the video** shows the finished drawing itself with a caret, so nothing changes its look while typing.
- Thin scrollbars everywhere; the list of subtitles and cards scrolls inside its panel, keeping the round corners and the place of the icons.
- **Clips have their own place in time**, as in an editing program: move a clip freely (gaps and overlaps are fine), cut from its start with the left edge (the right edge stays) or from its end with the right edge. Two snaps join clips: edge to edge (fade through black) or a 0.3 s overlap (seamless crossfade); a clip never overlaps another by more. Each clip fades in and out at its edges; where two overlap, the later one dissolves over the earlier one. Delete leaves a gap.
- **First show**: a clip's video is put at the playhead and drawn as soon as it has loaded (the preview could stay empty).
- **Menu on Android**: the grey pill now spans all the sections (the last ones stuck out past it).
- Dark mode: the clips on the timeline are a darker grey, so they stand apart from the subtitles.
- **The timeline keeps its length** while clips get shorter (like an editing program); the % button fits it to the video again. It always reaches the last subtitle; the part after the end of the video is shaded.
- **No black preview** when scrolling the timeline: the clips' videos sit under the preview, and the last frame is kept if the browser lets go of one.
- The outline of a chosen subtitle or card is no longer cut at the left of the list.
- The picture keeps the shape of the video the project started with, whatever clip comes first.
- **Dark theme one tone lighter** (ground `#18181b`, panels `#232327`; was `#111113` and `#1b1b1e`; easy to go back in `index.css`).

#### Video subtitles: plain subtitles (step 1 of the video editor plan)

- **Subtitles and Cards**, two tabs in the list: plain subtitles are what people say, white on a dark box at the bottom (a placeholder look until there is a Figma design); cards are the design boxes as before.
- Subtitles share one row on the timeline and never overlap; cards each have their own row under it.
- A new subtitle never overlaps: inside a subtitle (or a run of touching ones) it starts where they end.
- The timeline runs the full width of the page under a smaller video, with four rows in view; empty blocks say "Empty card" or "Empty subtitle".
- **Enter** in a subtitle starts the next one, so a talk can be typed in one go; Shift+Enter is a new line.
- SRT in goes to the subtitles; Download SRT gives the subtitles.
- With subtitles in the video, cards in their usual place sit above them.
- Double-click a subtitle on the video to edit it there, in its own look.

#### Video subtitles: safe zone, width, centring, editing on the video, a row per subtitle

- **Safe zone**: subtitles stay inside 64 px from the left and right and a 1350 px high band in the middle of the picture (a thin dashed frame on a paused video, never in the export); dragging keeps them inside.
- **Width**: the title bar and text box are 640 px wide by default (about two thirds of the 952 px safe zone); type a width or drag the right edge of a chosen subtitle on the video. Name and role go one under the other when they do not fit side by side.
- **Centre** puts a subtitle exactly in the middle of the safe zone (in the open subtitle, or the icon under the video).
- The **Õ mark** sits in the top right corner of the safe zone in every video shape (a taller phone video had it above the safe zone).
- A card **never leaves the safe zone**: near the top it grows downwards as text is added, near the bottom upwards, and it stays inside at the sides too.
- **Double-click a subtitle on the video** to change its text right there; the text box looks exactly like the card (same font, size, colours, spacing) and a one-line chip stays on one line.
- **A row per subtitle** on the timeline: thin rows, no blocks covering each other, no jumping; the timeline keeps its height and the rows scroll inside it, so the video never shrinks.
- **Shortcuts fixed**: Ctrl+Z, S and N work with a Russian keyboard layout too; a click that only chooses a subtitle no longer counts as a step, so Ctrl+Z undoes the last real change; Ctrl+S no longer also splits a subtitle.
- "Other video" is an icon in the toolbar under the video.

#### Phone fixes (feedback with screenshots, 2026-12-02)

- **No sideways scrolling**: the brand manual's tab row (Colours, Logos, Eye, Fonts) was wider than small phones and pushed the whole page; it fits now, and the page can never scroll sideways.
- **Pill switches fit**: on a narrow phone the brand manual tabs drop their icons and the long switches (colour format, PNG width) use less space between the options, so all of them fit on one line; on the narrowest phones a switch wraps neatly with gently rounded corners. Nothing scrolls inside a switch. The top menu still scrolls sideways, without a visible scrollbar.
- **Slide speed** (articles banner, image slider) is a pill switch inside its panel; the buttons ran out of the panel.
- **Notes on phones** come in at the top; at the bottom some browsers cut them off under their own bar.
- **Editor top bar on phones**: the status and a **⋯** button on one row (it opens weight, full size, example, language and theme), and the downloads as one even row under it.
- **The first steps** in an empty banner preview are no longer cut off on a phone.
- **Checked down to 320 px (iPhone SE)**: the colour format and PNG width switches fit on one line (PNG widths without "px", which moved to the heading); the colour downloads are three even buttons, CSS, Tailwind, JSON; every logo card ends in one even row, SVG, PNG and (for the titles) PDF, with the PNG size in the line above.
- **Secondary buttons** have a soft shade instead of an outline, like the fields.
- **Title logos, PDF**: the zip now has only the design team's three print PDFs (colour, black, white), not their SVG and PNG.

#### Editors and tools use the whole screen

- Every banner editor and tool (Articles banner, sliders, header bar, frame and responsive banners, Video subtitles, Image cropper, Movie banner, Gift card) reaches the edges of the screen with the same small margin (12 px) on all four sides, instead of a centred column of at most 1600 px with a big space under it.
- The page behind a full-screen editor no longer keeps space for its scrollbar, so the right edge is the same as the left.
- Video subtitles: wider side columns on very wide screens; the video takes all the height that is left.

#### Title logos in the brand manual

- Brand manual, Logos: **Our titles**, the logos of the 15 magazines and puzzle books, each in colour, white and black: SVG and PNG made on the spot in the brand red, and **PDF**, a zip with only the design team's PDFs for print (CMYK, colour, black and white; kept on the GitHub release `title-logos`, not in git).

#### Brand in the top bar

- The **Õhtuleht wordmark** (red, from `packages/brand`) instead of the "ÕL Toolkit" badge; a click on it goes Home.
- The menu pill has no outline, like the rest of the studio look.
- The browser tab shows the Õ mark.
- The top bar is solid: the page no longer shows through it when you scroll (on some screens the blur behind it did not work and the headline stayed sharp under the menu).

## [0.4.0] - 2026-12-01

### Highlights

A new look for the whole toolkit: calm panels without frames, pill switches, light and dark. A new tool, **Video subtitles**: put a short video in, add the brand subtitle cards on a timeline and download a small MP4, all in the browser. Banner zips open by dropping them anywhere, with a quick edit; slides can be duplicated; every editor has a Full size preview.

### Added

- Video subtitles tool (Tools): timeline, live preview, the Figma card and its animation, the Õ mark, MP4 made in the browser, SRT out and in.
- Full size preview in every banner editor.
- Duplicate a slide in the image sliders.
- Drop a banner zip anywhere on the site to open it; quick edit for an opened banner.

### Changed

- The studio look on every page, in both themes: no outlines, soft fields, pill switches and tabs.
- New layout (v2): a top bar with the sections, Home as the way into them, settings in tabs, pictures of the banners, dotted work area.
- One Articles banner card for desktop and mobile.

### Fixed

- Image slider background in dark mode; editors on laptop widths; the top menu no longer jumps.

### In detail

#### Studio look, the whole site

- **No outlines**: panels, cards and the small boxes inside them are told apart by shade, not by frames; fields have a soft fill and get the red ring only while you type in them (a field with a mistake keeps its red edge).
- **Pill switches** everywhere: the choices in the editors and tools (one pill switch, the chosen option's hint in one quiet line under it), the tabs, the light / dark switch of the preview, the language switch. Option tiles with a description (Image cropper, Gift card) are soft tiles with a red edge on the chosen one.
- Empty states are a quiet shaded note instead of a dashed frame; drop zones keep their dashed edge, because you drop things there.
- **Light and dark** both get the look; the theme switch works in every tool again (the Video subtitles pilot was always dark).

#### Video subtitles (new tool in Tools)

- Put a short video in, place subtitle cards on a timeline (sound wave, drag to move, drag the ends to resize, double-click to add), see them live on the video, and download a small MP4 with the subtitles in the picture. Made in the browser with WebCodecs (Mediabunny), nothing uploaded; H.264 at 2.25 Mbit/s (our HandBrake setting) or 4 Mbit/s, at most 1080 px on the short side, AAC sound copied. The card and its animation follow the Figma design (`subs-1`), with the Õ watermark. SRT out and in. The subtitles are kept in the browser for each video. See `docs/VIDEO-SUBTITLES.md`.
- Drag a subtitle on the video to place it (dashed frame on the chosen one); drag the playhead or the time marks to move through the video; edges snap; Split (S); undo and redo (Ctrl+Z, Ctrl+Shift+Z); **Try examples** with every kind of card in different places. The timeline sits right under the video.
- Studio look: icon buttons with tooltips, a toolbar under the video, and a timeline zoom of − 100 % + with Ctrl + scroll instead of a slider. **Fits one screen** on a laptop or a zoomed 2K screen: the video takes the height that is left above the toolbar and a lower timeline, the subtitle list scrolls in its own column, and the keys are listed in the timeline header.

#### Full size, slider background

- **Full size** button in every banner editor: the page goes dark and the banner shows at its real size (1 px = 1 px) before you download it; a light / dark switch for the articles banner; Esc, the cross or a click outside closes it.
- **Image slider background** like the articles banners: white, in dark mode `#1c1c1c` (phone) or `#0f0f0f` (desktop), with `color-scheme: light dark`. On a dark site the area behind the cube was the browser's own page colour. Golden files of the four slider formats changed in that one rule.
- The cube was tested again: arrows, swipe both ways, the loop from the last slide to the first and back all work; clicks during a turn are ignored until it ends.

#### v2 feedback

- **Home** is the way into the four sections (Content marketing, Tools, Brand manual, Guide): one card each with a short list of what is inside, instead of repeating every banner and tool. A search still shows matching banners and tools as tiles.
- **Same width on every section page**: Content marketing, Tools, the brand manual and the guide use the full width like Home, so the content no longer jumps to a narrow middle column.
- **Top menu does not jump**: every item has the same weight, and the space for the scrollbar is always kept.
- **Article details open on the left**, over the list they came from.
- **Hover picture** opens at once and closes as soon as the pointer leaves the small picture.
- **Dotted ground** behind the whole working area of every editor and tool, not only behind the banner.

#### v2 look, round 2

- **Editors on laptops:** three columns only from 1280 px wide. From 1024 to 1279 px the banner is full width on top and the list and the settings sit in two columns under it (three columns there left the banner about 200 px wide).
- **Tabs** everywhere (brand manual, preview light/dark, editor switches) are the pill switch of the top bar; the active tab used the page colour and almost disappeared on the grey ground.
- **Brand manual:** the format choice (HEX, RGB ...) is a pill switch instead of red buttons.
- **Guide:** the topic cards are clickable as a whole and lift on hover, with "Open →" instead of a red button on every card.
- Dark mode checked on Home, Content marketing, Tools, the brand manual, the guide and the articles editor.

#### Duplicate a slide

- Image slider (desktop and mobile): a **Duplicate** button on every slide adds a copy right after it with the same picture and link, without uploading the picture again. A picture used by several slides goes into the zip once.

#### New look (v2, test copy at /v2/)

- A soft grey ground with white panels that float slightly; red only on the main action; small lift on hover (off when the system asks for less motion). See `docs/REDESIGN.md`.
- Top bar with the sections as a pill switch instead of the side menu.
- Home: the banners as tiles with a small drawing of each; Continue, open a zip and the tools in a column on the right.
- Articles banner editor in three columns: articles left, the banner on a desk in the middle (stays in view), settings in tabs on the right (Campaign, Header, Colours & more). Quick edit puts its panel in the right column.
- An article opens in a **side panel** over the page (like Notion and Linear): its form at a comfortable width, arrows to the previous and next article, close with the cross or Esc. The banner stays in view. On a phone the panel fills the screen.
- **All four banner editors in the same frame:** the list on the left (articles, slider pictures, loop pictures, the responsive versions), the banner on the desk in the middle, settings in tabs on the right (`components/editor/SettingsTabs.tsx`). The header bar keeps its full-width preview (the bar at three widths) on the same dotted desk.
- **Tools in the same order:** the preview on the dotted desk on the left, the settings on the right (gift card turned round to match the image cropper and the movie banner).
- **Every tool and brand page has a small drawing** on its tile; Home, Content marketing and Tools use the same tiles. Page titles are the same plain bold title everywhere.

#### Quick edit for opened banners

- A banner opened from a zip (articles banner or image slider) starts in **Quick edit**: the preview on top, the list of articles or pictures on the left and a small panel on the right (campaign, size, count, **All settings**); on a phone the panel sits above the list. **All settings** shows the whole form; nothing is lost either way. If "things left to do" points at a hidden field, all settings open by themselves. A new banner and "Continue" still open the whole form.

#### One articles banner card; drop a zip anywhere

- Home and Content marketing show **one Articles banner** card instead of a desktop and a mobile one; the Desktop / Mobile switch is at the top of the editor. Old links with `make=articles-mobile` still open the mobile size.
- **Drop a banner zip anywhere on the site** to open it: a full-page sign appears while a zip is dragged over the window. Any banner made here opens, and so do old ones (an old mobile banner opens as the mobile size of the articles banner, ready for Desktop + mobile).
- Fixed: a zip opened from the Home page now opens the editor (it was loaded but stayed on Home).

## [0.3.0] - 2026-11-27

### Highlights

A new **Gift card** tool, **one articles banner for desktop and mobile**, a header bar **logo**, and a faster, friendlier editor: **Ctrl+V** adds a copied article, lists can be **reordered by dragging**, and pictures show **big on hover**.

### Added

- **Gift card** (Tools): an A4 print PDF in CMYK and a small 600x400 e-mail picture for every title, two looks, many cards from one code.
- **Download desktop + mobile** in the articles banner: one zip that is the desktop banner from 1248 px wide and the mobile banner below.
- **Header bar logo** on the right, with an optional height.
- **Ctrl+V anywhere** in the articles editor adds the article copied by the bookmark.
- **Drag and drop** to reorder articles, slides and pictures.
- **Big picture on hover** in every picture list, cut as the banner cuts it.
- **Open a banner you made before** on the first screen, with drag and drop of the zip.
- **Release notes**: `yarn release:notes` and [docs/RELEASES.md](docs/RELEASES.md).
- **Tests** for the zip round trip of every banner kind; `yarn verify` runs every check in one go.

### Changed

- **Mobile image slider** starts as a cube with arrows; nothing black behind the turning cube.
- **Faster opening**: the common pages load quietly in the background; the first download is about 120 KB instead of 318 KB.
- **Same look in every editor list**: same small up, down and remove buttons; the header bar uses the same blocks as the other editors; download buttons of the same rank sit together and look the same.

### Fixed

- The desktop banner never uses the phone picture size.
- Hover picture shows the right crop; the drop line is no longer cut off.

### Removed

- Banner request and Task tracker (another in-house app does this; tag `archive/request-tracker`).
- The GitHub Actions check (GitHub does not start it on this account); use `yarn verify`.

### In detail

#### Fixed (hover picture, drag)

- The big picture of an article shows the crop of the banner being edited (wide on desktop, tall on mobile), not the whole file.
- No small black arrow next to the big picture.
- While dragging, the place to drop is the item's own border turned red, so it is no longer cut off at the edge of the list.

#### One articles banner for desktop and mobile

- New button **Download desktop + mobile** in the articles banner editor: one zip whose page is the desktop banner from 1248 px wide and the mobile banner below that. Each layout keeps its own picture sizes, the ad stays desktop only, and the zip opens again in the editor. The two separate downloads stay. The two templates were split into parts to share them; their output is byte-identical (golden files unchanged), and a new golden file covers the combined page.

#### Editors look alike (step 1)

- Every list has the same small up, down and remove buttons (arrows); the header bar editor uses the same section blocks as the other editors.

#### Checks run on your own machine

- The GitHub Actions check was removed: GitHub would not start it on this account, so every pull request showed a red mark. The same checks are one command, `yarn verify`, run before every merge.

#### Image slider, mobile

- A new mobile slider is a **cube with arrows** by default (was: slide, no arrows). Opened zips keep their own settings.
- **No black behind the cube:** the page behind the slider is transparent, so the site background shows while the cube turns. Golden files of the four slider formats changed in that one rule (`background:#000` to `background:transparent`).

#### Drag and drop to put things in order

- Articles, slider pictures, picture-loop frames and responsive-banner pictures can be dragged by the grip (six dots) to a new place. The up and down buttons stay for the keyboard. One shared helper (`components/editor/useDragSort.tsx`), no library.

#### Big picture on hover

- Rest the pointer on a small picture in a list (articles, slider pictures, picture-loop frames, responsive pictures) and a big version opens next to it, so the text in a picture can be read (`components/editor/ZoomPicture.tsx`).

#### Release notes

- `yarn release:notes` writes GitHub-style release notes from the merged pull requests since the last version, grouped as New, Faster, Fixed, Under the hood; how to make a release is in `docs/RELEASES.md`.

#### Ctrl+V adds the copied article

- In the articles banner editor, pressing Ctrl+V anywhere (no field selected) adds the article the bookmark copied: no click in the box and no button. Pastes into fields and text that is not from the bookmark are left alone.

#### Header bar: logo on the right

- A logo can be added at the right end of the bar (PNG, WebP, JPG or SVG). Its height is optional: empty uses the usual 28 px, any other value from 8 to 46 px. It is saved in the zip (`logo.<ext>`) and comes back when the zip is opened again. A bar without a logo is byte-identical to before.

#### Interface order

- **Downloads of the same rank sit together and look the same:** the gift card PDF and e-mail picture buttons are now side by side, both red (`moreDownloads` in `ToolShell`).
- **Open a banner you made before** is now a strip on the first screen (under "Continue where you left off") and on Content marketing, with drag and drop of the zip (`components/editor/OpenZipCard.tsx`). It was a card at the end of the banner list.

#### Tests for opening saved banners

- `yarn test` also runs `apps/generator/test`: every banner kind is built as a zip and opened again the way "Open a banner you made before" does it, and must give the same kind and settings.

#### Faster opening of banners and tools

- The start screens, the banner editor and the banner code are fetched quietly in the background while the first screen is shown (`prefetchCommon` in `App.tsx`), so the first click does not wait for a download. Heavier pages (gift card, brand manual, guide) still load when opened.

#### Checks on every pull request

- A GitHub Actions workflow (`.github/workflows/checks.yml`) runs the type checks, tests, build, banner script size, first-load script budget (`tools/check-bundle.mjs`, 90 KB gzip) and the document link check. It publishes nothing.

#### Gift card (new tool in Tools)

- **PNG for e-mail made small in the tool:** at most 256 colours (lossless for this flat artwork) and OxiPNG: 4 to 6 KB at 600x400 instead of 17 to 24 KB (14 to 18 KB instead of 61 to 72 KB at 1200x800). The tool tells the size.
- **PDF in CMYK:** the whole PDF is DeviceCMYK (pure black 0,0,0,100, greys black ink only, white no ink, other colours by a plain formula without black ink for saturated colours); exact brand values can be added as `cmyk` in `titles.json`.
- **Logos on the title's colour:** set for each title in `titles.json` (`onColour`, `textOnColour`). The logo's colours are not changed except for Naisteleht, Naisteleht 55+ and Naistelehe ristsõnad (title colour and white exchanged); the other boxed logos keep their own colours with a thin white edge; text logos use the white version; Ripsik is white on orange.

- Makes a gift card for any of the 16 titles: an **A4 PDF** (vector, flat RGB, one page per card, optional back page with the logo) and a **600x400 picture for e-mail** (PNG, or 1200x800). Choose the title from its logos, write the header, one secret code and the number of cards (the tool adds -1, -2, ... to the code), the e-mail for the order and the date. The page is the card (no frame, no cut-out, no shadow): one centred column with the logo, the header, a **code block with a dashed outline** and the sentences; two looks with exactly the same layout (light: a 6 % tint of the title's colour; colour: the title's colour with the white or black version of the logo), chosen in the form. The e-mail picture is only the logo and the code, in big type. The printed card is 1.2 times larger than the first design (still A4), the whole PDF is CMYK (pure black 0,0,0,100, greys black ink only, white no ink, other colours converted by a plain formula), and the light page is a cleaner, paler tint. Doc: `docs/GIFT-CARD.md`.
- New in `packages/brand`: `titles/` and `titles.json`, the logos of all titles (coloured, white and black versions), SVGO-optimised, with the old red `#E3000F` replaced by the brand red `#F50000` (`yarn workspace @ohtuleht/brand import-titles`).
- New in `packages/templates`: `giftcard.ts` (layout, SVG path reading, text as outlines) and `pdf.ts` (PDF writer); 19 new tests. New dependencies: `opentype.js` (reads the font files, loaded only when the tool opens) and `@fontsource/inter` (static Inter files).

#### Lighter and simpler (2026-11-16, tested as "v2" next to the old version, then merged)

- **Removed:** Banner request and Task tracker (another in-house app will do this). Kept in the tag `archive/request-tracker`.
- **Lighter:** pages, the banner code and the chosen language are loaded when needed. First download about 120 KB gzip (was 318 KB).
- **Tests:** `yarn test` checks every banner format against a golden file and pins the picture, colour, validation and fade rules.
- **Weight meters** never stop a download. Above the guide value (100 KB articles and slider, 150 KB picture loop, 250 KB per version of the responsive banner) the pill and the bar turn **yellow** (the bar was red).
- Removed the 10 MB podcast bundle from `tools/legacy` (kept in the tag `legacy-podcast`); `shadcn` moved to dev dependencies.
- A wrong guide topic in the address still opens the guide's start page, but the address keeps the wrong topic.

#### Documentation and refactor preparation (2026-11-16)

- New `docs/REFACTOR.md`: measured weight of the site, what repeats in the code, and a phased plan (safety net, weight, one banner model, one editor frame, routing, templates, hosting) with a ready prompt per phase.
- `docs/ARCHITECTURE.md` rewritten to match the code (five banner kinds, zip contents, article pictures, how to add a banner type). `docs/AI-ASSISTANT.md` rewritten (which model for what, start prompts, token advice). `CLAUDE.md`, the READMEs, `ROADMAP`, `TRANSFER`, `CONTRIBUTING`, `WORKFLOW` and `BANNERS` (new section "Article pictures") brought up to date.

#### Articles banner: pictures (2026-11-11)

- Each article has its own picture for **Desktop** and for **Mobile**. Mobile starts as the automatic `/webp/48/` crop; when that crop is wrong, paste another address or **upload a picture** for that article (#161).
- Uploaded article pictures are optimised in the browser, saved in the zip as `pic-<id>.<ext>` and read back by Upload zip (#161).
- The desktop banner never uses the phone size: a `/webp/48/` link becomes `/webp/54/`, also when an older zip is opened (#162). This replaces the link rewrite of #159, which had written phone links into the desktop field.
- New articles, pasted or added by hand, go to the top of the list (#161).
- Mobile banner: 8 px between the label and the title (was 4 px) (#160).
- Picture loop: the zip name always carries the size, `name_970x250_date.zip`, also for a responsive banner (#158).

#### Responsive banner

- New banner type in Content marketing: **Responsive banner, 200 px**. Always 200 px high, as wide as its place (320 to 700 px). A small version (made 540x200, safe zone 320, shown up to 540 px wide) and a large version (700x200, safe zone 540, above 540), each a muted looping video (no controls; the first frame becomes the still) or pictures (one still, two or more fade into each other with the solid fade of the picture loop). Chosen by the banner's own width, only the shown version is loaded. Pictures at 1x or 2x accepted, with a warning for other shapes; the safe zone can be drawn on the preview. Doc: `docs/RESPONSIVE-BANNER.md`.
- The picture loop's fade is now one reusable function (`groupAnimationCss`).

#### Picture loop banner

- New banner type in Content marketing: **Picture loop**, pictures (PNG, JPG, WebP) that fade into each other in place of a GIF. Fixed size or responsive (100% wide), fit (fill, whole picture, stretch), a colour and/or picture background under transparent PNGs, time per picture and fade, repeat forever or a number of rounds, pause on hover, optional reduced-motion. The fade keeps the old picture solid until the new one is fully in, so the background never shows and nothing jumps. Pure CSS. Zip with the settings embedded, opens again. Doc: `docs/FRAME-BANNER.md`.

#### Handover preparation (2026-11-02)

- Documentation rewritten for the handover to IT: new README, docs index (`docs/README.md`), `docs/TRANSFER.md` (owners, accounts, moving the repository and the API, first week), `docs/AUTH-MICROSOFT.md` (Microsoft login, sending mail as the person, who sees what), `SECURITY.md`, `docs/AI-ASSISTANT.md`. `docs/CLOUDFLARE.md`, `docs/DEPLOY.md`, `docs/ROADMAP.md`, `docs/TASK-TRACKER.md`, `CONTRIBUTING.md`, `CLAUDE.md` and the package READMEs brought up to date.
- Removed `docs/HANDOFF.md` and `docs/RECOMMENDATIONS.md` (their content moved into the new documents).
- Old tools: the rebuilt ones (image cropper, movie banner, article scrapper) removed; the rest archived in `tools/legacy/`. The tag `legacy-tools-final` keeps the old state.
- `yarn docs:check` checks every link and anchor in the Markdown files.

## [0.2.5] - 2026-10-30

Arrows in the main campaign colour with a smaller chevron; the mobile label keeps its colour in dark mode.

- Mobile articles banner: the label (a block with text on it) keeps its colour in dark mode; only the desktop banner, where the label colour is the text colour, lightens it. The Colours panel has no separate dark label colour for the phone banner.
## [0.2.4] - 2026-10-30

Banner arrows are solid (full strength, a darker square), with the chevron at its old size; corrects 0.2.3.

- Banner arrows are solid: the whole button at full strength on an 85 % solid 32 px square. In the articles banners the square takes the main campaign colour (as the header does) and the chevron is white or dark, whichever reads on that colour; in the image slider the square is a neutral dark. The chevron is a bit smaller and has no outline. Hover darkens the square slightly and nothing moves.
## [0.2.3] - 2026-10-30

Banner arrows are easier to see.

- Banner arrows are easier to see: a big, bold white chevron with a thin dark outline at full strength (it was a pale, half-transparent one), on a smaller 32 px square; the square gets darker on hover and nothing moves.
## [0.2.2] - 2026-10-30

Neutral slider arrows in the articles banners.

- Articles banners: the slider arrows are neutral (a dark translucent square with a white chevron, 32 px, inside the first and last card), the same as in the image slider, instead of squares in the main colour. One shared definition in `packages/templates/src/arrows.ts`.
## [0.2.1] - 2026-10-30

Fix: old phone banners keep their own slide timing when converted.

- Fixed: old phone banners opened with a 3 ms delay between slides (the importer read Swiper's own default `delay:3e3` as `3`) and a 300 ms transition. The importer now ignores the Swiper library and any delay under half a second, so the banner's own 2500 ms and 500 ms are kept.
## [0.2.0] - 2026-10-30

Date stamps in file names, old phone and fixed-row banners open in the tool, and a logo on the right of the header.

- Articles banners: an optional **logo on the right of the header** (desktop and mobile), 30 px high, always right-aligned with the same 16 px padding as the text on the left.
- Every generated file has the date in its name (`name_1250x400_30oct26.zip`): articles, image slider and header bar zips, movie banner zips, cropped pictures and brand eye files.
- Old banners open in the tool: the old phone banners (600x500 "Kuubik", also when a script makes the slides) become the new mobile articles banner; a fixed row of articles listed in `array.js` (Tamrex) becomes the normal articles banner. The old "cannot open the mobile banner" message is gone.

## [0.1.0] - 2026-10-30

First release: banner generator (articles desktop and mobile, static ad), image slider (desktop and mobile), header bar, tools (image cropper, movie banner, article scraper, picture link converter), brand manual (colours, logos, fonts, eye), Estonian interface, picture optimiser, home page.

- **Image slider** banner (#36), desktop 1250x400 and mobile 600x500 in one campaign (switch with the monitor and phone icons). A background picture with a slider of 300x250 or 600x500 pictures; one link for all slides or a link per slide; a link on the background; an empty link uses the ad system's `clickTag`. Slider position, size, gap, slides shown and arrows are editable. The phone banner has no background: each picture fills the whole 600x500 banner. Effects: **Arc** (a carousel, the slides stand on a ring that turns; desktop) and **Cube** (mobile), in a separate 1.7 KB script `fx.js` only banners that use them carry. Old Dacia/Renault image slider zips open in the tool (background, slides, links, position).
- **Static ad** (#35): a switch on the desktop articles banner adds a fixed ad on the right with its own link; the slider then shows 3 articles. Old banners with an ad open with it kept.
- **Picture optimiser**: header, ad, background and slide pictures, and the pictures of old zips, are optimised in the browser with jSquash (the codecs of the Squoosh app); the original is kept when the result is not smaller.
- Editors: the desktop / phone switch is two icons with a clear active state; switching sizes does not move the page; loading indicators for the preview, pictures, the example and opening a zip; no movement animations; round, centred icon buttons on phones. Home, Content marketing and Tools use the same card with aligned buttons; banner types are named "..., desktop" and "..., mobile" and sit in pairs.

- Brand manual: **Eye** tab, a generator for the brand eye (filled or outline, looks, turns, peeking, PNG and SVG, safety rules). (#121)

- Tools: **Article scraper** (bookmark gives title, lead, link and picture link with Copy buttons) and **Picture link converter** (CMS picture links to /54/ and /48/), with a Brand manual strip. New Marketing group on Home. (#117, #118)

### Removed
- The custom "Publish to GitHub Pages" workflow (it failed on every push). The site is served from the `gh-pages` branch by GitHub's own Pages job.

### Added
- Home page (issue #115): the site opens on an intro with cards for every banner, tool and brand page, tips and the "Continue" card; a plain address always opens it (the app no longer jumps to the last used section). New menu item "Home", link `?section=home`.
- Fonts tab polish (issue #111): rules on top in a highlighted box, direct font downloads (zip with TTF files and license), cards aligned on shared rows, the comparison and example blocks removed.
- Brand manual: **Fonts** tab (issue #109) with Fira Sans, Fira Sans Condensed and Inter: samples, weights, Estonian letters, copyable CSS, a narrow-column comparison, a news card in use and rules of thumb. Fira Sans Condensed is added to the app (`@fontsource/fira-sans-condensed`).
- Direct links (issue #105): the address follows the section, tool, brand tab and language (`?section=tools&tool=movie-banner&lang=et`); a link can open a new banner of a given type; browser Back and Forward work. See README, "Direct links".
- Interface helpers (issue #103): unfinished banner or header bar is kept in the browser with "Continue where you left off" and a warning before leaving; Ctrl+S downloads; the last section is remembered. Image cropper: paste with Ctrl+V, wheel/pinch/slider zoom, JPG size on the button. Movie banner: drop files, zip size check, remembered settings, **pause button** next to mute, and the banner link is now required (the second version may have its own).
- Brand manual: logo cards have room under the size line; the clear-space note is plain text (issue #101). Blurred background of the image cropper also works in browsers without canvas filters. Pages publishing by hand (`docs/DEPLOY.md`).
- Same page header (icon, title, intro) on Content marketing, Tools and Brand manual; the three steps on Content marketing sit in their own band (issue #97).
- GitHub Pages workflow and `docs/DEPLOY.md` (needs a one-time setup by the repository owner).
- Estonian interface with an EN/ET switch in every top bar (issue #95): navigation, banner editor, header bar, brand manual, tools, messages and problem lists. English stays. Choice is remembered. See docs/LANGUAGES.md.
- Movie banner tool (issue #92): video on a background picture, two zips (1250 and 1280), live preview, mute button. Replaces `tools/movie banner generator` (old folder kept).
- Tools section in the side navigation. Image cropper (issue #91): picture onto 1920x1080 with 4 modes, drag, blurred or colour background, JPG download. Replaces `tools/image cropper` (old folder kept).
- Mobile articles banner (issue #37): full-width page, fixed 267x400 cards with the next card peeking in, pagination dots, light and dark; phone width switch in the preview; Desktop/Mobile switch in the editor keeps all content. Runtime gains optional dots. Category label on every card, as on desktop.
- Opening old Swiper banner zips (issue #34): slides, colours, header and slider options are read; a dialog lists what to check; header option "The picture already has the text on it" for pictures with baked-in text.
- Banner generator for Articles 1250x400, dependency-free runtime without Swiper (1.7 KB gzip), bookmarklet v2.
- Header bar tool: 100% x 46 px bar for theme pages, preview at three widths, iframe code, zip re-open.
- Brand manual: 33 colour swatches (copy, contrast, token export) and 6 logo variants (SVG, PNG, safe zone, zip).
- Brand fonts and colours in the interface; light and dark theme; own colour picker.
- `CLAUDE.md` and `docs/HANDOFF.md`: rules, state, next steps, start prompts, new-computer checklist, compact instructions.
- Task tracker module spec and roadmap Phase 4.
- Documentation set: README, roadmap, workflow, architecture, banner specs, brand manual, header bar, bookmarklet guide, recommendations.
- Issue and pull request templates.
- Legacy banners and tools imported unchanged.

### Changed
- Final review: unused import and unused texts removed, shared helpers for file sizes and copying, the compiler now rejects unused code (`noUnusedLocals`, `noUnusedParameters`).
- Editor stays short with many articles: each article is one line until opened (one open at a time); on wide screens the articles sit on the left and the campaign, header and advanced settings on the right, and the article list scrolls inside its own box.
- Example banner is now as plain as possible (solid colour header, default labels). Default slide time is 3 seconds.
- Automatic header text colour: brand rule on brand colours; other colours get white unless they are light (luminance above 0.55 or HSL lightness above 0.78).
- Documentation brought in line with the built state (2026-10-29).
