# Two Seekers

Two Seekers is an anonymous one to one text chat between a job seeker and a recruiter. You are matched on fit, chat without names, and only reveal who you are when you both want to.

## Demo

![Two Seekers demo](docs/demo.gif)

The GIF above is a placeholder. Record a solo demo (see [Try it alone](#try-it-alone)) and save it as `docs/demo.gif`.

## How it works

### Screening

Screening takes under a minute and is mostly tapping chips.

- **Job seekers** pick a role family, 3 to 5 skills, an experience band, where they live and want to work, whether they are open to remote, where they can work without a visa, a salary band in that country's currency, one line on what they want to talk about, and optionally a first name and links.
- **Recruiters** either hire for one role (role family, must-have skills, role title) or look for the right people across fields (up to 4 role families or Any, and up to 5 skills from any field). Both give the role's country, location policy, sponsorship, a comp band, the company name and a one line pitch.

Salary, comp, names, the company and links are private. Your profile is saved in your browser.

### Matching

Four hard filters must all pass, and they never relax:

1. **Role family**: the same family, or one the wildcard recruiter is open to.
2. **Location**: a remote role for someone open to remote, or the role sits in the country the seeker wants to work in.
3. **Sponsorship**: the role is remote, the seeker can already work there, or the recruiter sponsors visas.
4. **Pay**: the salary and comp ranges overlap, converted to US dollars when currencies differ.

Pairs that pass get a score out of 100: up to 70 for how many of the recruiter's skills the seeker has, up to 15 for how much of the seeker's stack the role needs, and up to 15 for how close their experience levels are. Live matching starts at a score of 50 and relaxes to any passing pair after 20 seconds.

### The Spark ladder

- **Anonymous chat.** You see the other side's role family, the skills you share, the match score and their one line. Links, emails and the company name are blocked in messages. You get 10 minutes, and both can press Extend for 5 more.
- **Spark.** A shared chemistry meter grows with balanced, thoughtful, quick back and forth. Once it reaches 60 after 3 minutes, Spark unlocks. Pressing is blind: the other side never learns you pressed unless they press too. A mutual Spark reveals experience, skills, country, the recruiter's company and title, and the seeker's first name if given, and adds 5 minutes.
- **Share.** After a Spark, both can press Share contact (also blind) to swap links.
- **After the chat.** Mark would talk again, not a fit, or report. A report blocks that pair for good. `/history` keeps what was revealed.

Pay is never shown to the other side at any step.

## Setup

Requirements: Node 24, pnpm 12, and a Postgres database (Neon, or local through Docker).

```bash
pnpm install
cp server/.env.example server/.env
cp web/.env.example web/.env.local
```

Fill in `server/.env`, then run the migrations and start both apps:

```bash
pnpm db:migrate
pnpm dev
```

The web app runs on http://localhost:3000 and the server on http://localhost:4000.

For a local database instead of Neon, run `pnpm db:up` and set `DATABASE_URL=postgresql://two_seekers:two_seekers@localhost:5432/two_seekers?sslmode=disable`.

### Environment variables

| Package | Variable | Needed | What it does |
| --- | --- | --- | --- |
| server | `DATABASE_URL` | yes | Postgres connection string. Use the pooled Neon URL; migrations switch to the direct host themselves. |
| server | `ALLOWED_ORIGINS` | yes in production | Comma separated web origins allowed for CORS and the websocket. Defaults to `http://localhost:3000,http://127.0.0.1:3000`. |
| server | `SESSION_SECRET` | yes in production | At least 32 random characters used to sign session tokens. The server refuses to start in production without it. |
| server | `PORT` | no | Defaults to 4000 (8080 in the Docker image). |
| server | `DEMO_BOTS` | no | `true` or `false` turns demo bots on or off. Unset means on outside production and off when `NODE_ENV=production`. Production leaves it unset, so demo bots are off there. |
| server | `ANTHROPIC_API_KEY` | no | Lets demo bots reply with Claude. Without it they use scripted replies. |
| web | `NEXT_PUBLIC_SERVER_URL` | yes in production | Base URL of the server. |
| web | `NEXT_PUBLIC_WS_URL` | no | Websocket URL if it differs from the server URL with `/ws`. |

### Sessions across domains

There are no accounts. `POST /session` returns a signed, anonymous session token that the web app stores in localStorage. HTTP calls send it as `Authorization: Bearer`, and the chat websocket sends it in the handshake as the subprotocol pair `["two-seekers", token]`. This works when the web app and the server are on different domains, where a cookie would not reach the websocket.

## Try it alone

Demo bots are for local testing and are off in production. Locally they are on by default (set `DEMO_BOTS=false` to turn them off). Finish screening, then on your profile press **or try a demo** (or open `/chat?demo=1`). If nobody real is waiting, a demo partner joins after 8 seconds. Bots reply, react to the chemistry meter, press Spark after it unlocks and usually Share afterwards, so you can reach the full reveal on your own.

## Checks

```bash
pnpm verify        # every test suite, typecheck and the web production build
pnpm check:chat    # two websocket clients against the running server, plus a solo demo
pnpm db:check      # shows the sessions table and applied migrations
```

## Deploying

The web app goes on Vercel, the websocket server on Fly.io, and the database stays on Neon. The server keeps the queue and live chats in memory, so run exactly one server machine. Steps:

1. Fly: create the app, set `DATABASE_URL`, `SESSION_SECRET` and `ALLOWED_ORIGINS` as secrets (leave `DEMO_BOTS` unset so demo bots stay off), then run `fly deploy . --config server/fly.toml --dockerfile server/Dockerfile` from the repository root. Migrations run as the release command.
2. Vercel: import the repository with root directory `web`, set `NEXT_PUBLIC_SERVER_URL` to the Fly URL, and deploy.
3. Add the Vercel domain to `ALLOWED_ORIGINS` on Fly.
