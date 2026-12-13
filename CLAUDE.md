# Two Seekers

## Standing rules

- Never run `git commit` or `git push`. Never add AI co-author lines anywhere. The user handles git.
- Never write code comments.
- Build one small feature at a time and leave the project runnable after each one.
- Stop after each task and tell the user how to check it.

## Repo layout

pnpm workspace monorepo. `pnpm dev` at the root starts `web` and `server`. `pnpm test` runs the vitest suites in `packages/shared` and `server`.

Database: Postgres (Neon) through Drizzle with `node-postgres`. `server/.env` holds `DATABASE_URL` (the pooled URL) and is gitignored; `server/.env.example` shows the keys. `pnpm db:generate` writes a migration into `server/drizzle` from `server/src/db/schema.ts`, `pnpm db:migrate` applies it over the direct (non pooler) host, and `pnpm db:check` prints the `sessions` columns and row count. The server forces `sslmode=verify-full`. Tables: `sessions`, `profiles` (latest profile per session, written on join), `chats` (one row per chat with score, final meter, highest stage, end reason, a demo flag and the stage view each side saw at the end), `sparks` and `shares` (one row per press), `feedback` (one verdict per person per chat) and `blocks` (written by a report).

- `web`: Next.js App Router, TypeScript, Tailwind. Runs on http://localhost:3000.
- `server`: Hono on Node with the `ws` library for websockets. Runs on http://localhost:4000 through `tsx` (no compile step).
  - `POST /session` creates or refreshes the anonymous session and returns a signed session token (`server/src/token.ts`: `v1.<sessionId>.<expiry>.<HMAC-SHA256 signature>`, valid one year, reissued within 30 days of expiry, signed with `SESSION_SECRET`). The web app keeps it in localStorage under `two-seekers.session`. Tokens are used instead of cookies because the web app and the server live on different domains in production. An old `ts_sid` cookie is converted to a token once and then removed.
  - `GET /ws` upgrades to the chat websocket. The client sends the token in the handshake as the subprotocol pair `["two-seekers", token]` (browsers cannot set headers on a websocket, and this keeps it out of URLs and logs). The server refuses any Origin not in `ALLOWED_ORIGINS` (403) and any missing, forged or expired token (401). Events are typed in `packages/shared/src/chat/protocol.ts` and validated with zod.
  - `src/chat/hub.ts` holds the queue, the rooms, timers, extend, skip, moderation, the chemistry meter, Spark and Share in memory. It writes through a `ChatStore` (`src/chat/db-store.ts` in the server, a no op store in unit tests). Writes for one chat run in order. On SIGTERM or SIGINT the server waits for pending writes. On start it loads blocks and closes chats left open by a crash, which assumes a single server instance.
  - `GET /history`, `GET /me/stats` and `POST /chats/:id/feedback` need `Authorization: Bearer <token>`. History payloads come from the stored stage views, so they carry exactly what was revealed and never pay. A report inserts a block and tells the live matchmaker.
  - `SPARK_UNLOCK_MS` in the server env overrides the 3 minute Spark wait. `BOT_TIME_SCALE`, `BOT_SHARE_PROBABILITY` and `DEMO_WAIT_MS` speed up demo bots. Only the check script uses these; its solo demo suite sets `DEMO_BOTS=true` on its own server and its bots off suite sets `DEMO_BOTS=false`.
  - `src/demo/`: demo bots. `manager.ts` gives anyone who joined with `demo: true` and has waited 8 seconds the best scoring bot of the other role. `bot.ts` runs one bot per chat as an in process connection to the hub, so bots follow exactly the same moderation and Spark rules as people. `llm.ts` writes replies with `claude-haiku-5-5` through the Anthropic SDK when `ANTHROPIC_API_KEY` is set, and otherwise the bot uses scripted persona replies.
  - `GET /stats/live` returns how many real people (never bots) are waiting on each side.
  - `GET /debug/matches?seeker=N` ranks the seeded recruiters for one seeded seeker, with CORS for `ALLOWED_ORIGINS` only. It returns 404 when `NODE_ENV=production`.
