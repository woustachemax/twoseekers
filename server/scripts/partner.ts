import { SPARK_UNLOCK_METER, type Profile } from "@two-seekers/shared";
import { openClient, sleep, uniqueRecruiter, uniqueSeeker } from "./harness";

const role = process.argv[2] === "seeker" ? "seeker" : "recruiter";
const profile: Profile =
  role === "seeker"
    ? uniqueSeeker()
    : uniqueRecruiter({ roleFamily: "marketing", mustHaveSkills: ["seo", "copywriting"], experienceBand: "2_5", locationPolicy: "remote", compBand: "in_1000000_2000000", companyName: "Lumen Pay", roleTitle: "Growth Marketer", pitch: "Fintech hiring its first growth marketer" } as never);

const replies = [
  "That sounds great, tell me more about what you enjoy most",
  "We care a lot about ownership and moving quickly together",
  "Our team is small, so everyone talks to customers every week",
  "What kind of problems would you like to work on next",
  "I like that, it fits how we plan the next quarter",
];

const client = await openClient(`partner ${role}`);
const log = (...a: unknown[]) => console.log(new Date().toISOString().slice(11, 19), ...a);
client.send({ type: "join", profile });
log("joined as", role);
const matched = await client.next("matched", () => true, 10 * 60 * 1000);
const unlockAt = Date.now() + matched.sparkUnlockMs;
log("matched, score", matched.partner.score);
let meter = 0;
let sparked = false;
let pressedSpark = false;
let n = 0;

for (;;) {
  const event = await client.next("message", () => true, 20 * 60 * 1000).catch(() => null);
  for (const e of client.drain()) {
    if (e.type === "chemistry") meter = e.value;
    if (e.type === "sparked") {
      sparked = true;
      log("sparked, partner sees stage", e.partner.stage);
      await sleep(1500);
      client.send({ type: "share" });
      log("pressed share");
    }
    if (e.type === "shared") log("shared, links", Object.keys(e.partner.links));
    if (e.type === "ended") {
      log("ended", e.reason);
      process.exit(0);
    }
  }
  if (!event) break;
  if (event.from === "them") {
    client.send({ type: "typing", typing: true });
    await sleep(800);
    client.send({ type: "message", text: replies[n++ % replies.length] });
  }
  if (!pressedSpark && !sparked && meter >= SPARK_UNLOCK_METER) {
    const wait = Math.max(0, unlockAt - Date.now());
    pressedSpark = true;
    setTimeout(() => {
      client.send({ type: "spark" });
      log("pressed spark");
    }, wait + 500);
  }
}
