import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const read = (relative) =>
  readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");

const page = read("../app/notifications/page.tsx");
const screen = read("../components/notifications/notifications-screen.tsx");
const header = read("../components/mobile/app-header.tsx");
const shell = read("../components/marketplace/home-shell.tsx");

// The bell opens a dedicated /notifications screen — the old inline
// dropdown (panel + backdrop + open state) is gone from both headers.

test("the bell opens a dedicated notifications screen, not a dropdown", () => {
  // the route exists and is session-guarded for any signed-in role
  assert.match(page, /<AuthGuard>/);
  assert.match(page, /NotificationsScreen/);
  // the screen: back affordance + the shared panel, full page
  assert.match(screen, /aria-label="Back"/);
  assert.match(screen, /router\.back\(\)/);
  assert.match(screen, /NotificationsPanel/);
  // no dropdown machinery survives in the shared header
  assert.doesNotMatch(
    header,
    /notificationsOpen|notificationsPanel|onToggleNotifications/,
  );
  assert.match(header, /onClick=\{onNotifications\}/);
  // both shell bells navigate instead of toggling state
  assert.match(shell, /onNotifications=\{\(\) => \{/);
  assert.match(shell, /router\.push\("\/notifications"\)/);
  assert.doesNotMatch(shell, /setNotificationsOpen|notificationsOpen/);
  // the settings screen keeps its inline panel — only the header changed
  assert.match(shell, /notificationsPanel=\{<NotificationsPanel/);
});

test("the orders screen renders no site footer", () => {
  // SiteFooter bails out for the orders view: only the screen's own
  // components remain (guests keep the marketing footer on the home view)
  assert.match(shell, /if \(view === "orders"\) return null;/);
  assert.match(shell, /\{appMode \? \(\s*<SiteFooter/);
  assert.match(shell, /\{!appMode \? \(\s*<SiteFooter/);
});
