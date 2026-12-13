import type { HistoryItem, StatsResponse } from "@two-seekers/shared";
import { api, check, finish, leaks, matchedPair, newSession, openClient, sleep, startTestServer, uniqueRecruiter, uniqueSeeker } from "./harness";

async function stage0() {
  console.log("\n== Stage 0: session, matching, chat, blocking, skip");
  const cookieA = await newSession();
  const cookieB = await newSession();
  check("two separate signed session tokens", cookieA !== cookieB && cookieA.startsWith("v1."));

  let refused = "";
  try {
    await openClient("anon", "v1.00000000-0000-0000-0000-000000000000.9999999999999.forged");
  } catch (e) {
    refused = (e as Error).message;
  }
  check("websocket refuses an unknown session", refused.includes("401"), refused);

  let foreign = "";
  try {
    await openClient("foreign", cookieA, "https://evil.example");
  } catch (e) {
    foreign = (e as Error).message;
  }
  check("websocket refuses an origin outside ALLOWED_ORIGINS", foreign.includes("403"), foreign);
  const preflight = await fetch(`${process.env.SERVER_URL ?? "http://localhost:4000"}/session`, {
    method: "OPTIONS",
    headers: { Origin: "http://127.0.0.1:3000", "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "authorization" },
  });
  check(
    "a second allowed origin gets a CORS preflight for the bearer header",
    preflight.headers.get("access-control-allow-origin") === "http://127.0.0.1:3000" &&
      /authorization/i.test(preflight.headers.get("access-control-allow-headers") ?? ""),
  );

  const { seeker, recruiter, sm, rm } = await matchedPair();
  check("seeker and recruiter who pass the filters get matched", sm.chatId === rm.chatId, { score: sm.partner.score });
  check("stage 0 payloads leak nothing private", leaks([sm, rm]).length === 0, leaks([sm, rm]));
  check("timer is 10 minutes", sm.endsAt - sm.startedAt === 10 * 60 * 1000);

  recruiter.send({ type: "typing", typing: true });
  check("typing indicator relays", (await seeker.next("typing")).typing === true);
  seeker.send({ type: "message", text: "Hello, what does the team build?" });
  const got = await recruiter.next("message", (e) => e.from === "them");
  check("messages are delivered", got.text === "Hello, what does the team build?");

  seeker.send({ type: "message", text: "my portfolio is jane.dev" });
  check("a link is blocked for the sender", (await seeker.next("blocked")).notice.length > 0);
  recruiter.send({ type: "message", text: "We are Northwind Labs" });
  check("the company name is blocked", (await recruiter.next("blocked")).notice.length > 0);
  seeker.send({ type: "message", text: "x".repeat(501) });
  check("501 characters are rejected", /500/.test((await seeker.next("error")).message));
  await sleep(200);
  check(
    "blocked text never reaches the other side",
    !recruiter.all.concat(seeker.all).some((e) => e.type === "message" && /jane\.dev|Northwind|xxxx/.test(e.text)),
  );

  seeker.send({ type: "extend" });
  const half = await recruiter.next("extend_state");
  check("one extend press is not enough", half.them === true && half.you === false);
  recruiter.send({ type: "extend" });
  const extended = await seeker.next("extended");
  check("both presses add 5 minutes", extended.endsAt - sm.endsAt === 5 * 60 * 1000);

  seeker.send({ type: "skip" });
  check("skipper is told they skipped", (await seeker.next("ended")).reason === "you_skipped");
  check("partner is told they moved on", (await recruiter.next("ended")).reason === "partner_skipped");
  seeker.send({ type: "join", profile: uniqueSeeker() });
  check("skipper can requeue", (await seeker.next("queued")).type === "queued");
  recruiter.send({ type: "join", profile: uniqueRecruiter() });
  await sleep(2500);
  const matchCount = (c: typeof seeker) => c.all.filter((e) => e.type === "matched").length;
  check("the same pair is not rematched right away", matchCount(seeker) === 1 && matchCount(recruiter) === 1);
  seeker.close();
  recruiter.close();
}

async function stage1() {
  console.log("\n== Stage 1: wildcard recruiters");
  const wildcard = uniqueRecruiter({
    hiringMode: "wildcard",
    openFamilies: ["data", "design"],
    wildcardSkills: ["sql", "figma", "python"],
    roleTitle: undefined,
    companyName: "Bluefin Systems",
    pitch: "Curious people who like data",
  } as never);
  delete (wildcard as Record<string, unknown>).roleFamily;
  delete (wildcard as Record<string, unknown>).mustHaveSkills;
  delete (wildcard as Record<string, unknown>).roleTitle;

  const dataSeeker = uniqueSeeker({ roleFamily: "data", skills: ["sql", "python", "spark"], links: {} });
  const { seeker, recruiter, sm, rm } = await matchedPair(dataSeeker, wildcard);
  check("a wildcard recruiter matches a seeker in an open family", sm.chatId === rm.chatId, { score: sm.partner.score, shared: sm.partner.sharedSkills });
  check("the seeker sees Open across roles", sm.partner.roleFamily === "open");
  const leaked = leaks(sm, [...["Bluefin", "openFamilies", '"design"', "figma", "wildcardSkills", "compBand", "linkedin"]]);
  check("the stage 0 wildcard payload leaks nothing private", leaked.length === 0, leaked);
  check("the recruiter sees the seeker's real family", rm.partner.roleFamily === "data");
  seeker.close();
  recruiter.close();

  const salesSeeker = await openClient("sales seeker");
  const wild2 = await openClient("wildcard recruiter");
  salesSeeker.send({ type: "join", profile: uniqueSeeker({ roleFamily: "sales", skills: ["crm", "closing", "excel"], links: {} }) });
  wild2.send({ type: "join", profile: wildcard });
  await sleep(2500);
  check("a seeker outside the open families is not matched", !salesSeeker.all.some((e) => e.type === "matched"));
  salesSeeker.close();
  wild2.close();
}

async function stage2() {
  console.log("\n== Stage 2: chemistry, Spark, Share, feedback, history (own server, Spark unlock 1.5s)");
  const server = await startTestServer(4100, { SPARK_UNLOCK_MS: "1500" });
  const previous = process.env.SERVER_URL;
  process.env.SERVER_URL = server.url;
  try {
    const { seeker, recruiter, sm } = await matchedPair();
    check("matched reports the Spark unlock delay", sm.sparkUnlockMs === 1500);

    seeker.send({ type: "spark" });
    check("Spark is locked right after matching", /Spark unlocks/.test((await seeker.next("error")).message));

    for (let i = 0; i < 5; i++) {
      seeker.send({ type: "message", text: `Here is a thoughtful message number ${i} about the work` });
      await recruiter.next("message", (e) => e.from === "them");
      recruiter.send({ type: "message", text: `And a thoughtful reply number ${i} about the team` });
      await seeker.next("message", (e) => e.from === "them");
    }
    await sleep(200);
    const meters = (c: typeof seeker) => c.all.filter((e) => e.type === "chemistry").map((e) => (e.type === "chemistry" ? e.value : 0));
    check("both sides see the same meter after every message", JSON.stringify(meters(seeker)) === JSON.stringify(meters(recruiter)), meters(seeker));
    check("the meter reaches 60", Math.max(...meters(seeker)) >= 60);

    await sleep(1600);
    const before = recruiter.all.length;
    seeker.send({ type: "spark" });
    check("the presser sees waiting for them", (await seeker.next("spark_state")).you === true);
    await sleep(500);
    check("a one sided Spark press tells the other side nothing", recruiter.all.length === before);

    recruiter.send({ type: "spark" });
    const [toSeeker, toRecruiter] = await Promise.all([seeker.next("sparked"), recruiter.next("sparked")]);
    check("a mutual Spark reveals stage 1 to both", toSeeker.partner.stage === 1 && toRecruiter.partner.stage === 1);
    check("stage 1 shows company and title to the seeker", toSeeker.partner.role === "recruiter" && toSeeker.partner.companyName === "Northwind Labs");
    check("stage 1 shows the first name to the recruiter", toRecruiter.partner.role === "seeker" && toRecruiter.partner.firstName === "Priya");
    const stageOneLeaks = leaks([toSeeker, toRecruiter], ["github.com", "linkedin.com", "jobs.example.com", "links", "salaryBand", "compBand", "in_2000000_3500000"]);
    check("stage 1 payloads leak no links or pay", stageOneLeaks.length === 0, stageOneLeaks);
    check("Spark adds 5 minutes", toSeeker.endsAt - sm.endsAt === 5 * 60 * 1000);

    const beforeShare = seeker.all.length;
    recruiter.send({ type: "share" });
    check("a one sided Share press is blind", (await recruiter.next("share_state")).you === true);
    await sleep(400);
    check("the other side hears nothing about Share", seeker.all.length === beforeShare);
    seeker.send({ type: "share" });
    const [sharedToSeeker, sharedToRecruiter] = await Promise.all([seeker.next("shared"), recruiter.next("shared")]);
    check(
      "a mutual Share reveals links to both",
      sharedToSeeker.partner.links.jobPosting === "https://jobs.example.com/platform-123" &&
        sharedToRecruiter.partner.links.github === "https://github.com/priya-dev",
    );
    const payLeaks = leaks([sharedToSeeker, sharedToRecruiter], ["salaryBand", "compBand", "in_2000000_3500000", "20,00,000", "LPA"]);
    check("stage 2 payloads still carry no pay", payLeaks.length === 0, payLeaks);

    seeker.send({ type: "skip" });
    const ended = await recruiter.next("ended");

    let history = await api<{ items: HistoryItem[] }>(seeker.session, "/history");
    for (let i = 0; i < 20 && !history.body.items.find((x) => x.id === ended.chatId)?.endedAt; i++) {
      await sleep(250);
      history = await api<{ items: HistoryItem[] }>(seeker.session, "/history");
    }
    const item = history.body.items.find((i) => i.id === ended.chatId);
    check("history lists the chat with meter, Spark and Share", Boolean(item && item.sparked && item.shared && item.finalMeter >= 60), item && { meter: item.finalMeter });
    check("history shows the revealed links", item?.partner?.stage === 2 && Boolean(item.partner.links.jobPosting));
    check("history never carries pay", leaks(history.body, ["salaryBand", "compBand", "in_2000000_3500000"]).length === 0);
    const stats = await api<StatsResponse>(seeker.session, "/me/stats");
    check("stats count chats, sparks and shares", stats.body.chats >= 1 && stats.body.sparks >= 1 && stats.body.shares >= 1, stats.body);

    const fb = await api<{ ok: boolean; blocked: boolean }>(recruiter.session, `/chats/${ended.chatId}/feedback`, {
      method: "POST",
      body: JSON.stringify({ verdict: "report" }),
    });
    check("a report saves feedback and writes a block", fb.status === 200 && fb.body.blocked === true);
    const stranger = await newSession();
    const denied = await api(stranger, `/chats/${ended.chatId}/feedback`, { method: "POST", body: JSON.stringify({ verdict: "again" }) });
    check("someone outside the chat cannot leave feedback", denied.status === 404);
    seeker.close();
    recruiter.close();

    const solo = await matchedPair();
    await sleep(1600);
    const quiet = solo.recruiter.all.length;
    solo.seeker.send({ type: "spark" });
    await sleep(300);
    solo.seeker.send({ type: "skip" });
    const soloEnd = await solo.recruiter.next("ended");
    check("a one sided press that never completes reveals nothing", !solo.recruiter.all.slice(quiet).some((e) => e.type === "sparked" || e.type === "spark_state"), soloEnd.reason);
    solo.seeker.close();
    solo.recruiter.close();
  } finally {
    process.env.SERVER_URL = previous;
    server.stop();
  }
}

async function stage3() {
  console.log("\n== Stage 3: solo demo with a bot (own server, Spark unlock 3s, bot delays x0.2)");
  const server = await startTestServer(4101, { SPARK_UNLOCK_MS: "3000", BOT_TIME_SCALE: "0.2", BOT_SHARE_PROBABILITY: "1", DEMO_BOTS: "true" });
  const previous = process.env.SERVER_URL;
  process.env.SERVER_URL = server.url;
  try {
    const live0 = await (await fetch(`${server.url}/stats/live`)).json();
    const me = await openClient("solo seeker");
    me.send({ type: "join", profile: uniqueSeeker({ links: { github: "https://github.com/solo-dev" } }), demo: true });
    await me.next("queued");
    const live1 = (await (await fetch(`${server.url}/stats/live`)).json()) as { seekers: number; recruiters: number };
    check("live counts show the waiting person", live1.seekers === live0.seekers + 1, live1);

    const started = Date.now();
    const matched = await me.next("matched", () => true, 15_000);
    const waited = Date.now() - started;
    check("a bot joins after about 8 seconds", matched.demo && waited >= 7000 && waited < 12_000, { waitedMs: waited });
    check("the bot passes the hard filters for this seeker", matched.partner.roleFamily === "engineering", { score: matched.partner.score });
    const live2 = (await (await fetch(`${server.url}/stats/live`)).json()) as { seekers: number; recruiters: number };
    check("live counts never include bots", live2.recruiters === live0.recruiters && live2.seekers === live0.seekers, live2);

    const opener = await me.next("message", (e) => e.from === "them", 10_000);
    check("the bot opens the conversation", opener.text.length > 0, opener.text);

    for (let i = 0; i < 5; i++) {
      me.send({ type: "message", text: `Here is a thoughtful message number ${i} about the platform work I do` });
      await me.next("message", (e) => e.from === "them", 15_000);
    }
    const meters = me.all.filter((e) => e.type === "chemistry").map((e) => (e.type === "chemistry" ? e.value : 0));
    check("the meter reaches 60 in a solo demo", Math.max(...meters) >= 60, meters.at(-1));

    me.send({ type: "message", text: "which company is this, do you have a website like ledgerline.example.com?" });
    await me.next("message", (e) => e.from === "them", 15_000).catch(() => null);
    const botTexts = me.all.filter((e) => e.type === "message" && e.from === "them").map((e) => (e.type === "message" ? e.text : ""));
    check("the bot never says its company name before Spark", !botTexts.some((t) => /Ledgerline/i.test(t)));

    await sleep(Math.max(0, 3200 - (Date.now() - started - waited)));
    me.send({ type: "spark" });
    const sparked = await me.next("sparked", () => true, 30_000);
    check("the bot sparks back", sparked.partner.stage === 1 && sparked.partner.role === "recruiter", sparked.partner.role === "recruiter" ? sparked.partner.companyName : null);

    me.send({ type: "share" });
    const shared = await me.next("shared", () => true, 30_000);
    check("the bot shares, reaching the full reveal", Object.keys(shared.partner.links).length > 0, Object.keys(shared.partner.links));
    check("the reveal carries no pay", leaks(shared, ["compBand", "salaryBand", "in_2000000_3500000"]).length === 0);

    me.send({ type: "leave" });
    await sleep(300);
    let history = await api<{ items: HistoryItem[] }>(me.session, "/history");
    for (let i = 0; i < 20 && !history.body.items[0]?.endedAt; i++) {
      await sleep(250);
      history = await api<{ items: HistoryItem[] }>(me.session, "/history");
    }
    const item = history.body.items[0];
    check("history labels the bot chat as demo and records the Share", Boolean(item?.demo && item.shared), item && { demo: item.demo, shared: item.shared });
    me.close();
  } finally {
    process.env.SERVER_URL = previous;
    server.stop();
  }
}

async function botsOff() {
  console.log("\n== Demo bots off (own server, DEMO_BOTS=false)");
  const server = await startTestServer(4102, { DEMO_BOTS: "false" });
  const previous = process.env.SERVER_URL;
  process.env.SERVER_URL = server.url;
  try {
    const info = (await (await fetch(`${server.url}/session`, { method: "POST", headers: { Origin: "http://localhost:3000" } })).json()) as { demoBots: boolean };
    check("the session response says demo bots are off", info.demoBots === false);
    const me = await openClient("demo joiner");
    me.send({ type: "join", profile: uniqueSeeker(), demo: true });
    await me.next("queued");
    const live = (await (await fetch(`${server.url}/stats/live`)).json()) as { seekers: number };
    check("a demo join waits in the normal queue", live.seekers >= 1, live);
    await sleep(10_500);
    check("no bot partner appears after the demo wait", !me.all.some((e) => e.type === "matched"));
    me.close();
  } finally {
    process.env.SERVER_URL = previous;
    server.stop();
  }
}

const suites: Record<string, () => Promise<void>> = { stage0, stage1, stage2, stage3, botsOff };
const wanted = process.argv.slice(2);
for (const [name, run] of Object.entries(suites)) {
  if (wanted.length && !wanted.includes(name)) continue;
  try {
    await run();
  } catch (e) {
    check(`${name} crashed`, false, (e as Error).message);
  }
}
finish();
