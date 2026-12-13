import { randomUUID } from "node:crypto";
import {
  CHAT_DURATION_MS,
  EXTEND_MS,
  MATCH_TICK_MS,
  REMATCH_COOLDOWN_MS,
  SPARK_BONUS_MS,
  SPARK_UNLOCK_MS,
  computeChemistry,
  findPairings,
  moderateMessage,
  pairKey,
  sparkUnlocked,
  visibleProfile,
  type ChemistryMessage,
  type ClientEvent,
  type EndReason,
  type MatchContext,
  type Pairing,
  type Profile,
  type ServerEvent,
  type Stage,
  type Waiting,
} from "@two-seekers/shared";
import { memoryStore, type ChatStore } from "./store";

export type Connection = {
  id: string;
  sessionId: string;
  send: (event: ServerEvent) => void;
  bot?: boolean;
};

type Seat = { connId: string; sessionId: string; profile: Profile; bot: boolean };

type Chat = {
  id: string;
  seats: [Seat, Seat];
  match: MatchContext;
  stage: Stage;
  startedAt: number;
  endsAt: number;
  timer: NodeJS.Timeout | null;
  extendVotes: Set<string>;
  sparkPresses: Set<string>;
  sharePresses: Set<string>;
  messages: ChemistryMessage[];
  meter: number;
  writes: Promise<void>;
};

export type HubOptions = {
  demoBots?: boolean;
  now?: () => number;
  store?: ChatStore;
  sparkUnlockMs?: number;
  log?: (message: string, error: unknown) => void;
};

export type ChatListener = (event: { type: "matched" | "ended"; chatId: string; connIds: string[] }) => void;

export class ChatHub {
  private connections = new Map<string, Connection>();
  private waiting = new Map<string, Waiting>();
  private chats = new Map<string, Chat>();
  private chatByConn = new Map<string, string>();
  private cooldowns = new Map<string, number>();
  private blocked = new Set<string>();
  private ticker: NodeJS.Timeout | null = null;
  private now: () => number;
  private store: ChatStore;
  private sparkUnlockMs: number;
  private log: (message: string, error: unknown) => void;
  private extraTick: (() => void) | null = null;
  private pending = new Set<Promise<void>>();
  private demoRequested = new Set<string>();
  private demoBots: boolean;
  private stopped = false;

  constructor(options: HubOptions = {}) {
    this.now = options.now ?? Date.now;
    this.demoBots = options.demoBots ?? false;
    this.store = options.store ?? memoryStore;
    this.sparkUnlockMs = options.sparkUnlockMs ?? SPARK_UNLOCK_MS;
    this.log = options.log ?? ((message, error) => console.error(message, error));
  }

  async start() {
    try {
      for (const [a, b] of await this.store.loadBlocks()) this.blocked.add(pairKey(a, b));
      await this.store.closeDangling();
    } catch (error) {
      this.log("Could not load blocks or close old chats", error);
    }
    if (this.stopped) return;
    this.ticker ??= setInterval(() => {
      this.matchmake();
      this.extraTick?.();
    }, MATCH_TICK_MS);
  }

  stop() {
    this.stopped = true;
    if (this.ticker) clearInterval(this.ticker);
    this.ticker = null;
    for (const chat of this.chats.values()) if (chat.timer) clearTimeout(chat.timer);
  }

  onTick(fn: () => void) {
    this.extraTick = fn;
  }

  addBlock(a: string, b: string) {
    this.blocked.add(pairKey(a, b));
  }

  isBlocked(a: string, b: string) {
    return this.blocked.has(pairKey(a, b));
  }

  connect(conn: Connection) {
    this.connections.set(conn.id, conn);
  }

  disconnect(connId: string) {
    this.waiting.delete(connId);
    this.demoRequested.delete(connId);
    const chat = this.chatFor(connId);
    if (chat) this.endChat(chat, "left", connId);
    this.connections.delete(connId);
  }

  handle(connId: string, event: ClientEvent) {
    switch (event.type) {
      case "join":
        return this.join(connId, event.profile, event.demo ?? false);
      case "message":
        return this.message(connId, event.text);
      case "typing":
        return this.toPartner(connId, { type: "typing", typing: event.typing });
      case "extend":
        return this.extend(connId);
      case "spark":
        return this.press(connId, "spark");
      case "share":
        return this.press(connId, "share");
      case "skip": {
        const chat = this.chatFor(connId);
        if (chat) this.endChat(chat, "skipped", connId);
        return;
      }
      case "leave": {
        this.waiting.delete(connId);
        this.demoRequested.delete(connId);
        const chat = this.chatFor(connId);
        if (chat) this.endChat(chat, "left", connId);
        return;
      }
    }
  }

  stats() {
    return { connections: this.connections.size, waiting: this.waiting.size, chats: this.chats.size };
  }

  waitingList() {
    return [...this.waiting.values()].map((w) => ({ ...w, bot: Boolean(this.connections.get(w.id)?.bot) }));
  }

  liveCounts() {
    let seekers = 0;
    let recruiters = 0;
    for (const w of this.waiting.values()) {
      if (this.connections.get(w.id)?.bot) continue;
      if (w.profile.role === "seeker") seekers += 1;
      else recruiters += 1;
    }
    return { seekers, recruiters };
  }

