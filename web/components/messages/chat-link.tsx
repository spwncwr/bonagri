"use client";

import Link from "next/link";

// F2b: the shared "Messages" entry point into the dedicated chat screen
// (/orders/[id]/chat), carrying the bulk-feed unread count as its badge.
// Every order surface — buyer cards, buyer detail, supplier queue, the
// transporter sheet — renders this so the wording and badge never drift.
export function ChatLink({
  orderId,
  unread = 0,
  className = "",
}: {
  orderId: string;
  unread?: number;
  className?: string;
}) {
  return (
    <Link
      href={`/orders/${orderId}/chat`}
      className={`inline-flex items-center gap-2 rounded-xl border border-[#e3e8e1] bg-white px-4 py-2 text-sm font-semibold text-[#2c3a2f] transition hover:bg-[#f6f8f4] ${className}`}
    >
      Messages
      {unread > 0 ? (
        <span className="rounded-full bg-[#17633a] px-2 py-0.5 text-[10px] font-black text-white">
          {unread}
        </span>
      ) : null}
    </Link>
  );
}
