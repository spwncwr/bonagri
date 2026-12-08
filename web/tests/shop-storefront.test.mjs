import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const read = (relative) =>
  readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");

const shop = read("../app/shops/[id]/page.tsx");

// The public storefront screen: server-rendered from the public payload
// only, with the modern profile hero (gradient banner + overlapping card,
// stat strip) and rich listing cards.

test("the storefront stays a public server page with a modern profile hero", () => {
  // server component fetching only the public endpoint — no session data
  assert.match(shop, /export default async function ShopPage/);
  assert.match(shop, /\/api\/suppliers\/\$\{encodeURIComponent\(id\)\}\/storefront/);
  assert.doesNotMatch(shop, /"use client"|authHeaders/);
  // gradient banner the profile card overlaps
  assert.match(shop, /bg-gradient-to-br from-\[#17633a\]/);
  assert.match(shop, /-mt-14/);
  assert.match(shop, /shadow-\[0_20px_50px_-24px/);
  // identity block: logo, verified pill, location, description
  assert.match(shop, /Business verified/);
  assert.match(shop, /MapPinIcon/);
  assert.match(shop, /shop\.description/);
  // stat strip: listings, review-weighted rating, tenure
  assert.match(shop, /const avgRating =/);
  assert.match(shop, /const memberSince =/);
});

test("listing cards carry stock state, ratings and a hover affordance", () => {
  // low-stock and out-of-stock states on the image
  assert.match(shop, /Only \{available\} left/);
  assert.match(shop, /Out of stock/);
  // per-card rating row + hover cues
  assert.match(shop, /StarIcon/);
  assert.match(shop, /group-hover:scale-105/);
  assert.match(shop, /group-hover:opacity-100/);
  // empty storefront keeps a store-glyph state and the way back
  assert.match(shop, /StoreIcon/);
  assert.match(shop, /This shop has no active products right now/);
  // shared icon set only — no inline SVG on the page
  assert.doesNotMatch(shop, /<svg/);
});
