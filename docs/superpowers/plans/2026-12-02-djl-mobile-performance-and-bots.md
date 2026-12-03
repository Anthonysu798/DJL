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
  - The timeline's centre anchor followed an _estimated_ height of the rows above it, and that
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
   - Measured (widget-test benchmark, debug): the page's own builder takes under 1 ms. The cost is
     rebuilding and laying out its ~1,100 widgets, which happens inside the phone drawer's
     `LayoutBuilder`, so it shows up as a 12–14 ms layout pass (35–40 ms for the whole frame).
     That's the same with or without messages, so per-row caching would not have helped.
   - The real problem was how often it happens. A probe counted page updates per streamed event:
     - command output: one per event (30+ a second while a build runs);
     - the turn's diff: two per event;
     - token counts, tool progress, unknown events: one per event, plus a rewrite of the
       encrypted chat cache. Nothing on the phone reads them.
   - Fix (done): token counts and tool progress are dropped like the presence heartbeat; command
     output and diffs go through the 250 ms catch-up that streamed text already used. One second of
     a busy command went from 60 page updates to at most 5 (`desktop_frequent_events_test.dart`).
2. **Animated pet cards:** checked by review and dropped. Flutter's `Image` already stops an
   animation when `TickerMode` is off (a covered page), and hidden tabs are disposed. The earlier
   "pause on hidden pages" change only added still-picture decodes, so it was reverted.
3. **Streaming answers (done):** a streaming answer re-parsed and re-laid out all of its markdown
   on every new word, plus a second parse for numbered lists. It now splits at the last safe block
   boundary: the finished part keeps its text, so it isn't parsed or laid out again, and only the
   tail is. Nothing moves when the answer completes (`desktop_streaming_markdown_test.dart`).
   Closed drawer: no page clip layer or invisible blurred shadow on every frame.
   Left for later: grouping the chat's 4–6 glass backdrops (`BackdropGroup`), and splitting the
   chat page's header and composer off the controller's whole-page rebuild.
4. **Startup:** fonts, the glass shader warm-up, the first frame. Measure time to first frame and
   defer non-visible work.
5. **Lists everywhere:** home drawer, bots grid, groups, attention. Check builders, `const`
   widgets, repaint boundaries, image `cacheWidth`.
6. **Android specifics:** Impeller on, edge-to-edge insets, predictive back, a release-build check
   on an emulator.

## 3. DJL Bot use cases (phone and desktop): in progress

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
- **Desktop (done, `884d371df`):** four new templates (SEO coach, growth marketer, sales assistant,
  shop and money) plus the analyst's analytics plugins. Each shows "Works best with" with an in-place
  Connect, and its suggested routines, checked by default and created with the bot. Only plugins
  in the catalog are shown, so a template never promises one that can't be added. All seven
  languages.
- **Phone (done):** the New routine form opens with an Ideas row: weekly SEO check, daily sales
  digest, follow-ups, weekly post ideas, competitor watch. One tap fills in what to do and when.
  The phone can't create bots (the computer owns them), so templates stay on the desktop.

First: an audit of what the plugin and connector system on the desktop already supports, so the
templates only promise what works.

Timeline (from review, done): when a short chat's scroll settled, the compensating jump was
clamped to the old scroll range and rows slid 30–90 pt; it now moves the offset without the clamp.
Dismissing the keyboard by dragging slid the chat by the keyboard's height; the viewport now
corrects its offset in layout whenever its height changes. Tests cover both.

## 4. End-to-end tests with background computer use: done

- Desktop dev instance (CDP): New bot → SEO coach showed Semrush, WordPress.com and Webflow with
  logos and Connect, both routines checked, the full-access note; Create made the bot and both
  routines (Mon 9:00, Fri 10:00) on the Automations page.
- Phone (simulator, paired to that desktop): the SEO coach showed up with both routines and
  times; the New routine form's Ideas filled in instruction and schedule (Follow-ups → weekdays
  8:30). Found there and fixed: routine names cut mid-word; templates without mascots.
- Not tested: a real sign-in to Semrush/Stripe (needs the owner's accounts), and a routine
  actually running at its time.

## 5. Two fresh reviewers until both score 9.5 or higher: done

Round 1: performance 7.6, bots 7.4. Everything they marked "must fix" is fixed (`49f50bc81` and
the next commit). Google Analytics and Search Console have no plugin in the catalog; the SEO bot
works from an uploaded export instead and says so. The phone's bot list doesn't carry the
template id, so routine ideas can't be ordered per bot without a server change.

Exactly two reviewer subagents with no shared context. One reviews performance and smoothness
(code plus measurements); one reviews the bot use cases and the UX on phone and desktop. Fix what
they find and re-review until both give 9.5+.

## Progress log

- 2026-12-02: phase 1 done (`f3d075ff6`). Home redesign `639e6b2c0`. Plan written.
- 2026-12-02: pets pause on hidden pages (`0f901e4d5`). Desktop templates (`884d371df`). Frequent
  streamed events no longer redraw the chat page for each one; phone routine ideas.
- 2026-12-02: review round 2 (perf 8.6, bots 8.8): fixed the keyboard-follow regression (bottom held
  while following, per-frame test) and phone routine names (gateway takes a name, cuts at a word).
  Round 3: **performance 9.5, bots 9.5**, no must-fix left (`506f91989`).

## Known limits and next steps

- No Google Analytics or Search Console plugin in the catalog; the SEO bot works from Semrush or an
  uploaded export and says so.
- zh-Hant gets Simplified Chinese souls and routine prompts (names and UI are Traditional).
- Phone routine ideas aren't ordered by template: the phone's bot list has no `presetId`.
- Biggest frame costs left: the chat's 4–6 separate glass backdrops (`BackdropGroup`), and the
  header and composer rebuilding with the whole chat page. No profile-build timings on a real
  Android phone yet.
- A plugin error in the New bot dialog stays until the next Connect, even if sign-in finished in
  Settings. Typed Chinese/Japanese routine names are cut at 59 characters.