- `packages/shared` (`@two-seekers/shared`): code used by both sides. Exports TypeScript source directly; `web` and `server` consume it via `workspace:*`, Turbopack and `tsx` transpile it.
  - `options.ts`: the 12 role families, experience bands, location policies, remote and sponsorship options.
  - `skills.ts`: skill labels, the curated tag list for each role family (`SKILLS_BY_FAMILY`) and `resolveSkillInput` for custom skills.
  - `countries.ts`: the one country list used everywhere, each with its currency.
  - `pay.ts`: pay bands per country, the static USD rate table and `bandToUsd`.
  - `links.ts`: link fields, which role families get which, and the validators that normalize them.
  - `profile.ts`: zod schemas and inferred types for `SeekerProfile`, `RecruiterProfile` and the `Profile` union.
  - `matching/`: pure matching functions, the seeded fake profile generator and the debug response type. No network code.
  - `chat/`: `constants.ts` (timer, extend, match threshold and relax time, rematch cooldown, typing, every chemistry weight and threshold, Spark unlock and bonus), `chemistry.ts` (the meter), the client and server event types, and `findPairings`, the pure matchmaker.
  - `moderation.ts`: the link, email and company name checks used on every chat message.
  - `demo/`: the 12 bot personas (6 recruiters including 2 wildcard, 6 seekers), demo constants, `pickDemoBot` and the scripted keyword replies.

Environment
- Server (`server/.env`, see `server/.env.example`): `DATABASE_URL`, `ALLOWED_ORIGINS` (comma separated web origins allowed for CORS and the websocket; falls back to `WEB_ORIGIN`), `SESSION_SECRET` (at least 32 characters, required in production), `PORT`, `DEMO_BOTS` (`true` or `false`; unset means on outside production and off when `NODE_ENV=production`; production leaves it unset, so demo bots are off there), optional `ANTHROPIC_API_KEY` (only read when demo bots are on).
- Web (`web/.env.local`, see `web/.env.example`): `NEXT_PUBLIC_SERVER_URL`, optional `NEXT_PUBLIC_WS_URL`.
- Local Postgres instead of Neon: `pnpm db:up` starts `docker-compose.yml`, then use `postgresql://two_seekers:two_seekers@localhost:5432/two_seekers?sslmode=disable`.

Deployment (prepared, not run): web on Vercel with root directory `web`; server on Fly.io from `server/Dockerfile` and `server/fly.toml` (one machine that never auto stops, because queue and chats live in memory; `pnpm db:migrate` runs as the release command); database stays on Neon. The README lists the steps.

Web routes: `/` landing, `/screen` screening (`?edit=1` opens on review), `/me` saved profile with chat, spark and share counts, `/chat` live chat and feedback, `/history` past chats, `/debug/matches` matching debug view.

Checks: `pnpm verify` runs every test suite, every typecheck and the web production build. `pnpm check:chat` runs the two websocket client checks in `server/scripts/check-chat.ts` against the running server (the stage 2 suite starts its own server on port 4100 with a short Spark wait). `server/scripts/partner.ts` joins as a scripted partner for trying the chat alone in a browser. The profile lives in localStorage under `two-seekers.profile`; one that no longer parses is cleared and the user is sent to `/screen?notice=outdated`.

Persistence: Postgres with Drizzle.

## UI and motion rules

Every screen and every later feature follows these rules.

Screens
- One heading, one short line of help text and one main action per screen. Remove text that repeats what the screen already shows.
- No `#` numbers or index labels anywhere in the UI. Pickers read like "Sales & business development, 2–5 years, Switzerland".
- No developer copy on user facing screens: no stage names, function names or seed numbers.
- Debug pages are served only in development and are not linked from anywhere.

