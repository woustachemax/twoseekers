"use client";

import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import {
  TYPING_IDLE_MS,
  TYPING_THROTTLE_MS,
  type ClientEvent,
  type EndReason,
  type Profile,
  type ServerEvent,
  type StageZeroView,
  type VisibleProfile,
} from "@two-seekers/shared";
import { WS_PROTOCOL, WS_URL, ensureSession } from "./server";

const CONNECT_TIMEOUT_MS = 8000;

export type ChatMessage = { id: string; from: "you" | "them"; text: string; at: number };

export type ChatState =
  | { phase: "connecting" }
  | { phase: "queued"; since: number }
  | {
      phase: "chatting";
      chatId: string;
      demo: boolean;
      partner: VisibleProfile;
      startedAt: number;
      endsAt: number;
      sparkUnlockAt: number;
      messages: ChatMessage[];
      partnerTyping: boolean;
      extend: { you: boolean; them: boolean };
      meter: number;
      sparkPressed: boolean;
      sharePressed: boolean;
      sparkedAt: number | null;
      notice: string | null;
    }
  | { phase: "ended"; reason: EndReason; chatId: string; demo: boolean; partner: VisibleProfile | null }
  | { phase: "error"; message: string };

type Action =
  | { type: "server"; event: ServerEvent; receivedAt: number }
  | { type: "extended_by"; ms: number }
  | { type: "sparked_local"; partner: VisibleProfile; ms: number; at: number }
  | { type: "connecting" }
  | { type: "lost"; message: string }
  | { type: "clear_notice" };

function reducer(state: ChatState, action: Action): ChatState {
  if (action.type === "connecting") return { phase: "connecting" };
  if (action.type === "lost") return state.phase === "ended" ? state : { phase: "error", message: action.message };
  if (action.type === "clear_notice") return state.phase === "chatting" ? { ...state, notice: null } : state;
  if (action.type === "extended_by") return state.phase === "chatting" ? { ...state, endsAt: state.endsAt + action.ms } : state;
  if (action.type === "sparked_local") {
    return state.phase === "chatting"
      ? { ...state, partner: action.partner, endsAt: state.endsAt + action.ms, sparkedAt: action.at, notice: null }
      : state;
  }

  const e = action.event;
  switch (e.type) {
    case "queued":
      return { phase: "queued", since: action.receivedAt };
    case "matched":
      return {
        phase: "chatting",
        chatId: e.chatId,
        demo: e.demo,
        partner: e.partner,
        startedAt: action.receivedAt,
        endsAt: action.receivedAt + (e.endsAt - e.startedAt),
        sparkUnlockAt: action.receivedAt + e.sparkUnlockMs,
        messages: [],
        partnerTyping: false,
        extend: { you: false, them: false },
        meter: 0,
        sparkPressed: false,
        sharePressed: false,
        sparkedAt: null,
        notice: null,
      };
    case "ended":
      return {
        phase: "ended",
        reason: e.reason,
        chatId: e.chatId,
        demo: state.phase === "chatting" ? state.demo : false,
        partner: state.phase === "chatting" ? state.partner : null,
      };
    case "error":
      if (state.phase === "chatting") return { ...state, notice: e.message };
      return state.phase === "ended" ? state : { phase: "error", message: e.message };
  }
  if (state.phase !== "chatting") return state;
  switch (e.type) {
    case "message":
      return {
        ...state,
        messages: [...state.messages, { id: e.id, from: e.from, text: e.text, at: e.at }],
        partnerTyping: e.from === "them" ? false : state.partnerTyping,
        notice: e.from === "you" ? null : state.notice,
      };
    case "blocked":
      return { ...state, notice: e.notice };
    case "typing":
      return { ...state, partnerTyping: e.typing };
    case "extend_state":
      return { ...state, extend: { you: e.you, them: e.them } };
    case "chemistry":
      return { ...state, meter: e.value };
    case "spark_state":
      return { ...state, sparkPressed: true };
    case "share_state":
      return { ...state, sharePressed: true };
    case "shared":
      return { ...state, partner: e.partner };
  }
  return state;
}