  demoCandidates(minWaitMs: number) {
    const now = this.now();
    return [...this.waiting.values()].filter(
      (w) => this.demoRequested.has(w.id) && !this.connections.get(w.id)?.bot && now - w.joinedAt >= minWaitMs,
    );
  }

  chatState(connId: string) {
    const chat = this.chatFor(connId);
    if (!chat) return null;
    return { id: chat.id, stage: chat.stage, meter: chat.meter, startedAt: chat.startedAt, messages: chat.messages.length };
  }

  pair(seekerConnId: string, recruiterConnId: string, match: MatchContext) {
    this.startChat({ seekerId: seekerConnId, recruiterId: recruiterConnId, score: match.score, sharedSkills: match.sharedSkills });
  }

  private join(connId: string, profile: Profile, demo: boolean) {
    const conn = this.connections.get(connId);
    if (!conn) return;
    if (this.chatFor(connId)) return conn.send({ type: "error", message: "You are already in a chat" });
    const joinedAt = this.waiting.get(connId)?.joinedAt ?? this.now();
    this.waiting.set(connId, { id: connId, sessionId: conn.sessionId, profile, joinedAt });
    if (demo && this.demoBots) this.demoRequested.add(connId);
    else this.demoRequested.delete(connId);
    if (!conn.bot) this.persist(null, () => this.store.saveProfile(conn.sessionId, profile), "save profile");
    conn.send({ type: "queued", since: joinedAt });
    this.matchmake();
  }

  private matchmake() {
    if (this.waiting.size < 2) return;
    const now = this.now();
    for (const [key, until] of this.cooldowns) if (until <= now) this.cooldowns.delete(key);
    const humans = [...this.waiting.values()].filter((w) => !this.connections.get(w.id)?.bot);
    const avoid = (a: string, b: string) => this.cooldowns.has(pairKey(a, b)) || this.blocked.has(pairKey(a, b));
    for (const pairing of findPairings(humans, now, avoid)) this.startChat(pairing);
  }

  private startChat(pairing: Pairing) {
    const seeker = this.waiting.get(pairing.seekerId);
    const recruiter = this.waiting.get(pairing.recruiterId);
    if (!seeker || !recruiter) return;
    this.waiting.delete(seeker.id);
    this.waiting.delete(recruiter.id);
    this.demoRequested.delete(seeker.id);
    this.demoRequested.delete(recruiter.id);

    const seat = (w: Waiting): Seat => ({
      connId: w.id,
      sessionId: w.sessionId,
      profile: w.profile,
      bot: Boolean(this.connections.get(w.id)?.bot),
    });
    const startedAt = this.now();
    const chat: Chat = {
      id: randomUUID(),
      seats: [seat(seeker), seat(recruiter)],
      match: { score: pairing.score, sharedSkills: pairing.sharedSkills },
      stage: 0,
      startedAt,
      endsAt: startedAt + CHAT_DURATION_MS,
      timer: null,
      extendVotes: new Set(),
      sparkPresses: new Set(),
      sharePresses: new Set(),
      messages: [],
      meter: 0,
      writes: Promise.resolve(),
    };
    this.chats.set(chat.id, chat);
    for (const s of chat.seats) this.chatByConn.set(s.connId, chat.id);
    this.armTimer(chat);

    const demo = chat.seats.some((s) => s.bot);
    this.persist(
      chat,
      () =>
        this.store.chatStarted({
          id: chat.id,
          seekerSessionId: chat.seats[0].bot ? null : chat.seats[0].sessionId,
          recruiterSessionId: chat.seats[1].bot ? null : chat.seats[1].sessionId,
          demo,
          score: chat.match.score,
          startedAt: new Date(startedAt),
        }),
      "record chat start",
    );

    for (const [me, other] of this.seatPairs(chat)) {
      this.connections.get(me.connId)?.send({
        type: "matched",
        chatId: chat.id,
        partner: visibleProfile(other.profile, chat.match, 0),
        startedAt: chat.startedAt,
        endsAt: chat.endsAt,
        sparkUnlockMs: this.sparkUnlockMs,
        demo,
      });
    }
  }

  private armTimer(chat: Chat) {
    if (chat.timer) clearTimeout(chat.timer);
    chat.timer = setTimeout(() => this.endChat(chat, "timeout", null), Math.max(0, chat.endsAt - this.now()));
  }

  private message(connId: string, text: string) {
    const chat = this.chatFor(connId);
    const conn = this.connections.get(connId);
    if (!chat || !conn) return;
    const recruiter = chat.seats[1].profile;
    const companyName = recruiter.role === "recruiter" ? recruiter.companyName : undefined;
    const verdict = moderateMessage(text, { stage: chat.stage, companyName });
    if (!verdict.ok) return conn.send({ type: "blocked", notice: verdict.notice });

    const id = randomUUID();
    const at = this.now();
    conn.send({ type: "message", id, from: "you", text, at });
    this.toPartner(connId, { type: "typing", typing: false });
    this.toPartner(connId, { type: "message", id, from: "them", text, at });

    chat.messages.push({ from: chat.seats[0].connId === connId ? 0 : 1, text, at });
    chat.meter = computeChemistry(chat.messages);
    for (const s of chat.seats) this.connections.get(s.connId)?.send({ type: "chemistry", value: chat.meter });
  }