Design tokens (defined once in `web/app/globals.css` under `@theme`)
- Geist Sans for text and Geist Mono for numbers that tick, via the `geist` package.
- A flat, solid neutral dark background. No dot grids, gradients, blurred blobs, noise, glass or gradient text anywhere.
- One accent colour (amber), used sparingly: the primary reward actions (Spark, Share), unlocked state and shared skills. Red is used only for errors.
- Text tokens: `fg`, `muted`, and `subtle` (`#8a8a93`, at least 5.1:1 on every surface). Never put body or control text below 4.5:1.
- Borders: `line` (white at 10%) is the one token for 1px hairlines. `line-strong` (`#636369`, at least 3:1) is for form controls and hover states, because a control boundary needs 3:1 (WCAG 1.4.11).
- Radius tokens: `rounded-control` 8px for buttons, inputs, selects, chips and link cards; `rounded-card` 12px for cards, panels, notices and message bubbles; `rounded-badge` 6px for small badges, tags and keycaps. No pill shapes. Only avatars, dots and the spinner stay fully round. Thin bars (progress, chemistry, scores) have square ends. Never write a raw radius.
- Nested radius: an inner radius equals the outer radius minus the padding (the select panel is 12px with 4px padding, so its items are 8px).
- No glow: no box-shadow glows, coloured halos, moving borders or cursor spotlights. Hover is a plain colour or border change. A shadow is allowed only for elevation of a floating surface such as the select menu.
- Loading and waiting use the shared `Spinner` (`web/components/spinner.tsx`): a 1.5px ring with a quarter arc in `currentColor`, 16px or 20px, linear rotation, `role="status"` with a visually hidden label. It is used for route loading (`app/loading.tsx`), the queue and connecting screens, profile and history loading, and pending buttons. Under reduced motion it rotates three times slower instead of stopping. The chat typing dots are the one other loading indicator. No skeleton pulses.
- Spacing uses the Tailwind scale.
- App icons use the App Router file conventions in `web/app`, so no link tags are written by hand: `icon.svg` is the source mark (two overlapping rounded squares, the back one filled with the accent, the front one outlined; the outline switches colour with `prefers-color-scheme`), `apple-icon.png` (180 by 180) and `favicon.ico` (16, 32 and 48) are rasters of the same mark on a solid `#0a0a0b` tile with a light outline. If the mark changes, regenerate both rasters from it with a throwaway script; keep no generator in the repo. Flat only: no gradient, no glow.
- Tabular numbers for every score, timer and counter.
- A clear `:focus-visible` ring in the accent colour on every interactive element.
- No native selects. Use the Radix based `Select` in `web/components/select.tsx`.

Motion
- Use the `motion` library (`motion/react`). Every easing, duration, distance, scale and blur lives in `web/lib/motion.ts`, named after the transitions.dev token scale: durations `press` 120, `quick` 150, `message` 180, `fast` 250, `medium` 350, `slow` 400, `verySlow` 500, `reward` 600 and `stagger` 40ms; distances `micro` 4, `base` 8, `medium` 12px; blur `small` 2px; scales `large` 0.96, `medium` 0.97, `small` 0.98, `tiny` 0.99. CSS reads the same values through custom properties (`--duration-quick`, `--ease-smooth-out` and so on) that `web/app/layout.tsx` sets from that file. Never write a literal duration, distance or curve in a component.
- Animate only transform, opacity and a small blur. Bars fill with `scaleX`, not width. Hover colour changes fade an overlay's opacity instead of animating colour.
- Use the strong ease out curve `cubic-bezier(0.23, 1, 0.32, 1)` for everything that enters or leaves. Never ease in.
- Durations stay between 120ms and 250ms and never above 300ms. One off reward moments (the Spark and Share reveals, the landing headline) may run up to 600ms.
- Closes are faster and smaller than opens (the select opens in 150ms from 0.97 and closes in 120ms to 0.99). Symmetric exceptions: page slides between screening steps (250ms both ways).
- Hover effects sit behind `@media (hover: hover) and (pointer: fine)`.
- Never start from scale 0. Start from 0.95 or higher.
- Buttons scale to 0.97 on press.
- Popovers and menus scale from their trigger, not the centre.
- Do not animate things people do many times a day, such as each keystroke or message send, beyond a quick fade and rise.
- When a crossfade looks rough, add 2px of blur during the transition.
- Respect `prefers-reduced-motion`: drop movement and keep short opacity fades only. In development, `?motion=reduce` forces reduced motion for testing and `?motion=full` clears it.
- No aurora backgrounds, lamp effects, sparkles, 3D tilt, parallax or bouncy springs.

