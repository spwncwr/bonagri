"use client";

import { useParams } from "next/navigation";
import AuthGuard from "../../../../components/auth/auth-guard";
import { ChatScreen } from "../../../../components/messages/chat-screen";

// F2c: the dedicated chat screen — a full-screen conversation per order
// (header with the counterpart, date separators, bubbles, fixed composer)
// replacing the inline panel that used to be squeezed into each order
// card. Any role that can read the thread lands here: buyer, supplier,
// agro dealer, transporter; admin is read-only inside the screen itself.
export default function OrderChatPage() {
  const params = useParams<{ id: string }>();

  return (
    <AuthGuard>
      <ChatScreen orderId={params.id} />
    </AuthGuard>
  );
}
