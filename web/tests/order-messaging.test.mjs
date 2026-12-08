import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const read = (relative) =>
  readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");

const chat = read("../components/messages/chat-screen.tsx");
const chatLink = read("../components/messages/chat-link.tsx");
const icons = read("../components/mobile/icons.tsx");
const chatPage = read("../app/orders/[id]/chat/page.tsx");
const unreads = read("../components/messages/use-message-unreads.ts");
const buyerDetail = read("../app/orders/[id]/page.tsx");
const buyerList = read("../components/marketplace/home-shell.tsx");
const supplierOrders = read("../app/supplier/orders/page.tsx");
const transport = read("../app/transport/page.tsx");

// F2 (plan §6): one polling-only, text-only conversation per order — buyer
// with the supplier and the assigned transporter, admin read-only, unread
// badge fed in bulk. F2c opens it from a dedicated chat screen instead of
// the old inline panel. WebSocket, media and read receipts are explicitly
// out.

test("the chat screen polls on a timer and speaks only the three F2 routes", () => {
  assert.match(chat, /const POLL_MS = 4000/);
  // no realtime transport code — polling is the whole delivery mechanism
  assert.doesNotMatch(chat, /new WebSocket|new EventSource|socket\.io/);
  // text-only: one bounded plain-text body, no attachments
  assert.match(chat, /type="text"/);
  assert.match(chat, /maxLength=\{2000\}/);
  assert.doesNotMatch(chat, /type="file"|FormData/);
  // the exact API surface
  assert.match(chat, /\/api\/orders\/\$\{orderId\}\/messages\b/);
  assert.match(chat, /\/api\/orders\/\$\{orderId\}\/messages\/read/);
  // an open thread clears its own unread cursor
  assert.match(chat, /next\.unreadCount > 0/);
  assert.match(chat, /method: "POST"/);
  // the poll interval is torn down on close/unmount
  assert.match(chat, /return \(\) => clearInterval\(timer\)/);
});

