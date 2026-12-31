# NeuroSync Design System (`DESIGN.md`)

## Visual World — Daylight Clinical Studio & Neutral Graphite

NeuroSync is an **Operate-mode** real-time EEG telemetry application designed for university lecture halls and student study desks. Rather than stacking bordered dark-slate cards vertically, the redesigned interface uses a **persistent Sidebar App Shell** paired with clean hairline-divided architectural surfaces and dual themes:

- **Light Mode (Default — Daylight Clinical Studio):** Cool alabaster canvas (`#f6f7f9`), subtle sidebar rail (`#fbfcfd`), pure white work surfaces (`#ffffff`) separated by crisp `1px` hairlines (`#e5e8ef`), and deep slate-ink typography (`#0f172a`).
- **Dark Mode (1-Click Toggle — True Neutral Graphite):** Neutral carbon canvas (`#0b0c0f`), graphite panels (`#14171f`), subtle `rgba(255, 255, 255, 0.08)` borders, and zero muddy blue-slate glow clutter. Theme preference persists in `localStorage` (`neurosync-theme`) with an inline `<head>` script preventing flash on load.

## Spatial Architecture

| Surface | Layout Topology |
|---|---|
| **Entry (`RoleSelection`)** | Asymmetric 2-column split: brand thesis + calibrated 4-channel EEG montage schematic on the left, clean architectural workspace launcher on the right. |
| **App Shell (`AppShell`)** | Persistent `248px` left sidebar (role switcher, vertical nav, live EEG engine card, Light/Dark toggle, Home) + compact `58px` sticky top bar housing inline scenario/pause/upload controls. Collapses to an Escape-dismissible drawer below `960px`. |
| **Instructor — Live Cohort** | Hairline 4-metric strip + compact inline intervention banner + asymmetric Master–Detail split (`6×4` classroom grid + proportional 100% stacked distribution bar on the left; sticky `336px` Node Inspector & Stress Watchlist rail on the right). |
| **Student — Live EEG** | Waveform-first split stage: `304px` interactive 4-channel EEG oscilloscope (`TP9`/`AF7`/`AF8`/`TP10` toggles) immediately above the fold beside a compact live state & recording rail, followed by Welch PSD bands and a hairline `2×2` neuroscience ratios grid. |
| **Focus Trainer & Biofeedback** | Split studio stages pairing the live interactive gauge or GPU-composited (`transform: scale`) breathing pacer with a hairline-divided scoreboard / live EEG biofeedback rail. |
| **Model & DSP Lab** | Hairline spec strip + `4×2` DSP pipeline flow + classifier comparison, semantic confusion matrix with per-class recall, formatted feature weights, and Muse 2 clean-epoch audit. |

## Color Tokens

Defined in [`wellbeing-ui/src/styles/neurosync.css`](wellbeing-ui/src/styles/neurosync.css) and mirrored in [`wellbeing-ui/src/lib/theme.ts`](wellbeing-ui/src/lib/theme.ts). Every normal text token maintains ≥ 4.5:1 contrast in both Light and Dark themes:

| Role | Light Surface / Text | Dark Surface / Text | Usage |
|---|---|---|---|
| Canvas / Panel | `#f6f7f9` / `#ffffff` | `#0b0c0f` / `#14171f` | Page background & primary surfaces |
| Primary / Muted Ink | `#0f172a` / `#5a6578` | `#f3f4f6` / `#8b93a4` | Headings, values, captions, axis ticks |
| Focus | `#2563eb` / `#1d4ed8` | `#3b82f6` / `#7db4ff` | Focus state, Instructor accent |
| Calm / Alpha | `#0d9488` / `#0f766e` | `#14b8a6` / `#5eead4` | Calm state, Alpha band, Student accent |
| Stress / Overload | `#e11d48` / `#be123c` | `#f43f5e` / `#fda4af` | Elevated stress, destructive actions |
| Engagement | `#0284c7` / `#0369a1` | `#0ea5e9` / `#7dd3fc` | Spectral engagement, replay pill |
| Live / Verified | `#059669` / `#047857` | `#10b981` / `#6ee7b7` | Active connection, matched GT, selected model |
| Warning | `#d97706` / `#b45309` | `#f59e0b` / `#fcd34d` | Attention dip, paused indicator |

## Typography & CSS Architecture

- **UI Sans (`Figtree`, 400–700):** Headings, body, labels, navigation.
- **Telemetry Mono (`JetBrains Mono`, 400–600, `tabular-nums`):** Exclusively for numeric measurements, timestamps, frequencies, electrode codes, and ML metrics.
- **Unlayered CSS Override Strategy:** Because `wellbeing-ui/src/index.css` is a frozen Tailwind v4 snapshot without a Tailwind build plugin, all layout, theme, responsive (`1180px`, `960px`, `640px`), and component styles live in `wellbeing-ui/src/styles/neurosync.css`. `.dark` is applied solely on `<html>` so `html.dark` overrides `index.css` `.dark` cleanly.

## Accessibility & Performance

- Skip link, semantic landmarks (`<aside>`, `<header>`, `<nav>`, `<main>`), single-control workspace buttons, `aria-pressed` toggles, `aria-sort` table headers, Radix `AlertDialog` confirmation before deleting SQLite history, and `prefers-reduced-motion` support.
- Route- and view-level `React.lazy` splitting, GPU-only breathing animations (`transform: scale`), and centralized stream status polling inside `AppShell`.
