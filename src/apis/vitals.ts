// Page speed from real visits to creator pages (CREATOR_PAGES.md §12), for
// thin.ly staff. Shape matches thin.ly app/services/web_vitals.rb.
import { API_URL } from "./config";

export type VitalVerdict = "pass" | "fail" | "too_few" | null;

export type VitalResult = {
  device: "phone" | "desktop";
  page: "all" | "profile" | "post";
  samples: number;
  p75: number | null;
  verdict: VitalVerdict;
};

export type VitalMetric = {
  name: "LCP" | "INP" | "CLS" | "FCP" | "TTFB";
  label: string;
  unit: "ms" | "score";
  target: number | null;
  results: VitalResult[];
};

export type VitalsReport = {
  days: number;
  from: string;
  to: string;
  min_samples: number;
  metrics: VitalMetric[];
};

export async function fetchVitalsReport(token: string, days: number): Promise<VitalsReport> {
  const response = await fetch(`${API_URL}/api/v1/admin/web_vitals?days=${days}`, {
    headers: { Accept: "application/json", Authorization: token },
  });
  if (!response.ok) throw new Error("Page speed couldn't be loaded.");
  return response.json();
}
