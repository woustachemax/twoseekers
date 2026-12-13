import type { Stage } from "../visibility";
import { BOT_REPLY_MAX_WORDS } from "./constants";
import type { BotPersona } from "./bots";

const RULES: { match: RegExp; reply: (bot: BotPersona) => string }[] = [
  { match: /\b(salary|pay|comp|money|budget)\b/i, reply: () => "Pay looks like it lines up, that is why we matched. Happy to go into detail once we know it is a fit." },
  { match: /\b(remote|office|hybrid|onsite|location|relocat)/i, reply: (b) => b.lines.find((l) => /remote|office/i.test(l)) ?? "We are flexible about where people work." },
  { match: /\b(team|who would i|manager|colleagues)\b/i, reply: (b) => b.lines.find((l) => /team|people/i.test(l)) ?? "It is a small team that works closely together." },
  { match: /\b(name|company|who are you|where do you work)\b/i, reply: () => "Names and companies stay hidden until we both press Spark. Keep chatting and we can unlock them." },
  { match: /\b(link|linkedin|email|contact|github|portfolio)\b/i, reply: () => "Links unlock once we both Spark and then both Share. I would like that if this keeps going well." },
  { match: /\b(hi|hello|hey)\b/i, reply: () => "Hi! Great to meet you. Tell me a bit about what you are looking for next." },
];

export function clampWords(text: string, max = BOT_REPLY_MAX_WORDS) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= max) return words.join(" ");
  return `${words.slice(0, max).join(" ").replace(/[,;:]$/, "")}…`;
}

export function scriptedReply(bot: BotPersona, userText: string, turn: number, stage: Stage = 0) {
  if (stage >= 1 && /\b(name|company|who are you)\b/i.test(userText) && bot.profile.role === "recruiter") {
    return clampWords(`I am ${bot.name} from ${bot.profile.companyName}. Great to put a name to the chat.`);
  }
  const rule = RULES.find((r) => r.match.test(userText));
  const base = rule ? rule.reply(bot) : bot.lines[turn % bot.lines.length];
  const question = /\?\s*$/.test(base) ? "" : turn % 2 === 0 ? ` ${bot.lines.find((l) => l.endsWith("?")) ?? ""}` : "";
  return clampWords(`${base}${question}`.trim());
}