Microinteractions
- Buttons: press scale, quick background shift on hover, visible focus ring.
- Screening chips toggle with a small press, a fast check fade and a border and background change. Picked skills move into the picked row with a layout animation, and the counter rolls to the new number.
- Screening questions crossfade with an 8px slide in the direction of travel and a touch of blur. The progress bar fills with the shared easing.
- Hidden values on `/me` unblur from a heavy blur to sharp when tapped, with a short fade on the label. This heavy blur is the one exception to the small blur rule.
- Cards raise by 1px and brighten their border on hover, nothing more.
- The landing headline reveals word by word once per session (12px, 500ms, 40ms apart), and not at all under reduced motion. The background is flat and Start is a plain primary button.
- The landing hero shows one small faux product demo (`web/app/landing-demo.tsx`, built to the stageshow rules): a miniature chat whose chemistry meter fills until Spark unlocks, looping quietly about every 11 seconds with invented content. It starts only when in view, has a visible pause button, resets while hidden so data never rewinds in view, and shows its still payoff frame under reduced motion, below 640px wide and before hydration.
- Select menus open from their trigger with a 150ms transition from 0.97 and a fade (`@starting-style`), and close in 120ms to 0.99 (the transitions.dev menu dropdown recipe on Radix `data-state`).
- Debug match rows stagger in 40ms apart, the score counts up and a thin bar fills to match.
- Chat: messages rise 8px and fade in over 180ms. The typing indicator is three dots with a soft opacity wave. The chemistry meter fills with the shared easing. The Spark button turns accent once it unlocks, with no moving border. On a mutual Spark the new details rise in as a staggered text reveal (12px, 2px blur, 500ms, 40ms apart); on a mutual Share the link cards enter as a panel reveal (8px, 2px blur, 400ms). Neither loops.

## Product spec

Two Seekers is an anonymous one to one text chat that matches a job seeker with a recruiter. Both stay anonymous until they unlock details together through the Spark ladder.

### Screening

Takes under 60 seconds and is mostly chips.

Everyone confirms they are 18 or older, then picks job seeker or recruiter.

Seekers give:
- target role family
- 3 to 5 skills
- experience band
- the country they are based in
- the country they want to work in
- whether they are open to remote roles
- every country where they can work without sponsorship (multi select, can be empty)
- a base salary band in the currency of the country they want to work in
- one line on what they want to talk about
- an optional first name (private)
- optional links

Recruiters first pick a hiring mode: hiring for one role, or looking for the right people (wildcard).

One role recruiters give:
- role family
- 1 to 5 must-have skills
- the experience band they are hiring for
- the country the role is based in
- location policy: remote, hybrid or onsite
- sponsorship offered
- a base comp band in the currency of the role country
- the company name (private)
- the role title (private)
- a one line pitch
- optional links

Role families: software engineering, data and ML, design, product management, marketing, sales and business development, finance and accounting, operations and supply chain, people and HR, content and communications, customer success and support, and other.

Skills: each role family has its own curated list of 20 to 30 tags, mixing skills and tools. A tag can sit in several families (Excel is in finance, sales, operations, data and other). The skills step only shows the chosen family's tags, with search. Each person can also add one custom skill, which is trimmed and lowercased. Typing the name of a known tag selects that tag instead. Changing the role family clears the picked skills.

