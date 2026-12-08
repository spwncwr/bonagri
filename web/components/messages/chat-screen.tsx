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
import Link from "next/link";
import {
  ArrowLeftIcon,
  ChatIcon,
  CheckIcon,
  DoubleCheckIcon,
  FlagIcon,
  SendIcon,
  StoreIcon,
} from "../mobile/icons";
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
  // F2d: WhatsApp-style state — delivered once every counterpart's client
  // pulled the thread at/after the message, read once their read cursor
  // passed it. Only ever true for the viewer's own messages.
  delivered: boolean;
  read: boolean;
};

type ThreadPayload = {
  orderNumber: string;
  readOnly: boolean;
  // F2e: the order's single supplier — powers the "View shop" chip in the
  // header bar. Null for shared (multi-supplier) threads and for admins.
  supplierId: string | null;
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

// F2d: WhatsApp-style state ticks on the sender's own bubbles — a lone
// check until every counterpart device has pulled the thread (delivered),
// the pair once delivered, the pair in WhatsApp's read blue once read.
// Decorative: the timestamp next to them stays the accessible text.
function MessageTicks({
  delivered,
  read,
}: {
  delivered: boolean;
  read: boolean;
}) {
  if (!delivered) {
    return <CheckIcon className="h-3.5 w-3.5" strokeWidth={2.4} />;
  }
  if (!read) {
    return (
      <DoubleCheckIcon
        className="h-3.5 w-3.5 text-white/90"
        strokeWidth={2.4}
      />
    );
  }
  return (
    <DoubleCheckIcon
      className="h-3.5 w-3.5 text-[#53bdeb]"
      strokeWidth={2.4}
    />
  );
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
      {/* ── Chat header: back, counterpart avatar, order number, live cue ── */}
      <header className="flex items-center gap-3 border-b border-[#e3e8e1] bg-white px-3 py-2.5 sm:px-4">
        <button
          type="button"
          onClick={goBack}
          aria-label="Back"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#2c3a2f] transition hover:bg-[#f4f6f2] active:scale-95"
        >
          <ArrowLeftIcon className="h-5 w-5" strokeWidth={2} />
        </button>

        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#17633a] to-[#2d9d5e] text-sm font-bold text-white ring-2 ring-[#e7efe8]">
          {others.length > 0 ? (
            initials(others[0])
          ) : (
            <ChatIcon className="h-5 w-5" strokeWidth={2} />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold leading-tight">
            {others.length > 0
              ? others.join(", ")
              : (thread?.orderNumber ?? "Conversation")}
          </p>
          <p className="truncate text-xs text-[#7b867d]">
            {others.length > 0
              ? (thread?.orderNumber ? `Order ${thread.orderNumber}` : "")
              : "Order conversation"}
          </p>
        </div>

        {/* live-refresh cue — the thread polls every few seconds */}
        <span className="hidden shrink-0 items-center gap-1.5 rounded-full border border-[#e3e8e1] bg-[#f4f6f2] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7b867d] sm:inline-flex">
          <span className="relative flex h-1.5 w-1.5">
            <span
              className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#2d9d5e] opacity-75"
              aria-hidden="true"
            />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#17633a]" />
          </span>
          Live
        </span>
      </header>

      {/* ── F2e affordances: the storefront link and the dispute entry ── */}
      {thread && !thread.readOnly ? (
        <div className="flex items-center gap-2 border-b border-[#e3e8e1] bg-white px-3 pb-2.5 sm:px-4">
          {thread.supplierId ? (
            <Link
              href={`/shops/${thread.supplierId}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#cfe3d4] bg-[#eef6f0] px-3 py-1 text-xs font-semibold text-[#17633a] transition hover:bg-[#e2f0e7] active:scale-95"
            >
              <StoreIcon className="h-4 w-4" strokeWidth={2} />
              View shop
            </Link>
          ) : null}
          <Link
            href={`/orders/${orderId}?report=1`}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#e3e8e1] bg-[#f4f6f2] px-3 py-1 text-xs font-semibold text-[#7b867d] transition hover:bg-[#e9ede7] active:scale-95"
          >
            <FlagIcon className="h-4 w-4" strokeWidth={2} />
            Report a problem
          </Link>
        </div>
      ) : null}

      {/* ── Message list: date separators + WhatsApp-style grouped bubbles ── */}
      <main
        ref={listRef}
        className="flex-1 overflow-y-auto bg-gradient-to-b from-[#f6f8f4] to-[#edf1ec] px-3 py-4 sm:px-4"
      >
        {thread === null ? (
          <p className="py-12 text-center text-sm text-[#7b867d]">
            Loading the conversation…
          </p>
        ) : thread.messages.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-14 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full border border-[#e3e8e1] bg-white text-[#17633a] shadow-sm">
              <ChatIcon className="h-7 w-7" />
            </span>
            <p className="text-sm font-semibold">No messages yet</p>
            <p className="max-w-xs text-xs text-[#7b867d]">
              Start the conversation — everything about this order stays in
              this thread.
            </p>
          </div>
        ) : (
          thread.messages.map((message, index) => {
            const previous = index > 0 ? thread.messages[index - 1] : null;
            const showDay =
              previous === null ||
              dayKey(previous.createdAt) !== dayKey(message.createdAt);
            // Grouping: only the first bubble of a run from the same sender
            // carries the avatar, the sender name and the pointed corner —
            // continuations align to the same column without repeating them.
            const startsGroup =
              previous === null ||
              showDay ||
              previous.senderId !== message.senderId ||
              previous.isOwn !== message.isOwn;
            const rowGap =
              index === 0 || showDay
                ? ""
                : startsGroup
                  ? "mt-2"
                  : "mt-0.5";

            return (
              <Fragment key={message.id}>
                {showDay ? (
                  <div className="my-4 flex justify-center">
                    <span className="rounded-full border border-black/5 bg-white/85 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7b867d] shadow-sm backdrop-blur">
                      {dayLabel(message.createdAt)}
                    </span>
                  </div>
                ) : null}

                <div
                  className={`flex items-start gap-2 ${rowGap} ${
                    message.isOwn ? "justify-end" : "justify-start"
                  }`}
                >
                  {!message.isOwn ? (
                    <div
                      aria-hidden="true"
                      className="mt-1 h-8 w-8 shrink-0"
                    >
                      {startsGroup ? (
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#e7efe8] text-[11px] font-bold text-[#17633a]">
                          {initials(message.senderName)}
                        </span>
                      ) : null}
                    </div>
                  ) : null}

                  <div
                    className={`max-w-[80%] px-3.5 py-2 text-sm ${
                      message.isOwn
                        ? `rounded-2xl bg-[#17633a] text-white shadow-[0_1px_3px_rgba(23,99,58,0.28)] ${
                            startsGroup ? "rounded-tr-sm" : ""
                          }`
                        : `rounded-2xl border border-[#e3e8e1] bg-white text-[#2c3a2f] shadow-[0_1px_2px_rgba(23,37,27,0.05)] ${
                            startsGroup ? "rounded-tl-sm" : ""
                          }`
                    }`}
                  >
                    {!message.isOwn && startsGroup ? (
                      <p className="mb-0.5 text-[11px] font-semibold text-[#17633a]">
                        {message.senderName}
                      </p>
                    ) : null}
                    <p className="whitespace-pre-wrap break-words leading-relaxed">
                      {message.body}
                    </p>
                    <p
                      className={`mt-0.5 flex items-center justify-end gap-1 text-[10px] tabular-nums ${
                        message.isOwn ? "text-white/70" : "text-[#8a948b]"
                      }`}
                    >
                      {message.isOwn ? (
                        <MessageTicks
                          delivered={message.delivered}
                          read={message.read}
                        />
                      ) : null}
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
        <p className="border-t border-red-100 bg-red-50 px-4 py-2 text-center text-xs font-medium text-red-600">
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
          className="border-t border-[#e3e8e1] bg-white px-3 py-3 sm:px-4"
        >
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Write a message…"
              maxLength={2000}
              aria-label="Message"
              className="min-w-0 flex-1 rounded-full border border-[#dce2d9] bg-[#f4f6f2] px-4 py-3 text-sm text-[#2c3a2f] placeholder:text-[#8a948b] transition focus:border-[#17633a]/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#17633a]/15"
            />
            <button
              type="submit"
              disabled={sending || draft.trim().length === 0}
              aria-label={sending ? "Sending" : "Send"}
              title={sending ? "Sending" : "Send"}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#17633a] text-white shadow-[0_2px_6px_rgba(23,99,58,0.3)] transition hover:bg-[#12512f] active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
            >
              <SendIcon className="h-5 w-5" strokeWidth={2} />
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
