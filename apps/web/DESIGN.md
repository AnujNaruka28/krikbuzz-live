# Design System: Krikbuzz Live

---
name: Krikbuzz Live
description: Live cricket match centre with real-time scores and AI engagement
colors:
  primary: "#10b981"
  neutral-bg: "#0f172a"
  neutral-surface: "#1e293b"
  neutral-border: "#334155"
  accent: "#f59e0b"
typography:
  display:
    fontFamily: "Geist Sans, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "2rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "0em"
  body:
    fontFamily: "Geist Sans, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
  label:
    fontFamily: "Geist Sans, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0em"
rounded:
  sm: "8px"
  md: "12px"
  lg: "16px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.md}"
    padding: "12px 24px"
  button-primary-hover:
    backgroundColor: "#059669"
  card:
    backgroundColor: "{colors.neutral-surface}"
    rounded: "{rounded.lg}"
    padding: "{spacing.md}"
  input:
    backgroundColor: "{colors.neutral-surface}"
    textColor: "{colors.neutral-foreground}"
    rounded: "{rounded.md}"
    padding: "8px 12px"
---

## Overview

**Creative North Star: "The Live Stadium"**

Dark, energy-charged interface like stadium floodlights during a night match — real-time urgency and fan engagement are the emotional core. The screen feels alive with live indicators and micro-updates, not a static scorecard. Green accents signal success (correct predictions, wins, positive outcomes), while amber calls attention to urgent or exciting moments (required run rate, countdown, active states). The design is mobile-first because that's where cricket is consumed, with a fixed bottom navigation that keeps all engagement channels one tap away.

**Key Characteristics:**
- Dark zinc base (#0f172a) with high-contrast foreground (#f1f5f9) for readability under floodlight conditions
- Green (#10b981) as the success/positive signal, not the primary brand color
- Amber (#f59e0b) for urgency, countdowns, and attention-grabbing elements
- Lifted cards with subtle shadows on hover/active for tactile feel
- Bottom navigation with emoji icons for immediate recognition
- Mobile-optimized max-width (max-w-md) to keep focus on the match

## Colors

Dark zinc palette with emerald success and amber urgency. The green is not "the brand color" — it's the reward signal (correct predictions, wins, live status).

### Primary / Neutral / Accent

- **Stadium Dark** (#0f172a): Background — deep slate, the night sky feeling.
- **Mid-Field** (#1e293b): Cards and surfaces — stadium seating level, slightly lifted from background.
- **Boundary** (#334155): Borders and dividers — pitch boundaries, subtle separation.
- **Live Green** (#10b981): Success signal, live indicator, primary actions, predictions correct, wins.
- **Muted Zinc** (#334155 / #94a3b8): Secondary text and inactive states — crowd noise, ambient info.
- **Amber Alert** (#f59e0b): Urgency — countdown, required run rate, important warnings, active over highlights.

### Named Rules

**The Green Reward Rule.** Green appears only when something positive happens (live status, correct prediction, win, success state). Never use green for neutral actions or decorative accents.

**The Amber Urgency Rule.** Amber calls attention to time-sensitive or critical information (countdowns, RRR, over completion). Reserve it for moment-to-moment decisions, not persistent labels.

## Typography

Geist Sans as the primary typeface, chosen for its legibility on mobile screens and tight spacing that fits dense scorecards. It pairs with system fonts as fallback for native feel.

### Hierarchy

- **Display** (2rem, 700): Page titles and match team names — bold and immediate.
- **Body** (0.875rem, 400): Standard text — readable at a glance on mobile.
- **Label** (0.75rem, 500): Metadata, timestamps, secondary info — dense but legible.

## Layout

Mobile-first with max-width container (max-w-md) to maintain focus. Fixed bottom navigation (pb-16 on mobile, sm:hidden) reserves the screen bottom for quick switching between Home, Predictions, Chat, Ask Match, and Leaderboard. Grid used sparingly — mainly for prediction buckets and stats. Content areas are scrollable within the viewport (h-[calc(100vh-320px)] patterns in chat) to keep navigation visible.

## Elevation & Depth

Lifted cards on hover/active for tactile feel. Subtle shadows (box-shadow: 0 4px 12px rgba(0,0,0,0.3)) on cards when active or in focus to distinguish from background depth. Tonal layering for inactive states (darker zinc surfaces) without shadows.

**Shadow Vocabulary:** `0 4px 12px rgba(0,0,0,0.3)` — card hover/active lift.

## Shapes

Rounded corners soften the intense stadium atmosphere:
- Rounded-lg (16px): Cards and containers.
- Rounded-md (12px): Inputs and buttons.
- Rounded-full: Avatars and status indicators.
- Rounded-sm (8px): Chips and small accents.

Borders are thin and subtle (border-zinc-800) to avoid harsh divisions.

## Components

**Bottom Navigation:** Fixed at bottom, 5 tabs with emoji icons (🏠 🎯 💬 ❓ 🏆). Active tab uses green text, inactive uses zinc-400. Hidden on desktop (sm:hidden) where larger layouts may apply.

**Prediction Cards:** Grid of 3 bucket cards (0-5, 6-10, 11+). Selected state gets green border and green background tint; locked state gets opacity-50. Countdown displayed above in monospace large font.

**Chat Bubbles:** User avatars as rounded-full circles with first letter. "Me" messages right-aligned with green background; others left-aligned with zinc-800 background. Rounded-2xl corners.

**Leaderboard Rows:** User avatar + name + points. Current user highlighted with darker background (zinc-800). Rank and points in monospace for quick scanning.

**Scoreboard Card:** Dark zinc card with team names large, score in 3rem font-bold, overs/RR in smaller monospace to the right. Target and required run rate in amber when in second innings.

**Live Ball Feed:** Each ball as a horizontal row with over/ball number in muted text, run/wicket as colored badge (red for wicket, amber for 6+, green for correct), and batter name. Scrolled automatically to latest.

## Do's and Don'ts

### Do:
- Use green only for success signals (live status, correct predictions, wins)
- Use amber for urgency (countdowns, RRR, important alerts)
- Keep mobile max-width (max-w-md) for focus
- Use lifted shadows on card hover/active for tactile feel
- Reserve rounded-full for avatars and status indicators

### Don't:
- Use green for neutral buttons or decorative elements
- Use amber for persistent labels or non-urgent info
- Apply shadows to inactive states (use tonal layering instead)
- Break the bottom navigation layout on mobile
- Use bright saturated colors outside the green/amber accent system
