import type { Dataset, Cell } from "./data";
// Deterministic fictional transactions. No customer identifiers or external records.
const channels = ["Direct", "Marketplace", "Retail", "Partner"];
const categories = ["Furniture", "Lighting", "Objects", "Textiles"];
const regions = ["North", "West", "South", "East"];
let seed = 8217;
function rand() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}
const rows: Cell[][] = [];
for (let day = 0; day < 180; day++) {
  const count = 4 + Math.floor(rand() * 7 + day / 50);
  for (let k = 0; k < count; k++) {
    const date = new Date(Date.UTC(2025, 0, 1 + day))
      .toISOString()
      .slice(0, 10);
    const cat = Math.floor(rand() * 4),
      units = 1 + Math.floor(rand() * 4),
      channel = rand();
    rows.push([
      date,
      channels[channel < 0.42 ? 0 : channel < 0.7 ? 1 : channel < 0.88 ? 2 : 3],
      categories[cat],
      regions[Math.floor(rand() * 4)],
      units,
      Math.round(([110, 64, 38, 48][cat] + rand() * 35) * units * 100) / 100,
    ]);
  }
}
export const sample: Dataset = {
  id: "sample-retail",
  name: "Retail sales",
  source: "Synthetic · InsightHub sample",
  created: "2025-06-30",
  original: {
    columns: [
      "Order date",
      "Channel",
      "Category",
      "Region",
      "Units",
      "Revenue",
    ],
    rows,
  },
  steps: [],
};
