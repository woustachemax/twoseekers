import Anthropic from "@anthropic-ai/sdk";
import { BOT_MODEL, BOT_REPLY_MAX_WORDS, clampWords, type BotPersona, type Stage } from "@two-seekers/shared";
import { env } from "../env";

const client = env.anthropicApiKey ? new Anthropic({ apiKey: env.anthropicApiKey, timeout: 15_000, maxRetries: 1 }) : null;

export const llmEnabled = client !== null;

export type Turn = { from: "bot" | "human"; text: string };

const STAGE_RULES: Record<Stage, string> = {
  0: "The chat is anonymous. Never share your name, your company, your role title, any link, email address or exact salary. If asked, say those unlock after you both press Spark.",
  1: "You both pressed Spark, so you may share your first name, company and role title. Still never share links or email addresses until you both press Share.",
  2: "You both pressed Share, so you may mention your links if it helps.",
};

export function personaPrompt(bot: BotPersona, stage: Stage) {
  const p = bot.profile;
  const identity =
    p.role === "recruiter"
      ? `You are ${bot.name}, a recruiter. ${bot.background}. Company: ${p.companyName}.${p.roleTitle ? ` Role: ${p.roleTitle}.` : ""} Pitch: ${p.pitch}.`
      : `You are ${bot.name}, a job seeker. ${bot.background}. What you want to talk about: ${p.talkAbout}.`;
  return [
    "You are a demo chat partner in Two Seekers, an anonymous one to one text chat between job seekers and recruiters.",
    identity,
    `Your voice: ${bot.voice}.`,
    "Facts you can draw on:",
    ...bot.lines.map((l) => `- ${l}`),
    STAGE_RULES[stage],
    `Reply in plain text, under ${BOT_REPLY_MAX_WORDS} words, one or two sentences, no emoji, no lists. Stay in character and keep the conversation going, often with one short question.`,
  ].join("\n");
}

export async function generateReply(bot: BotPersona, stage: Stage, transcript: Turn[]): Promise<string | null> {
  if (!client) return null;
  const messages: Anthropic.MessageParam[] = [{ role: "user", content: "[The chat has started.]" }];
  for (const turn of transcript) messages.push({ role: turn.from === "bot" ? "assistant" : "user", content: turn.text });
  if (messages[messages.length - 1].role === "assistant") return null;
  try {
    const response = await client.messages.create({
      model: BOT_MODEL,
      max_tokens: 1024,
      system: personaPrompt(bot, stage),
      thinking: { type: "disabled" },
      output_config: { effort: "low" },
      messages,
    });
    if (response.stop_reason === "refusal") return null;
    const text = response.content
      .flatMap((block) => (block.type === "text" ? [block.text] : []))
      .join(" ")
      .trim();
    return text ? clampWords(text) : null;
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) console.warn("Bot reply rate limited, using a scripted reply");
    else if (error instanceof Anthropic.APIError) console.warn(`Bot reply failed with ${error.status}, using a scripted reply`);
    else console.warn("Bot reply failed, using a scripted reply");
    return null;
  }
}
