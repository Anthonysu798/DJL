# Product

<!-- impeccable:product-schema 1 -->

> Written 2026-11-29 without an interview: the user's standing instruction is to make product and UI
> calls rather than ask. Every fact below comes from the repo (README, v0.5.16 release notes,
> `app/content.ts`, PRIVACY.md). Lines marked *(inferred)* are judgement, not confirmed by the user.

## Platform

web

## Users

- Developers who already pay for Claude Code, Codex or other coding-agent subscriptions and want
  one desktop place to run them, often several at once.
- Builders and creators who use agents for non-code work (documents, research, social posts) through
  the simpler Work view and the phone app. *(inferred from the Work view and MultiPost features)*
- A large share of visitors read Chinese: `/` serves 中文, English lives at `/en`.

## Product Purpose

DJL is a free, MIT-licensed, local-first desktop workspace for AI agents (macOS 13+ on Apple Silicon
and Intel, Windows x64). It puts chats, terminals, browser previews, diffs, Git and agent activity in
one window, so a person can hand work to agents, watch it, and approve what lands. Success for the
landing page: a visitor understands what DJL is and downloads it.

## Positioning

- Uses the agent subscriptions you already have (Claude Code, Codex, Gemini, OpenCode, Cursor, Grok,
  Kilo Code, Pi, Muse Code, GitHub Copilot) with the accounts the person already pays for.
- Several Claude Code / Codex accounts at once; when one hits its 5-hour or weekly limit, DJL moves
  the chat to the account with the most usage left and resends the message.
- Groups of agents with Mission mode: give a goal, the group plans steps and works through them.
- A paired phone app (end-to-end encrypted relay) to follow and steer the desktop, approve work, and
  post to social media through MultiPost.

## Operating Context

Long agent runs on a personal computer; the person steps away and checks in from the phone. Work is
approved before it lands ("Ask for approval" / "Approve for me" modes). Local models run through
Ollama or LM Studio for private work.

## Capabilities and Constraints

Shipping in v0.5.16 (the current Latest release): multiple AI accounts with automatic switching;
images and files sent to agents; Work view (simple view of the same agent); phone app with MultiPost
posting, `$ @ /` pickers and usage per account; skills store and starter skills; new chat home and
model picker; coding plans (Z.AI, Zhipu, Kimi, MiniMax); Mission mode and guests in groups; stay
awake and start at login; Website plugin; parallel tasks in isolated Git worktrees; local models.

Not to be claimed on marketing pages: hosted website publishing on slcor.site (built, not
deployed); DJL Cloud accounts, credits or billing (staging only); any user counts, download counts,
testimonials, logos of customers, benchmarks or prices.

The download buttons must keep resolving the newest published release through the existing
`/download/*` route handlers; no version is pinned in page copy.

## Brand Commitments

- Name: DJL. Logo: `public/djl-logo.png`.
- Marketing pages follow the conventional product-startup style, clean and light, with the real
  product UI as the hero. The user named Cursor's site as the reference and rejected the cobalt
  "night shift" pixel theme (2026-11-29): "i want to be like a real product landing page, like
  cursor, to be like start up companies landing page".
- Bilingual: Chinese default, English at `/en`. Both locales must stay in sync.
- No analytics or tracking beyond the anonymous visit counter already in `VisitReporter`.

## Evidence on Hand

- Product video loops: `public/demo/product-loop.mp4`, `public/demo/capabilities-models.mp4`.
- App screenshot: repo `assets/prod/readme-screenshot.png`.
- No testimonials, customer logos, press or usage numbers exist. Do not fabricate them.

## Product Principles

1. Prove with the product, never with invented social proof.
2. The person stays in charge: nothing lands without approval.
3. Bring your own agents and accounts. Do not claim DJL "never resells tokens": DJL Cloud
   credits are on the roadmap.
4. Private by default; every network connection is documented.

## Accessibility & Inclusion

WCAG AA contrast; full keyboard use; `prefers-reduced-motion` honoured; sound never plays until the
visitor turns it on.
