import type { ChannelRow } from "@/apis/shop";

export function channelMetrics(rows: ChannelRow[]) {
  const channels = rows.map((row) => {
    const visits = row.clicks + row.scans;
    const sales = row.sales + row.qr_sales;
    const cents = row.revenue_cents + row.qr_cents;
    return {
      ...row,
      visits,
      purchases: sales,
      cents,
      perHundred: row.kind === "channel" && visits > 0 ? Math.round((100 * cents) / visits) : null,
    };
  });
  return {
    channels,
    revenue: channels.reduce((sum, row) => sum + row.cents, 0),
    purchases: channels.reduce((sum, row) => sum + row.purchases, 0),
    clicks: channels.reduce((sum, row) => sum + row.clicks, 0),
    scans: channels.reduce((sum, row) => sum + row.scans, 0),
  };
}