test("the chat screen is a full-screen room with a back arrow and dates", () => {
  // full-viewport shell: header, scrolling list, fixed composer
  assert.match(chat, /flex h-dvh flex-col/);
  // back goes to the list it came from, with a role-aware cold-start fallback
  assert.match(chat, /router\.back\(\)/);
  assert.match(chat, /ROLE_HOME/);
  // date separators + counterparty avatars are what make it a chat room
  assert.match(chat, /dayLabel\(/);
  assert.match(chat, /initials\(/);
});

test("the restyled room keeps an accessible, icon-driven composer", () => {
  // the send control is icon-only, so its label carries the accessible name
  assert.match(chat, /aria-label=\{sending \? "Sending" : "Send"\}/);
  // every glyph comes from the shared Hugeicons set, not inline SVG
  const iconImport = chat.match(/import \{([^}]*)\} from "\.\.\/mobile\/icons"/);
  assert.ok(iconImport, "the chat must import from the shared icon set");
  for (const glyph of [
    "ArrowLeftIcon",
    "ChatIcon",
    "CheckIcon",
    "DoubleCheckIcon",
    "SendIcon",
  ]) {
    assert.ok(iconImport[1].includes(glyph), `missing ${glyph}`);
  }
  assert.match(icons, /export const ChatIcon = wrap\(/);
  assert.match(icons, /export const SendIcon = wrap\(/);
  assert.doesNotMatch(chat, /<svg/);
  // WhatsApp-style grouping: sender name + pointed corner on a run's first
  // bubble, continuations aligning without repeating them
  assert.match(chat, /const startsGroup =/);
  assert.match(chat, /!message\.isOwn && startsGroup/);
});

test("receiver rows are bubbles only — no avatar circles in the stream", () => {
  // the header keeps its counterpart avatar, but the message stream itself
  // renders nothing beside the bubbles
  assert.doesNotMatch(chat, /initials\(message\.senderName\)/);
  assert.doesNotMatch(chat, /h-8 w-8 shrink-0/);
  // the sender name label inside the first bubble still identifies who spoke
  assert.match(chat, /!message\.isOwn && startsGroup/);
  assert.match(chat, /\{message\.senderName\}/);
});

test("own bubbles carry the WhatsApp-style delivery and read ticks", () => {
  // F2d: the thread payload carries per-message tick state (the API's
  // messages service computes it from the participants' cursors)
  assert.match(chat, /delivered: boolean/);
  assert.match(chat, /read: boolean/);
  // lone check → double → the pair in WhatsApp's read blue
  assert.match(chat, /function MessageTicks/);
  assert.match(chat, /text-\[#53bdeb\]/);
  // rendered only on the sender's own rows, beside the timestamp
  assert.match(chat, /message\.isOwn \?[\s\S]{0,60}<MessageTicks/);
  assert.match(icons, /export const DoubleCheckIcon = wrap\(/);
});

test("the chat header bar offers the shop link and the dispute entry (F2e)", () => {
  // the payload carries the order's single supplier (null when shared)
  assert.match(chat, /supplierId: string \| null/);
  // both affordances sit in a bar under the header, for participants only
  // (the admin observer never sees them)
  assert.match(chat, /thread && !thread\.readOnly \?/);
  assert.match(chat, /import Link from "next\/link"/);
  // → the storefront page, when there is exactly one supplier
  assert.match(chat, /href=\{`\/shops\/\$\{thread\.supplierId\}`\}/);
  assert.match(chat, /View shop/);
  // → the existing dispute flow, deep-linked so the form opens straight
  // away (the order page only flips its own state — no new dispute logic)
  assert.match(chat, /href=\{`\/orders\/\$\{orderId\}\?report=1`\}/);
  assert.match(chat, /Report a problem/);
  assert.match(buyerDetail, /get\("report"\) === "1"/);
  assert.match(buyerDetail, /setShowDisputeForm\(true\)/);
  // both glyphs come from the shared set, no inline SVG
  const iconImport = chat.match(/import \{([^}]*)\} from "\.\.\/mobile\/icons"/);
  assert.ok(iconImport[1].includes("StoreIcon"), "missing StoreIcon");
  assert.ok(iconImport[1].includes("FlagIcon"), "missing FlagIcon");
  assert.match(icons, /export const FlagIcon = wrap\(/);
});

test("send waits for a non-empty trimmed body and reports failures inline", () => {
  assert.match(chat, /const body = draft\.trim\(\)/);
  assert.match(chat, /if \(!body \|\| sending\) return/);
  assert.match(chat, /disabled=\{sending \|\| draft\.trim\(\)\.length === 0\}/);
  // 403 = admin tried to post to a read-only thread
  assert.match(chat, /response\.status === 403/);
  assert.match(chat, /Admins have read-only access/);
});

test("admin sees a read-only notice instead of the composer", () => {
  assert.match(chat, /thread\?\.readOnly \?/);
  assert.match(chat, /Admin view/);
  assert.match(chat, /you can read this conversation, but not post to it/);
});

test("the chat route is a guarded client page", () => {
  // /orders/[id]/chat — session-checked, then the room itself
  assert.match(chatPage, /import AuthGuard/);
  assert.match(chatPage, /useParams<\{ id: string \}>/);
  assert.match(chatPage, /<ChatScreen orderId=\{params\.id\} \/>/);
});

test("every order surface opens the dedicated chat screen via one link", () => {
  // the shared entry point: exact route + the unread badge
  assert.match(chatLink, /href=\{`\/orders\/\$\{orderId\}\/chat`\}/);
  assert.match(chatLink, />\s*Messages/);
  assert.match(chatLink, /unread > 0/);
  assert.match(chatLink, /bg-\[#17633a\] px-2 py-0\.5/);
  // no surface keeps the old inline panel around
  for (const surface of [buyerDetail, buyerList, supplierOrders, transport]) {
    assert.doesNotMatch(surface, /OrderThread/);
  }
});

test("the buyer order detail links to the chat from its Messages section", () => {
  assert.match(buyerDetail, /import \{ ChatLink \}/);
  // it sits in its own Messages section, not bolted onto another card
  assert.match(
    buyerDetail,
    /Messages[\s\S]{0,300}<ChatLink orderId=\{order\.id\} \/>/,
  );
});

test("the supplier order cards link to the chat with the bulk unread badge", () => {
  assert.match(supplierOrders, /import \{ ChatLink \}/);
  assert.match(supplierOrders, /import \{ useMessageUnreads \}/);
  assert.match(supplierOrders, /const unreadMessages = useMessageUnreads\(\)/);
  assert.match(
    supplierOrders,
    /<ChatLink\s*\n?\s*orderId=\{order\.id\}\s*\n?\s*unread=\{unreadMessages\[order\.id\] \?\? 0\}/,
  );
});

test("the transporter detail sheet links to the chat with the same badge feed", () => {
  assert.match(transport, /import \{ ChatLink \}/);
  assert.match(transport, /import \{ useMessageUnreads \}/);
  assert.match(transport, /const unreadMessages = useMessageUnreads\(\)/);
  // DetailSheet takes the count for the open delivery
  assert.match(transport, /unread\?: number/);
  assert.match(
    transport,
    /unread=\{unreadMessages\[selectedDelivery\.orderId\] \?\? 0\}/,
  );
  assert.match(
    transport,
    /<ChatLink\s*\n?\s*orderId=\{delivery\.orderId\}\s*\n?\s*unread=\{unread\}/,
  );
  // the dark sheet scrolls so the chat link stays reachable
  assert.match(transport, /max-h-\[92vh\][^"]*overflow-y-auto/);
});

test("the buyer My Orders cards link to the chat with the bulk unread badge", () => {
  assert.match(buyerList, /import \{ ChatLink \}/);
  assert.match(buyerList, /import \{ useMessageUnreads \}/);
  // guests never poll: the feed is gated on a signed-in session
  assert.match(
    buyerList,
    /const unreadMessages = useMessageUnreads\(Boolean\(currentUser\)\)/,
  );
  assert.match(
    buyerList,
    /<ChatLink\s*\n?\s*orderId=\{order\.id\}\s*\n?\s*unread=\{unreadMessages\[order\.id\] \?\? 0\}/,
  );
  // it sits inside each order card, after the actions row
  assert.match(
    buyerList,
    /F2c: the chat link — the buyer with the[\s\S]{0,600}<ChatLink/,
  );
});

test("the bulk badge feed is one request for every visible card", () => {
  assert.match(unreads, /\/api\/messages\/unread/);
  assert.match(unreads, /const REFRESH_MS = 30000/);
  assert.match(unreads, /return \(\) => \{[\s\S]*clearInterval\(timer\)/);
  // silent degradation — badges just refresh next tick
  assert.match(unreads, /Silent: badges simply refresh on the next tick/);
});

test("the badge feed can be disabled so guests never poll it", () => {
  // signed-out shells (the buyer marketplace mounts for guests) skip the
  // feed entirely instead of firing a 401 every 30s
  assert.match(unreads, /export function useMessageUnreads\(enabled = true\)/);
  assert.match(unreads, /if \(!enabled\) return;/);
  assert.match(unreads, /\}, \[enabled\]\);/);
  // every existing caller still runs with the default (enabled) behaviour
  assert.match(supplierOrders, /useMessageUnreads\(\)/);
  assert.match(transport, /useMessageUnreads\(\)/);
});
