"use client";

import { useEffect, useRef, useState } from "react";
import { authHeaders } from "../../lib/auth";
import LiveMap, { type MapPoint } from "../transport/live-map";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://" + "localhost" + ":3000";

type CheckpointRow = {
  id: string;
  type: string;
  lat: number | null;
  lng: number | null;
  recordedAt: string;
};

// While the run is active the map polls for new positions; terminal
// deliveries load their trail once and stay put.
const LIVE_STATUSES = ["ASSIGNED", "PICKED_UP", "IN_TRANSIT"];
const POLL_MS = 15_000;

type Feed = "loading" | "live" | "static" | "failed";

// Append-only ledger: merge by id (the `since` boundary can overlap a row
// recorded in the same millisecond) and keep recordedAt ascending.
function mergeRows(
  current: CheckpointRow[],
  batch: CheckpointRow[],
): CheckpointRow[] {
  const merged = new Map<string, CheckpointRow>();
  for (const row of [...current, ...batch]) merged.set(row.id, row);
  return [...merged.values()].sort(
    (a, b) => Date.parse(a.recordedAt) - Date.parse(b.recordedAt),
  );
}

function latestRecordedAt(
  rows: CheckpointRow[],
  fallback: string | null,
): string | null {
  let latest = fallback;
  for (const row of rows) {
    if (latest == null || Date.parse(row.recordedAt) > Date.parse(latest)) {
      latest = row.recordedAt;
    }
  }
  return latest;
}

// The buyer's window into the checkpoint ledger: the destination pin, the
// travelled trail and the transporter's last recorded position, refreshing
// every few seconds while the delivery is on the road. Reads only — the
// ledger stays write-locked to the two evidence-producing actors.
export default function DeliveryMap({
  deliveryId,
  status,
  dropoff,
}: {
  deliveryId: string;
  status: string;
  dropoff: MapPoint | null;
}) {
  const [rows, setRows] = useState<CheckpointRow[]>([]);
  const [feed, setFeed] = useState<Feed>("loading");
  const sinceRef = useRef<string | null>(null);
  const loadedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    const load = async () => {
      try {
        const suffix = sinceRef.current
          ? `?since=${encodeURIComponent(sinceRef.current)}`
          : "";
        const response = await fetch(
          `${API_BASE_URL}/api/deliveries/${deliveryId}/checkpoints${suffix}`,
          {
            cache: "no-store",
            headers: authHeaders(),
            signal: controller.signal,
          },
        );
        if (!response.ok) throw new Error(`checkpoints ${response.status}`);

        const batch = (await response.json()) as CheckpointRow[];
        if (cancelled) return;

        setRows((current) => mergeRows(current, batch));
        sinceRef.current = latestRecordedAt(batch, sinceRef.current);
        loadedRef.current = true;
        setFeed(LIVE_STATUSES.includes(status) ? "live" : "static");
      } catch {
        // Non-blocking: the map keeps whatever positions it already has.
        if (!cancelled && !loadedRef.current) setFeed("failed");
      }
    };

    void load();
    const timer = LIVE_STATUSES.includes(status)
      ? window.setInterval(() => {
          void load();
        }, POLL_MS)
      : undefined;

    return () => {
      cancelled = true;
      controller.abort();
      if (timer !== undefined) window.clearInterval(timer);
    };
  }, [deliveryId, status]);

  const positioned = rows.filter(
    (row): row is CheckpointRow & { lat: number; lng: number } =>
      row.lat != null && row.lng != null,
  );
  const trail: MapPoint[] = positioned.map((row) => ({
    lat: row.lat,
    lng: row.lng,
  }));
  const courier = trail.length > 0 ? trail[trail.length - 1] : null;

  return (
    <div className="mt-4">
      <div className="h-60 overflow-hidden rounded-xl border border-[#e3e8e1] sm:h-72">
        <LiveMap
          pickup={null}
          dropoff={dropoff}
          courier={courier}
          trail={trail}
          topInsetPx={16}
          bottomInsetRatio={0.05}
          courierTitle="Transporter's position"
        />
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-[#69756c]">
        <span className="flex items-center gap-1.5">
          {feed === "live" ? (
            <>
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-emerald-500"
              />
              Live — the transporter&apos;s position updates as they travel
            </>
          ) : feed === "static" ? (
            "Positions recorded for this delivery"
          ) : feed === "failed" ? (
            "The position feed is unavailable right now"
          ) : (
            "Loading recorded positions…"
          )}
        </span>
        <span>
          {rows.length} position{rows.length === 1 ? "" : "s"}
        </span>
      </div>
    </div>
  );
}
