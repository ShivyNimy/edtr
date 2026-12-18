# edtr — Friendly Browser Video Editor

**edtr** is a fast, beginner-friendly, 100% client-side video editor built with React, TypeScript, Tailwind CSS, Zustand, HTML5 Canvas, and Web Audio. Everything stays private in your browser — no sign-up, no watermarks, and no uploads.

## Features

### Tactile "Cutting Mat" Studio UI
- **Daylight Cutting Mat & Darkroom themes** — warm archival dot-grid paper mat with floating studio cards, Risograph pigment-coded media families, Signal Persimmon hardware-style pressable buttons, analog mixing-desk faders, and one-click Darkroom toggle.
- **Floating Creative Toolbelt & On-Demand Sheets** — no cramped permanent sidebars; pick any tool from the centered floating pill belt to pop open a rounded craft sheet beside the frame, and dismiss it anytime with `×` or `Esc`.
- **Dual Storyboard ⇄ Tracks Reel Deck** — arrange numbered Polaroid-style scene cards with one-click reorder arrows and transition buttons between cuts, or flip straight to precision multi-track editing (plus a 1-click collapse toggle for a bigger preview).
- **Viewfinder-Framed Stage & Floating Transport Capsule** — registration corner brackets, editorial director’s-slate empty state, and a hardware-style floating play/timecode capsule.
- **20-Second Interactive Guided Tour** — highlights the floating toolbelt, preview frame, reel deck, and export button with plain-English tips.
- **Contextual Quick-Action Pill Bar** — floats above the preview whenever a clip is selected for instant Split, Looks, Motion, Blur Bars, Freeze Frame, Float Above, Mute, Duplicate, and Delete.
- **Floating Accordion Inspector (Dial Card)** — glides open when you select a clip (or click **Canvas / Tune**), with collapsible plain-English sections and a mobile slide-over drawer.
- **5 Ready-Made Templates** — *Weekend Highlight* (16:9), *Quick Reel* (9:16), *Product Promo* (1:1), *Photo Story* (16:9), and *Tutorial Intro* (16:9), all packed with animated scenes and built-in music.
- **My Reelbook & Backups** — switch between up to 16 autosaved projects in your browser, duplicate projects, or export/restore `.edtr.json` backup files.

### Media, Recording & Built-In Assets
- **Drag-and-drop import** — add MP4, WebM, MOV, PNG, JPG, MP3, WAV, and more (filterable by *All / Video / Photos / Audio*).
- **Built-in Camera, Screen & Voiceover Recording** — webcam (with mirror toggle) and screen/tab capture with a 3-2-1 countdown and mic toggle, plus one-click microphone voiceover recording.
- **11 Procedural Animated Scenes & 8 Synthesized Audio Tracks** — zero external URLs or network assets required.

### Editing, Captions & Visual Polish
- **Direct-manipulation canvas** — drag overlays with center snap guides, resize from corners, rotate with a 15°-snapping handle and live angle badge, toggle a rule-of-thirds safe-area grid, and double-click text to edit inline.
- **Multi-track timeline** — drag, trim, magnet-snap (including to chapter markers), split (`S`), trim start/end to playhead (`[` / `]`), freeze frame (`F`), ripple delete (`Shift+Del`), **Close Gaps**, layer ordering, mute/hide/lock tracks, zoom/fit, and right-click context menu.
- **Captions & Subtitles** — turn any script into auto-paced timed captions, dictate via browser `SpeechRecognition`, choose from 5 caption styles (*Apply to All*), edit inline, and import/export `.srt` files.
- **Chapter Bookmarks** — press `B` to drop colored bookmarks on the ruler, click to jump, double-click to rename, right-click to remove, and copy formatted YouTube chapter timestamps.
- **Crop, Shapes & Picture-in-Picture** — 4-edge crop, quick aspect crop presets, 6 cutout mask shapes (*Normal, Soft Box, Circle, Arch, Heart, Star*), 7 one-click PiP / split-screen layouts, and **Blur Bars** (`blur-fill`) background fill.
- **Looks, Color & Animated Overlays** — 12 one-click filters, **Auto-Enhance**, brightness/contrast/vibrance/warmth/hue/blur, vignette, film grain, cinema movie bars, **Apply to All Clips**, and 6 animated overlay effects (*Sparkle Dust, Gentle Snow, Confetti Pop, Floating Hearts, Retro Film*).
- **Transitions & Ken Burns Zoom/Pan** — intro/outro transitions (*Apply to All*) plus 7 smooth camera motion presets (*Zoom In/Out, Pan Left/Right/Up, Gentle Float*) with strength control.
- **Audio Controls** — volume up to 200%, fade-in/fade-out on both audio and video clips, detach audio from video, playback speed (`0.25×`–`4×`), and one-click **Lower Music for Voice**.
- **Flexible Export** — full video or custom `From`–`To` time range, 480p / 720p / 1080p, 30 / 60 fps, MP4/WebM (based on browser `MediaRecorder` support), PNG frame snapshot, `.srt` download, and YouTube chapter copy.

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Space` | Play / pause |
| `S` | Split clip at playhead |
| `[` / `]` | Trim clip start / end to playhead |
| `Del` / `Backspace` | Delete selected clip (leave gap) |
| `Shift + Del` | Delete & close gap (ripple delete) |
| `F` | Insert 2.5s freeze frame |
| `B` | Add chapter bookmark |
| `G` | Toggle alignment grid |
| `Ctrl/Cmd + Z` | Undo |
| `Ctrl/Cmd + Shift + Z` | Redo |
| `Ctrl/Cmd + D` | Duplicate selected clip |
| `←` / `→` | Nudge playhead 0.1s |
| `J` / `L` | Jump back / forward 1s |
| `M` | Mute / unmute preview |
| `Ctrl/Cmd + Scroll` | Zoom timeline |

## Development

```bash
npm install
npm run dev        # Start Vite dev server on http://0.0.0.0:5173
npm run typecheck  # TypeScript strict check
npm run test       # Run Vitest unit tests
npm run build      # Production build to dist/
```
