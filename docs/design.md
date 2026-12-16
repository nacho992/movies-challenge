---
version: '1.0'
name: 'Liquid Glass — Violet Dark'
description: 'Dark-only violet palette with liquid glass chrome: translucent panels, 14–24px blur, iridescent accents and 160–600ms spring motion. Applied to chrome only, never to media grids.'
mode: 'dark-only'
colors:
  bg: '#1e1624'
  bg-soft: '#2a2030'
  surface: '#2c242c'
  surface-raised: '#372c3e'
  accent: '#aa0fe4'
  accent-strong: '#7d0aa8'
  text: '#f5f1f7'
  text-muted: '#b8a9c2'
  text-dim: '#8d7d99'
  border: 'rgba(255, 255, 255, 0.10)'
  danger: '#ff5c6c'
  warning: '#ffd43b'
  success: '#4ade80'
typography:
  family: 'Poppins'
  display: { size: 'clamp(2rem, 1.4rem + 2.6vw, 3.4rem)', weight: 600 }
  h2: { size: 'clamp(1.5rem, 1.2rem + 1.2vw, 2.2rem)', weight: 600 }
  body: { size: '1rem', weight: 400, lineHeight: 1.6 }
  label-caps: { size: '0.75rem', weight: 600, letterSpacing: '0.08em' }
radii: { xs: '0.25rem', sm: '0.5rem', md: '0.875rem', lg: '1.25rem', pill: '999px' }
motion:
  fast: '160ms'
  base: '240ms'
  slow: '480ms'
  slower: '600ms'
  easeOut: 'cubic-bezier(0.2, 0.8, 0.2, 1)'
  spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)'
---

## Overview

Liquid Glass is depth through translucency: the chrome floats above the content instead of
sitting beside it. Glassmorphism stopped at a static frosted panel; this system keeps the
material alive by letting it respond to scroll and hover over 160–600ms.

Three rules define it here:

1. **Glass is chrome, not content.** Navigation, popovers, dialogs, toasts and the tab bar are
   translucent. Posters, text blocks and grids are never blurred.
2. **The accent is light, not paint.** The violet (`#aa0fe4`) glows through gradients, sheens and
   focus rings; it does not flood large surfaces.
3. **Motion is weight, not decoration.** Spring easing and short lifts imply mass. Only
   `transform` and `opacity` are animated.

## Colors

Dark-only palette. `--color-bg` is the canvas; every glass surface is a translucent step of it.

| Token                    | Value     | Use                                |
| ------------------------ | --------- | ---------------------------------- |
| `--color-bg`             | `#1e1624` | Page canvas                        |
| `--color-bg-soft`        | `#2a2030` | Raised sections, nav menu fallback |
| `--color-surface`        | `#2c242c` | Cards, inputs at rest              |
| `--color-surface-2`      | `#372c3e` | Hover on solid surfaces            |
| `--color-primary`        | `#aa0fe4` | Accent: active tab, CTA, focus     |
| `--color-primary-strong` | `#7d0aa8` | CTA hover (darkened)               |
| `--color-text`           | `#f5f1f7` | Primary text                       |
| `--color-text-muted`     | `#b8a9c2` | Secondary text, nav links          |
| `--color-text-dim`       | `#8d7d99` | Metadata, placeholders             |
| `--color-danger`         | `#ff5c6c` | Errors                             |
| `--color-warning`        | `#ffd43b` | Warnings, rating stars             |
| `--color-success`        | `#4ade80` | Success                            |

Iridescence is a single gradient token, `--gradient-iridescent`, built from accent violet,
indigo and cyan. It is used at small scale (hover underline, sheen) and never as a large fill,
because white text over its cyan stop fails contrast.

**Hard exceptions:** `#000` in the trailer iframe is video letterboxing, not palette. White text
on `slides-videos` sits over a scrimmed image.

## Typography

Poppins across the board, loaded from Google Fonts in `src/index.html`. There is no monospace
face in this system; technical values reuse the body font.

- **Display / hero:** 600, `clamp(2rem, 1.4rem + 2.6vw, 3.4rem)`, tight tracking, balanced wrap.
- **Body:** 400, `1rem / 1.6`, max 65ch per line.
- **UI labels / captions:** 0.75rem, 600, `letter-spacing: 0.08em`, uppercase.
- **Section titles:** 600, with a 0.25rem accent bar rendered via `::before`.

Chromatic aberration is allowed on the hero title only: a 1px magenta/cyan `text-shadow` via the
`chromatic-text` mixin. Applying it to body copy is a legibility defect.

## Layout

- CSS Grid and Flexbox. Max width `80rem` (1280px) with `clamp(1rem, 3vw, 2.5rem)` side padding.
- Spacing base unit `0.5rem`. The scale runs `--space-1` … `--space-12`.
- Poster grids use `repeat(auto-fill, minmax(clamp(8.5rem, 14vw, 11rem), 1fr))`. The
  "no three equal columns" rule from marketing layouts does **not** apply to media grids; it
  applies to editorial sections.
- All multi-column layouts collapse below 768px.
- z-index contract: base `0` / sticky nav `100` / overlay `1000` / toast `1200`.

## Elevation & depth

Three glass levels, all implemented by the `glass()` mixin:

