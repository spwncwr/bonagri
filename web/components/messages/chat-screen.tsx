"use client";

import {
  Fragment,
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftIcon } from "../mobile/icons";
import { authHeaders, fetchCurrentUser, type UserRole } from "../../lib/auth";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://" + "localhost" + ":3000";

// F2: polling-only MVP (plan §F2) — no WebSocket, no read receipts, no
// media. The screen refreshes every 4s and holds its own unread cursor at
// zero; the collapsed list badges come from the parent's bulk feed.
const POLL_MS = 4000;

type ThreadMessage = {
  id: string;
  body: string;
  createdAt: string;
  senderId: string;
  senderName: string;
  isOwn: boolean;
};

type ThreadPayload = {
  orderNumber: string;
  readOnly: boolean;
  unreadCount: number;
  messages: ThreadMessage[];
};

async function fetchThread(orderId: string): Promise<ThreadPayload | null> {
  const response = await fetch(
    `${API_BASE_URL}/api/orders/${orderId}/messages`,
    {
      headers: authHeaders(),
      cache: "no-store",
    },
  );

  if (!response.ok) return null;
  return (await response.json()) as ThreadPayload;
}

// Where the back arrow lands when the tab has no internal history to go
// back to (a shared or bookmarked chat URL opens cold).
const ROLE_HOME: Record<UserRole, string> = {
  BUYER: "/orders",
  SUPPLIER: "/supplier/orders",
  AGRO_DEALER: "/supplier/orders",
  TRANSPORTER: "/transport",
  ADMIN: "/admin",
};

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0].charAt(0);
  const last = parts.length > 1 ? parts[parts.length - 1].charAt(0) : "";
  return (first + last).toUpperCase();
}

function dayKey(iso: string): string {
  // en-CA formats as YYYY-MM-DD — a stable local calendar-day grouping key.
  return new Date(iso).toLocaleDateString("en-CA");
}

