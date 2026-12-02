# DJL phone performance, smoothness and DJL Bot use cases: plan and progress

Date: 2026-12-02. Asked for: fix the chat scroll flicker, make the phone app (iOS and Android) much
faster and smoother everywhere, make DJL Bot genuinely useful (SEO, analytics, making money,
connected plugins) on the phone and desktop, test end to end with background computer use, and have
two fresh reviewers score it until both give at least 9.5.

"50x" is not one number. I'm tracking measurable targets instead:
- no dropped frames while scrolling a chat;
- no rebuild of unchanged messages;
- idle CPU near zero;
- cold start and chat open counted in frames, not seconds.

Release builds are about 5–10x faster than the debug builds the simulator runs. The targets below
are judged in debug, where problems are easiest to see, and confirmed in a profile build where one
is available (an Android emulator or a real device).

## 1. Chat scroll flicker: done

- **Proof:** a simulator recording, a log of every scroll event, and per-frame build/raster timings.
- **Root cause:**
  - The timeline's centre anchor followed an *estimated* height of the rows above it, and that
    estimate flipped as the oldest rows were built and dropped: 0.625 → 0.25 → 0.625 in the
    reproduction.
  - Each flip moved every row in the middle of a drag and rebuilt every message.
  - The scroll-to-latest button also rebuilt every message whenever it showed or hid, and the bounce
    at the bottom made it flap.
- **Fix** (commit `f3d075ff6`):
  - The anchor waits for the scroll to settle, and its compensating jump lands in the same frame.
  - Rows are reused across the timeline's own rebuilds.
  - The button has its own notifier, shows and hides at different distances (96 pt / 12 pt), and
    fades in and out.
- **Tests:** rows follow the finger frame by frame (short and long history); mouse-wheel scrolling
  never snaps back; the button rebuilds no row.
- **Measured after:** no heavy build frames during drags. The remaining heavy frames come from page
  rebuilds on controller updates; see 2.1.

Also shipped this session: the Chats home redesign with Ask DJL growing in place (`639e6b2c0`),
instant chat open plus the rise transition (`18ab5cf28`), all 16 mascots animated (`188c57324`).

## 2. Performance audit and fixes (iOS and Android): next

Found or suspected so far, biggest first. Each item gets measured before and after.

1. **The chat page rebuilds everything on any controller change**: 50–140 ms per rebuild in debug.
   - The 3,600-line `DesktopChatPage.build` runs again, and so does every visible row's builder.
   - Fixes:
     - coalesce controller notifications to at most one per frame;
     - cache built rows by item identity and text, so unchanged messages are reused;
     - move small live bits (status, usage) into their own listeners.
   - Target: a controller update that doesn't touch the timeline rebuilds no message.
2. **Animated pet cards:** 16 animated WebPs decode frames continuously.
   - Pause them off screen, when the app is in the background, and on another tab.
   - Decode at display size (already capped at 320 px).
   - Target: near-zero CPU on an idle Bots tab when it isn't visible.
3. **Markdown rows:** selectable text in every paragraph is costly. Keep parsed blocks; keep
   selection but avoid relayout on rebuild.
4. **Startup:** fonts, the glass shader warm-up, the first frame. Measure time to first frame and
   defer non-visible work.
5. **Lists everywhere:** home drawer, bots grid, groups, attention. Check builders, `const`
   widgets, repaint boundaries, image `cacheWidth`.
6. **Android specifics:** Impeller on, edge-to-edge insets, predictive back, a release-build check
   on an emulator.

## 3. DJL Bot use cases (phone and desktop): planned

Make bots useful on day one with ready-made bots and routines tied to real outcomes. Where a
plugin or connector is needed, offer to connect it in place.

- **SEO bot:** weekly site audit; keyword and rank check; Search Console and Analytics summary
  ("what changed, why, what to do"); content briefs.
- **Growth / social bot:** drafts and schedules posts through MultiPost; a weekly performance
  recap.
- **Money bots:**
  - shop and sales digest;
  - price and competitor watch;
  - invoice and receivables nudges;
  - leads follow-up drafts.
- **Research bot:** sources-first briefs, market scans.
- **Desktop:** a gallery of these templates, each with its routines and the plugins it needs and a
  "Connect" step.
- **Phone:** the same templates in a "New bot" flow with routines preset; the bot sheet shows what
  each bot is connected to.

First: an audit of what the plugin and connector system on the desktop already supports, so the
templates only promise what works.

## 4. End-to-end tests with background computer use: planned

- Desktop dev instance: create from a template, connect a plugin (if one is available locally),
  run a routine, check the result.
- Phone (simulator): the same bot from the phone, its routines, the scroll smoothness check.

## 5. Two fresh reviewers until both score 9.5 or higher: planned

Exactly two reviewer subagents with no shared context. One reviews performance and smoothness
(code plus measurements); one reviews the bot use cases and the UX on phone and desktop. Fix what
they find and re-review until both give 9.5+.

## Progress log

- 2026-12-02: phase 1 done (`f3d075ff6`). Home redesign `639e6b2c0`. Plan written.
