import assert from "node:assert/strict";
import { test } from "node:test";
import { channelMetrics } from "./channelMetrics.ts";

const row = { kind: "channel", name: "Studio", clicks: 20, scans: 30, sales: 2, qr_sales: 1, revenue_cents: 1500, qr_cents: 500 } as const;

test("combines QR sales and clicks once and includes unattributed orders only in totals", () => {
  const result = channelMetrics([
    row,
    { ...row, name: "Unattributed", kind: "unattributed", clicks: 0, scans: 0, qr_sales: 0, qr_cents: 0 },
  ]);
  assert.equal(result.revenue, 3500);
  assert.equal(result.purchases, 5);
  assert.equal(result.scans, 30);
  assert.equal(result.clicks, 20);
  assert.equal(result.channels[0].perHundred, 4000);
  assert.equal(result.channels[1].perHundred, null);
});

test("a purchase without a measured visit in the window has no revenue rate", () => {
  assert.equal(channelMetrics([{ ...row, clicks: 0, scans: 0 }]).channels[0].perHundred, null);
  assert.equal(channelMetrics([]).revenue, 0);
});