function dayLabel(iso: string): string {
  const date = new Date(iso);
  const today = new Date();
  if (date.toDateString() === today.toDateString()) return "Today";

  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";

  return date.toLocaleDateString("en-ZA", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function timeLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-ZA", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ChatScreen({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [viewerRole, setViewerRole] = useState<UserRole | null>(null);
  const [thread, setThread] = useState<ThreadPayload | null>(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const listRef = useRef<HTMLDivElement | null>(null);

  // Promise-chain form (not async/await) so the poll effect can kick it
  // off without a synchronous setState path — set-state-in-effect lint.
  const load = useCallback(() => {
    return fetchThread(orderId)
      .then((next) => {
        if (!next) return;

        setThread(next);
        setError("");

        // An OPEN thread clears its own unread cursor: any unread rows are
        // posted back as read so the list badge drops on its next feed.
        if (next.unreadCount > 0) {
          void fetch(`${API_BASE_URL}/api/orders/${orderId}/messages/read`, {
            method: "POST",
            headers: authHeaders(),
          }).catch(() => undefined);
        }
      })
      .catch(() => {
        setError("Could not reach the conversation — retrying…");
      });
  }, [orderId]);

  // Fetch on mount, then poll for the live exchange (4s).
  useEffect(() => {
    void load();
    const timer = setInterval(() => {
      void load();
    }, POLL_MS);

    return () => clearInterval(timer);
  }, [load]);

  // The viewer's role picks the back arrow's fallback when history is
  // empty; AuthGuard already validated the session above this component.
  useEffect(() => {
    void fetchCurrentUser()
      .then((user) => setViewerRole(user?.role ?? null))
      .catch(() => undefined);
  }, []);

  // Keep the newest message in view as replies arrive.
  useEffect(() => {
    const element = listRef.current;
    if (element) {
      element.scrollTop = element.scrollHeight;
    }
  }, [thread?.messages.length]);

  const send = async (event: FormEvent) => {
    event.preventDefault();

    const body = draft.trim();
    if (!body || sending) return;

    setSending(true);
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/orders/${orderId}/messages`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...authHeaders(),
          },
          body: JSON.stringify({ body }),
        },
      );

      if (!response.ok) {
        setError(
          response.status === 403
            ? "Admins have read-only access to this conversation."
            : "The message could not be sent.",
        );
        return;
      }

      setDraft("");
      await load();
    } catch {
      setError("The message could not be sent — check your connection.");
    } finally {
      setSending(false);
    }
  };

  // The people on the other side of this conversation (derived from the
  // thread — the API is order-scoped, not participant-scoped).
  const others = useMemo(() => {
    if (!thread) return [] as string[];

    const names: string[] = [];
    for (const message of thread.messages) {
      if (!message.isOwn && !names.includes(message.senderName)) {
        names.push(message.senderName);
      }
    }
    return names;
  }, [thread]);

  const goBack = () => {
    if (window.history.length > 1) {
      router.back();
      return;
    }

    router.push(viewerRole ? ROLE_HOME[viewerRole] : "/");
  };

  return (
    <div className="flex h-dvh flex-col bg-[#f4f6f2] text-[#2c3a2f]">
      {/* ── Chat header: back, counterpart, order number ── */}
      <header className="flex items-center gap-3 border-b border-[#e3e8e1] bg-white px-4 py-3 shadow-sm">
        <button
          type="button"
          onClick={goBack}
          aria-label="Back"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#e3e8e1] bg-white text-[#2c3a2f] transition hover:bg-[#f6f8f4]"
        >
          <ArrowLeftIcon className="h-4 w-4" strokeWidth={2.2} />
        </button>

        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#17633a] text-sm font-black text-white">
          {others.length > 0 ? (
            initials(others[0])
          ) : (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-5 w-5"
              aria-hidden="true"
            >
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-black">
            {others.length > 0
              ? others.join(", ")
              : (thread?.orderNumber ?? "Conversation")}
          </p>
          <p className="truncate text-[11px] text-[#7b867d]">
            {others.length > 0
              ? (thread?.orderNumber ?? "")
              : "Order conversation"}
          </p>
        </div>

        <span className="hidden shrink-0 text-[11px] text-[#8a948b] sm:block">
          Updates every few seconds
        </span>
      </header>

      {/* ── Message list: date separators + bubbles ── */}
      <main ref={listRef} className="flex-1 overflow-y-auto px-4 py-4">
        {thread === null ? (
          <p className="py-10 text-center text-sm text-[#69756c]">
            Loading the conversation…
          </p>
        ) : thread.messages.length === 0 ? (
          <p className="py-10 text-center text-sm text-[#69756c]">
            No messages yet — start the conversation.
          </p>
        ) : (
          thread.messages.map((message, index) => {
            const previous = index > 0 ? thread.messages[index - 1] : null;
            const showDay =
              previous === null ||
              dayKey(previous.createdAt) !== dayKey(message.createdAt);

            return (
              <Fragment key={message.id}>
                {showDay ? (
                  <div className="my-4 flex justify-center">
                    <span className="rounded-full border border-[#e3e8e1] bg-white px-3 py-1 text-[10px] font-black uppercase tracking-[0.14em] text-[#7b867d]">
                      {dayLabel(message.createdAt)}
                    </span>
                  </div>
                ) : null}

                <div
                  className={`flex gap-2 ${
                    message.isOwn ? "justify-end" : "justify-start"
                  }`}
                >
                  {!message.isOwn ? (
                    <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#e7efe8] text-[11px] font-black text-[#17633a]">
                      {initials(message.senderName)}
                    </div>
                  ) : null}

                  <div
                    className={`max-w-[80%] px-3.5 py-2.5 text-sm shadow-sm ${
                      message.isOwn
                        ? "rounded-2xl rounded-br-md bg-[#17633a] text-white"
                        : "rounded-2xl rounded-bl-md border border-[#e3e8e1] bg-white text-[#2c3a2f]"
                    }`}
                  >
                    {!message.isOwn ? (
                      <p className="mb-0.5 text-[11px] font-black text-[#17633a]">
                        {message.senderName}
                      </p>
                    ) : null}
                    <p className="whitespace-pre-wrap break-words">
                      {message.body}
                    </p>
                    <p
                      className={`mt-1 text-right text-[10px] ${
                        message.isOwn ? "text-white/70" : "text-[#8a948b]"
                      }`}
                    >
                      {timeLabel(message.createdAt)}
                    </p>
                  </div>
                </div>
              </Fragment>
            );
          })
        )}
      </main>

      {error ? (
        <p className="border-t border-red-100 bg-red-50 px-4 py-2 text-xs font-semibold text-red-600">
          {error}
        </p>
      ) : null}

      {/* ── Composer (or the admin read-only notice) ── */}
      {thread?.readOnly ? (
        <p className="border-t border-[#e3e8e1] bg-white px-4 py-4 text-center text-xs text-[#69756c]">
          Admin view — you can read this conversation, but not post to it.
        </p>
      ) : (
        <form
          onSubmit={send}
          className="border-t border-[#e3e8e1] bg-white px-4 py-3"
        >
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Write a message…"
              maxLength={2000}
              className="min-w-0 flex-1 rounded-full border border-[#dce2d9] bg-[#fafbf8] px-4 py-2.5 text-sm text-[#2c3a2f] placeholder:text-[#8a948b] focus:border-[#17633a] focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || draft.trim().length === 0}
              className="shrink-0 rounded-full bg-[#17633a] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#12512f] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {sending ? "Sending..." : "Send"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
