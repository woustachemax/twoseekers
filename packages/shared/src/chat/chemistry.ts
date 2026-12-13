import { CHEMISTRY, SPARK_UNLOCK_METER, SPARK_UNLOCK_MS } from "./constants";

export type ChemistryMessage = { from: 0 | 1; text: string; at: number };

export type ChemistryBreakdown = { volume: number; balance: number; substance: number; responsiveness: number };

const words = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

export function chemistryBreakdown(messages: ChemistryMessage[]): ChemistryBreakdown {
  const { weights, volumeTarget, rampMessages, substantialWords, quickReplyMs } = CHEMISTRY;
  const count = messages.length;
  if (count === 0) return { volume: 0, balance: 0, substance: 0, responsiveness: 0 };

  const ramp = Math.min(count / rampMessages, 1);
  const fromA = messages.filter((m) => m.from === 0).length;
  const fromB = count - fromA;
  const balanceShare = fromA && fromB ? 1 - Math.abs(fromA - fromB) / count : 0;
  const substantialShare = messages.filter((m) => words(m.text) >= substantialWords).length / count;

  let replies = 0;
  let quick = 0;
  for (let i = 1; i < count; i++) {
    if (messages[i].from === messages[i - 1].from) continue;
    replies += 1;
    if (messages[i].at - messages[i - 1].at <= quickReplyMs) quick += 1;
  }
  const quickShare = replies ? quick / replies : 0;

  return {
    volume: weights.volume * Math.min(count / volumeTarget, 1),
    balance: weights.balance * balanceShare * ramp,
    substance: weights.substance * substantialShare * ramp,
    responsiveness: weights.responsiveness * quickShare * ramp,
  };
}

export function computeChemistry(messages: ChemistryMessage[]) {
  const b = chemistryBreakdown(messages);
  return Math.max(0, Math.min(100, Math.round(b.volume + b.balance + b.substance + b.responsiveness)));
}

export function sparkUnlocked(meter: number, elapsedMs: number, unlockMs: number = SPARK_UNLOCK_MS) {
  return meter >= SPARK_UNLOCK_METER && elapsedMs >= unlockMs;
}