  private extend(connId: string) {
    const chat = this.chatFor(connId);
    if (!chat) return;
    chat.extendVotes.add(connId);
    if (chat.extendVotes.size === 2) {
      chat.extendVotes.clear();
      chat.endsAt += EXTEND_MS;
      this.armTimer(chat);
      for (const s of chat.seats) {
        this.connections.get(s.connId)?.send({ type: "extended", endsAt: chat.endsAt });
        this.connections.get(s.connId)?.send({ type: "extend_state", you: false, them: false });
      }
      return;
    }
    for (const [me, other] of this.seatPairs(chat)) {
      this.connections.get(me.connId)?.send({
        type: "extend_state",
        you: chat.extendVotes.has(me.connId),
        them: chat.extendVotes.has(other.connId),
      });
    }
  }

  private press(connId: string, kind: "spark" | "share") {
    const chat = this.chatFor(connId);
    const conn = this.connections.get(connId);
    if (!chat || !conn) return;
    const presses = kind === "spark" ? chat.sparkPresses : chat.sharePresses;
    if (kind === "spark") {
      if (chat.stage >= 1) return;
      if (!sparkUnlocked(chat.meter, this.now() - chat.startedAt, this.sparkUnlockMs)) {
        return conn.send({ type: "error", message: "Spark unlocks once chemistry reaches 60 after 3 minutes" });
      }
    } else if (chat.stage !== 1) {
      return conn.send({ type: "error", message: "Share unlocks after a mutual Spark" });
    }
    if (presses.has(connId)) return;
    presses.add(connId);
    const seat = chat.seats.find((s) => s.connId === connId)!;
    this.persist(chat, () => this.store.pressed(kind, chat.id, seat.bot ? null : seat.sessionId), `record ${kind}`);
    conn.send(kind === "spark" ? { type: "spark_state", you: true } : { type: "share_state", you: true });
    if (presses.size < 2) return;

    if (kind === "spark") {
      chat.stage = 1;
      chat.endsAt += SPARK_BONUS_MS;
      this.armTimer(chat);
      for (const [me, other] of this.seatPairs(chat)) {
        this.connections.get(me.connId)?.send({ type: "sparked", partner: visibleProfile(other.profile, chat.match, 1), endsAt: chat.endsAt });
      }
    } else {
      chat.stage = 2;
      for (const [me, other] of this.seatPairs(chat)) {
        this.connections.get(me.connId)?.send({ type: "shared", partner: visibleProfile(other.profile, chat.match, 2) });
      }
    }
  }

  private endChat(chat: Chat, how: "timeout" | "skipped" | "left", actorConnId: string | null) {
    if (!this.chats.has(chat.id)) return;
    if (chat.timer) clearTimeout(chat.timer);
    this.chats.delete(chat.id);
    const [seeker, recruiter] = chat.seats;
    this.cooldowns.set(pairKey(seeker.sessionId, recruiter.sessionId), this.now() + REMATCH_COOLDOWN_MS);

    for (const s of chat.seats) {
      this.chatByConn.delete(s.connId);
      let reason: EndReason | null = "timeout";
      if (how === "skipped") reason = s.connId === actorConnId ? "you_skipped" : "partner_skipped";
      if (how === "left") reason = s.connId === actorConnId ? null : "partner_left";
      if (reason) this.connections.get(s.connId)?.send({ type: "ended", reason, chatId: chat.id });
    }

    this.persist(
      chat,
      () =>
        this.store.chatEnded({
          id: chat.id,
          endedAt: new Date(this.now()),
          endReason: how,
          finalMeter: chat.meter,
          stage: chat.stage,
          seekerSees: visibleProfile(recruiter.profile, chat.match, chat.stage),
          recruiterSees: visibleProfile(seeker.profile, chat.match, chat.stage),
        }),
      "record chat end",
    );
  }

  private persist(chat: Chat | null, write: () => Promise<void>, label: string) {
    const run = () => write().catch((error) => this.log(`Could not ${label}`, error));
    const promise = chat ? (chat.writes = chat.writes.then(run)) : run();
    this.pending.add(promise);
    void promise.finally(() => this.pending.delete(promise));
  }

  async drain() {
    while (this.pending.size) await Promise.allSettled([...this.pending]);
  }

  private seatPairs(chat: Chat): [Seat, Seat][] {
    return [
      [chat.seats[0], chat.seats[1]],
      [chat.seats[1], chat.seats[0]],
    ];
  }

  private chatFor(connId: string) {
    const chatId = this.chatByConn.get(connId);
    return chatId ? this.chats.get(chatId) : undefined;
  }

  private toPartner(connId: string, event: ServerEvent) {
    const chat = this.chatFor(connId);
    const partner = chat?.seats.find((s) => s.connId !== connId);
    if (partner) this.connections.get(partner.connId)?.send(event);
  }
}