Wildcard recruiters skip the role family and must-have skill questions. Instead they give:
- the role families they are open to, up to 4, or Any (Any cannot be combined with a family)
- up to 5 skill tags chosen from every family's tags, with search and one custom skill
- one line on who they are looking for (stored as the pitch)
- then the same experience band, role country, location policy, sponsorship, comp band, company name and links as one role recruiters. The role title is optional for them.

A recruiter profile carries `hiringMode` (`role` or `wildcard`). Profiles saved before hiring modes existed are read as `role`.

Private fields (first name, company name, role title, links, and the salary and comp bands) never appear in matching or the anonymous chat. On `/me` they sit behind a tap to reveal. What the other side can see is decided only by the Spark ladder below.

Countries: India, United States, United Kingdom, Germany, Netherlands, Singapore, Switzerland, Denmark, Finland, Canada, Australia, Hong Kong, UAE, and Other (Other uses US dollar bands).

### Pay bands

- Every country has 6 to 8 annual base salary bands in its own currency, stored with the currency code and a numeric min and max. The top band has no max.
- India is shown in lakhs per annum (LPA) on the chips with the full rupee amounts underneath.
- A seeker sees the bands of the country they want to work in. A recruiter sees the bands of the role country. Changing that country clears the chosen band.
- `USD_PER_UNIT` in `pay.ts` is a static table of approximate rates to US dollars, hand entered on 2026-12-13 (`USD_RATES_AS_OF`). It is only good enough for deciding if two bands overlap. Never call a live exchange API.
- Salary and comp bands are never shown to the other side. On `/me` they sit behind a tap to reveal.

### Links

- Optional step before review. Every field can be skipped.
- Seekers get LinkedIn and a personal website, plus role specific fields from `ROLE_FAMILY_LINKS`: GitHub for engineering, GitHub and Kaggle for data and ML, Dribbble and Behance for design.
- Recruiters get LinkedIn, the company website and the job posting.
- Each link is checked against its expected domain and path shape and normalized to https (for example `GitHub.com/octocat/` becomes `https://github.com/octocat`).
- Links are private. They never appear on the match screen, they sit behind a tap to reveal on `/me`, and they are only shared on Reveal.

### Matching

Matching is a set of pure functions in `packages/shared/src/matching`. It never reads links, and it only reads the pay bands inside the comp filter. If no good match appears in 20 seconds the score threshold relaxes. Hard filters never relax.

#### Hard filters

A seeker and a recruiter can only match if all four pass. They run in this order: role family, location, sponsorship, comp.

1. **Role family.** For a one role recruiter, both must have picked the same role family. For a wildcard recruiter it passes when the seeker's family is one of the families the recruiter is open to, or the recruiter picked Any.
2. **Location.** If the role is remote and the seeker is open to remote, it passes wherever either of them is. Otherwise the country the seeker wants to work in must be the role's country. Where the seeker lives does not matter, only where they want to work. A remote role in the seeker's target country still passes for a seeker who is not open to remote.
3. **Sponsorship.** It passes if the role is remote (nobody needs a visa to work remotely), or the role's country is one of the countries the seeker can work in without sponsorship, or the recruiter offers sponsorship.
4. **Comp.** It passes if the seeker's salary range and the recruiter's comp range overlap. Touching counts, so 20 to 35 LPA overlaps 35 to 50 LPA. The top band has no upper limit. If both bands use the same currency they are compared directly. If not, both are converted to US dollars with the static rate table first.

Every filter returns a short reason in plain words, such as "Remote role, open to remote" or "Pay ranges overlap after converting to USD". The UI can show these as "why you matched" chips. Comp reasons never include numbers.

#### Skills in matching

Skills are compared by exact string. Known tags compare by id, so "Excel" picked by a finance seeker matches "Excel" picked by a sales recruiter. A custom skill only matches the identical lowercased string, so "notion ai" matches "notion ai" but not "notion-ai". Because role family must already be equal, a seeker and a recruiter are always picking from the same tag list, and the custom skill is the only way to name something outside it.

#### Wildcard recruiters