export function useChat(profile: Profile | null, demoRequested = false) {
  const [demo, setDemo] = useState(false);
  const [state, dispatch] = useReducer(reducer, { phase: "connecting" });
  const wsRef = useRef<WebSocket | null>(null);
  const serverEndsAt = useRef(0);
  const typingSentAt = useRef(0);
  const typingIdle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [attempt, retry] = useReducer((n: number) => n + 1, 0);

  const send = useCallback((event: ClientEvent) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(event));
  }, []);

  useEffect(() => {
    if (!profile) return;
    let cancelled = false;
    let ws: WebSocket | null = null;
    let connectTimer: ReturnType<typeof setTimeout> | null = null;
    dispatch({ type: "connecting" });

    ensureSession()
      .then(({ token, demoBots }) => {
        if (cancelled) return;
        const wantsDemo = demoRequested && demoBots;
        setDemo(wantsDemo);
        const socket = new WebSocket(WS_URL, [WS_PROTOCOL, token]);
        ws = socket;
        wsRef.current = socket;
        connectTimer = setTimeout(() => {
          if (socket.readyState !== WebSocket.OPEN) socket.close();
        }, CONNECT_TIMEOUT_MS);
        socket.onopen = () => {
          if (connectTimer) clearTimeout(connectTimer);
          socket.send(JSON.stringify({ type: "join", profile, demo: wantsDemo } satisfies ClientEvent));
        };
        socket.onmessage = (msg) => {
          const event = JSON.parse(String(msg.data)) as ServerEvent;
          const receivedAt = Date.now();
          if (event.type === "matched") serverEndsAt.current = event.endsAt;
          if (event.type === "extended") {
            dispatch({ type: "extended_by", ms: event.endsAt - serverEndsAt.current });
            serverEndsAt.current = event.endsAt;
            return;
          }
          if (event.type === "sparked") {
            dispatch({ type: "sparked_local", partner: event.partner, ms: event.endsAt - serverEndsAt.current, at: receivedAt });
            serverEndsAt.current = event.endsAt;
            return;
          }
          dispatch({ type: "server", event, receivedAt });
          if (event.type === "ended" && event.reason === "you_skipped") {
            ws?.send(JSON.stringify({ type: "join", profile, demo: wantsDemo } satisfies ClientEvent));
          }
        };
        socket.onclose = () => {
          if (connectTimer) clearTimeout(connectTimer);
          if (!cancelled) dispatch({ type: "lost", message: "Connection lost." });
        };
      })
      .catch(() => {
        if (!cancelled) dispatch({ type: "lost", message: "Could not reach the chat server." });
      });

    return () => {
      cancelled = true;
      if (connectTimer) clearTimeout(connectTimer);
      if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: "leave" } satisfies ClientEvent));
      ws?.close();
      wsRef.current = null;
    };
  }, [profile, attempt, demoRequested]);

  const stopTyping = useCallback(() => {
    if (typingIdle.current) clearTimeout(typingIdle.current);
    typingIdle.current = null;
    if (typingSentAt.current) send({ type: "typing", typing: false });
    typingSentAt.current = 0;
  }, [send]);

  const typed = useCallback(() => {
    const now = Date.now();
    if (now - typingSentAt.current > TYPING_THROTTLE_MS) {
      send({ type: "typing", typing: true });
      typingSentAt.current = now;
    }
    if (typingIdle.current) clearTimeout(typingIdle.current);
    typingIdle.current = setTimeout(stopTyping, TYPING_IDLE_MS);
  }, [send, stopTyping]);

  return {
    state,
    demo,
    sendMessage: (text: string) => {
      stopTyping();
      send({ type: "message", text });
    },
    typed,
    extend: () => send({ type: "extend" }),
    spark: () => send({ type: "spark" }),
    share: () => send({ type: "share" }),
    skip: () => send({ type: "skip" }),
    findAnother: () => send({ type: "join", profile: profile!, demo }),
    clearNotice: () => dispatch({ type: "clear_notice" }),
    reconnect: retry,
  };
}