| Level  | Background             | Blur | Used by                        |
| ------ | ---------------------- | ---- | ------------------------------ |
| soft   | `rgb(30 22 36 / 0.55)` | 14px | Sticky nav at rest, tab bar    |
| base   | `rgb(30 22 36 / 0.72)` | 14px | Nav when stuck, dialog panel   |
| strong | `rgb(30 22 36 / 0.80)` | 24px | Popovers, search panel, toasts |

Every glass surface carries `--glass-border` (1px, white 12%) and `--glass-sheen`
(`inset 0 1px 0`) to fake a lit top edge.

**Forbidden:** `backdrop-filter` on media cards. A grid renders 20–40 cards at once; blurring
all of them exhausts the mobile GPU budget. Cards get a border plus a single sheen gradient
(`::after`) instead, which reads as glass at a fraction of the cost.

Fallbacks: `@supports not (backdrop-filter)` and `prefers-reduced-transparency: reduce` both
degrade to the opaque `--glass-bg-strong`.

## Motion

| Token               | Value                               | Use                      |
| ------------------- | ----------------------------------- | ------------------------ |
| `--duration-fast`   | `160ms`                             | Color, border, focus     |
| `--duration-base`   | `240ms`                             | Hover lift, enter, tabs  |
| `--duration-slow`   | `480ms`                             | Hero slide transition    |
| `--duration-slower` | `600ms`                             | Hero image zoom          |
| `--ease-out`        | `cubic-bezier(0.2, 0.8, 0.2, 1)`    | Default deceleration     |
| `--ease-spring`     | `cubic-bezier(0.34, 1.56, 0.64, 1)` | Card hover, button press |

- Hover: `translateY(-4px)` on cards, `-1px` on buttons; `:active` presses to `+1px`.
- Entry: fade plus a 4–8px translate. No layout-triggering properties.
- The hero still drifts with a 9s `transform` keyframe (alternating direction per slide) and
  freezes on hover, matching the autoplay pause. Reduced motion disables it outright.
- GSAP owns exactly two surfaces: the poster deck (tilt, deal-in) and the image viewer
  (`Flip` from the poster). Both live in the lazy details chunk, mirror the tokens above in
  `shared/anim/gsap.ts` and skip every tween under `prefers-reduced-motion`.
- `prefers-reduced-motion: reduce` collapses all animation and transition duration to `0.01ms`
  in `_reset.scss`.

## Components

| Component        | Implementation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Primary button   | Accent fill, sheen, spring lift on hover, 1px press. No outer glow.                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Ghost button     | Muted text, `rgb(255 255 255 / 0.06)` hover fill.                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Cards            | 1px glass border, sheen, `translateY(-4px)` + deeper shadow on hover.                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Inputs           | Translucent fill, glass border, hover border, 2px accent focus ring.                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Tabs             | Soft glass pill container, accent fill for the selected tab.                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Navigation       | Soft glass, stronger glass and border once scrolled.                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Popovers         | Strong glass, 24px blur, top sheen.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Dialog           | Base glass panel over a blurred dark backdrop.                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Hero             | Desktop: cover + drift. Phones: full 16:9 still over its own blurred copy.                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Poster deck      | Poster with two stills peeking behind; pointer tilt; opens the viewer.                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Image viewer     | Full-screen stills; the poster morphs into the first frame with Flip.                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Details backdrop | Full-strength still, alpha-mask fade and a scrim only under the text.                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Toasts           | Strong glass with a semantic left border.                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Skeletons        | Surface fill with a 1.4s shimmer sweep; no spinners.                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Translation UI   | Fixed primary-tinted glass orb that stretches into a `Traduciendo...` pill and contracts back; a DPR-scaled canvas layer adds liquid silhouette morph, internal refraction/caustics, particles and controlled blur over the kept CSS fallback. Pending text blocks show a compact iridescent `✦` pill badge (brand gradient, glass rim, soft glow) and `aria-busy`. Navigation cancels in-flight translations. Review lists auto-translate only the first five comments; the rest offer a manual translate button. |

## Accessibility

- Body text keeps at least 4.5:1 against every glass level; muted text is only used on
  `--glass-bg-strong` or larger type.
- Focus is a two-layer ring: `0 0 0 2px` of `--color-bg` plus `0 0 0 4px` of accent, so it stays
  visible on both glass and images.
- Glass never replaces a semantic boundary: every panel keeps a 1px border.
- Motion and transparency both respect their user preferences.

## Do's and Don'ts

- No pure black surfaces; `#000` only for video letterboxing.
- No emojis in UI chrome; icons are inline SVG or typographic glyphs.
- No `backdrop-filter` outside chrome.
- No chromatic aberration on body copy.
- No accent gradient fill behind white text.
- No animation of `width`, `height`, `top`, `left`, `filter` or `background-position` beyond the
  hover underline.
- No new raw hex values in component styles: extend `_tokens.scss` instead.

## Implementation status

Implemented: design tokens, `glass()` / `chromatic-text()` / `iridescent-underline()` mixins,
nav bar, popovers, search panel, dialog, toast, tabs, cards, buttons, inputs, hero overlay,
skeletons, reduced-motion and reduced-transparency fallbacks, poster deck and image viewer
(GSAP Flip).

Not implemented (deliberately):

- Morphing SVG shapes and `@property`-animated gradient stops.
- View Transitions for page navigation.
- JavaScript spring physics; springs are CSS cubic-béziers.

## Source

Adapted from the "Liquid Glass" template at https://designmd.app/library/liquid-glass, with the
palette, typography, radii and motion replaced by this project's existing design tokens.