- Only the role family filter changes for them. Location, sponsorship and comp work exactly as for one role recruiters.
- In the score, the recruiter's wildcard skills take the place of must-have skills, with the same weights: the share of their wildcard skills the seeker has (up to 70), the share of the seeker's skills they named (up to 15), and seniority (up to 15).
- At stage 0 the other side sees "Open across roles" instead of a role family, and not the list of open families. At stage 1 the list of open families is shown with the rest of the recruiter details.
- In the seeded data every fifth recruiter is a wildcard (8 of 40), spread across families, and a third of those are set to Any.

#### Score

Pairs that pass every filter get a score from 0 to 100, made of three parts.

- **Must-have coverage, up to 70 points.** The share of the recruiter's must-have skills the seeker has. Having 2 of 2 earns 70. Having 1 of 2 earns 35. This is weighted most heavily because it is the recruiter's own definition of a fit.
- **Extra overlap, up to 15 points.** The share of the seeker's own skills that the role needs. A seeker with 3 skills who shares 2 earns 10. This favours a seeker whose whole stack is relevant over one who lists many skills and happens to share a few.
- **Seniority, up to 15 points.** How close the seeker's experience band is to the band the recruiter is hiring for. The same band earns 15. Each band apart takes away a quarter, so the furthest pair (0 to 2 years against 12+) earns 0.

The three parts are added and rounded to a whole number. The result also carries the list of shared skills and the reason from each filter.

Worked example: a seeker with TypeScript, React and Node at 5 to 8 years, and a role needing TypeScript and React at 5 to 8 years. That gives 70 for coverage, plus 10 for extra overlap, plus 15 for seniority, for a total of 95.

#### Ranking and the debug view

- `rankRecruiters` scores every recruiter for one seeker. It sorts by score, breaking ties by the lower recruiter index so results are stable, and returns the top 5.
- Each rejected recruiter is counted against the first filter it failed, in the filter order above, so the counts add up to the number of recruiters eliminated.
- `generateProfiles(seed)` builds 40 fake seekers and 40 fake recruiters from a seeded random generator (mulberry32, default seed 42). The same seed always gives the same profiles. Profiles are spread across countries with plausible bands for their experience, and their links are left empty.
- `/debug/matches` in `web` calls the server route and has a dropdown to pick the seeker. It shows the funnel counts and the top recruiters, with must-have chips marked shared or missing.

### Chat

- Text only, 500 characters per message.
- Typing indicator.
- Esc to skip.
- 10 minute timer that extends if both press extend.
- Live matching: joining puts you in an in-memory queue. Every second, and on every join, `findPairings` pairs the longest waiting seeker with the best scoring recruiter that passes every hard filter. The minimum score is 50 for the first 20 seconds of waiting, then 0. Hard filters never relax. Two connections from the same session never match, so two tabs of one browser cannot chat with each other; test with a normal and a private window. A pair that just chatted is not rematched for 10 minutes.
- Esc skips: the skipper goes straight back into the queue, the other side sees that they moved on and can look for another match. Closing the tab ends the chat for the other side.
- Extend adds 5 minutes once both have pressed it. Each side sees whether the other has asked.
- The server blocks messages containing links or email addresses until stage 2, and messages containing the recruiter's company name until stage 1. The company name check is best effort. The sender sees one notice for any blocked message and it is not delivered. Bare domains are caught by a list of common generic TLDs plus any two letter ending, except endings that are usually file extensions (`.md`, `.py`, `.js`, `.sh` and similar). Known false positive: product names that are real domains, such as ASP.NET.

### Spark ladder

Identity is revealed in two stages instead of one Reveal. Salary and comp values stay private for the whole product, at every stage.

`visibleProfile` in `packages/shared/src/visibility.ts` is the single function that decides what one side may see of the other at each stage. It builds the view field by field from an allow list. The server must build every outgoing profile payload through it, so a private field cannot leak by accident.

