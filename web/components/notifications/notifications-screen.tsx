"use client";

import { useRouter } from "next/navigation";
import { ArrowLeftIcon, BellIcon } from "../mobile/icons";
import NotificationsPanel from "./notifications-panel";

// F3: the header bell's destination — a full-screen notifications view
// built on the same panel the settings screen embeds (no dropdown).
export default function NotificationsScreen() {
  const router = useRouter();

  const goBack = () => {
    // History when the tab has internal entries; a cold deep link falls
    // back to the marketplace home.
    if (window.history.length > 1) {
      router.back();
      return;
    }
    router.push("/");
  };

  return (
    <div className="min-h-dvh bg-[#f4f6f2] text-[#2c3a2f]">
      <header className="sticky top-0 z-40 flex items-center gap-3 border-b border-[#e3e8e1] bg-white px-3 py-2.5 sm:px-4">
        <button
          type="button"
          onClick={goBack}
          aria-label="Back"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#2c3a2f] transition hover:bg-[#f4f6f2] active:scale-95"
        >
          <ArrowLeftIcon className="h-5 w-5" strokeWidth={2} />
        </button>

        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[15px] font-semibold leading-tight">
            Notifications
          </h1>
          <p className="truncate text-xs text-[#7b867d]">
            Order updates and account activity
          </p>
        </div>

        <span
          aria-hidden="true"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#e3e8e1] bg-[#f4f6f2] text-[#17633a]"
        >
          <BellIcon className="h-[18px] w-[18px]" />
        </span>
      </header>

      <main className="mx-auto max-w-2xl px-4 py-4">
        <NotificationsPanel title="" />
      </main>
    </div>
  );
}