- **Stage 0, anonymous chat.** Each side sees only the other's role family, the shared skill chips, the match score and the other side's one line (talk about line or pitch).
- **Stage 1, after a mutual Spark.** Adds the other's experience band, skills and country (the seeker's home country, the role's country for a recruiter). Recruiters also show company name and role title. Seekers show their first name if they gave one.
- **Stage 2, after a mutual Share.** Adds the other's links. The chat shows them as clickable cards.

**Chemistry meter.** One shared bar from 0 to 100 shown to both sides. The server recomputes it after every message from simple rules, no LLM. Every weight and threshold lives in `CHEMISTRY` in `packages/shared/src/chat/constants.ts`.
- Volume, up to 35: the number of messages, full at 20.
- Balance, up to 20: how evenly the two sides have written.
- Substance, up to 25: the share of messages with at least 5 words.
- Responsiveness, up to 20: the share of replies sent within a minute of the other side's message.
- Balance, substance and responsiveness ramp in over the first 10 messages, so a few good lines cannot unlock Spark on their own. About eight good messages reach 60.

**Spark.** Both sides have a Spark button. It stays locked until the meter reaches 60 and at least 3 minutes of chat have passed. Pressing is blind: the presser sees "waiting for them" and the other side sees nothing. When both have pressed, the server sends a `sparked` event with the stage 1 payload, the client plays a short spark animation and the timer gains 5 minutes. If the timer ends with only one side pressed, nothing is revealed and neither side learns who pressed.

**Share contact.** After a Spark a second button appears, with the same blind rules and no meter requirement. When both press it the server sends the stage 2 payload.

### Demo mode

- Demo bots are a local testing aid and are off in production. `DEMO_BOTS` decides: `true` or `false` wins; unset means on unless `NODE_ENV=production`. The decision lives in `server/src/demo/flag.ts`.
- When bots are off the server ignores the `demo` flag on join, never loads the demo manager, the bots or the Anthropic client (they are imported lazily only when on), and never starts a demo timer. Anyone who asked for a demo waits in the normal queue.
- `POST /session` returns `demoBots: boolean`. The web app hides "or try a demo" on `/me` and treats `/chat?demo=1` exactly like `/chat` when it is false, so the waiting screen never mentions a demo partner and no Demo badge can appear. Chats saved as demo earlier keep their Demo label in history.
- Startup logs one line, `demo bots on` or `demo bots off`.
- Anyone can press Try a demo on `/me` (or open `/chat?demo=1`). They join the normal queue first. If no real person matches within 8 seconds, a bot of the other role joins.
- The bot is the best scoring one of 6 recruiter bots (2 wildcard) or 6 seeker bots. Bots that pass every hard filter come first. If none does, the closest one by filters passed and then score is used, so a solo demo always starts. A person does not get the same bot as their last three demos when another fits.
- Bots reply in under 40 words, with a typing delay that grows with the reply length. With an Anthropic key they reply through `claude-haiku-5-5` in their persona. Without one, they use scripted lines picked by simple keyword rules. Either way their messages go through the same moderation; a blocked bot message is replaced by a safe scripted line.
- Bots press Spark 5 to 20 seconds after the meter reaches 60 (and never before the 3 minute unlock), and press Share after a Spark with 90% probability, so a solo demo can reach the full reveal.
- Bot chats are labelled Demo in the chat, on the feedback screen and in history. Reporting a bot stores the feedback but writes no block.
- The landing page shows how many real people are waiting on each side, refreshed every 5 seconds.

### After the chat

- When a chat ends for you, you see a feedback screen: would talk again, not a fit, or report and block. Pressing Esc skips straight to the next match instead, and the skipped chat can be rated later from `/history`.
- Each side marks would talk again, not a fit, or report.
- A report writes a block so that pair never matches again.
- `/history` lists past chats with the final meter value, whether they reached Spark or Share, and what was revealed. `/me` shows a count of chats, sparks and shares.

### Identity

- No accounts in v1.
- Anonymous session id carried in a signed token (see the server notes in Repo layout).
