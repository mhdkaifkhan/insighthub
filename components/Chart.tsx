"use client";
import { useEffect, useMemo, useRef } from "react";
import * as ec from "echarts/core";
import {
  BarChart,
  LineChart,
  PieChart,
  ScatterChart,
  HeatmapChart,
  BoxplotChart,
} from "echarts/charts";
import {
  GridComponent,
  TooltipComponent,
  VisualMapComponent,
  AriaComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import {
  type Table,
  number,
  profile,
  fmt,
  quantile,
  isoDate,
} from "@/lib/data";
import { Download } from "lucide-react";
ec.use([
  BarChart,
  LineChart,
  PieChart,
  ScatterChart,
  HeatmapChart,
  BoxplotChart,
  GridComponent,
  TooltipComponent,
  VisualMapComponent,
  AriaComponent,
  CanvasRenderer,
]);
export const kinds = [
  "Bar",
  "Line",
  "Area",
  "Pie",
  "Donut",
  "Scatter",
  "Histogram",
  "Heatmap",
  "Box plot",
  "KPI",
] as const;
export type Kind = (typeof kinds)[number];
export type Spec = { kind: Kind; x: number; y: number; wide?: boolean };
const colors = [
  "#cd603a",
  "#66836d",
  "#cf9e60",
  "#849da5",
  "#a78f9f",
  "#a7936b",
];
export function chartData(t: Table, s: Spec) {
  const { kind, x, y } = s,
    px = profile(t, x),
    py = profile(t, y);
  const numeric = py.stats !== null;
  const groups = new Map<string, number>();
  for (const r of t.rows) {
    if (r[x] == null || String(r[x]).trim() === "") continue;
    const key =
      px.type === "Date" && ["Area", "Line"].includes(kind)
        ? isoDate(r[x])!.slice(0, 7)
        : String(r[x]);
    const v = numeric ? number(r[y]) : 1;
    if (v !== null) groups.set(key, (groups.get(key) ?? 0) + v);
  }
  const sorted = [...groups]
    .sort((a, b) =>
      px.type === "Date" ? a[0].localeCompare(b[0]) : b[1] - a[1],
    )
    .slice(0, 24);
  const vals = t.rows
    .map((r) => number(r[y]))
    .filter((v): v is number => v !== null)
    .sort((a, b) => a - b);
  const agg = numeric ? "Sum of " + t.columns[y] : "Record count";
  let labels = sorted.map((p) => p[0]),
    values = sorted.map((p) => p[1]);
  let series: object,
    additional: object = {};
  let title = agg + " by " + t.columns[x];
  let axis: object = {
    xAxis: { type: "category", data: labels },
    yAxis: { type: "value" },
  };
  if (kind === "KPI")
    return {
      title: agg,
      value: numeric ? py.stats!.sum : t.rows.length,
      options: {},
    };
  if (["Line", "Area", "Bar"].includes(kind)) {
    if (groups.size > 24)
      title += px.type === "Date" ? " · first 24 periods" : " · top 24 groups";
    series = {
      type: kind === "Bar" ? "bar" : "line",
      data: values,
      barMaxWidth: 44,
      symbolSize: 6,
      lineStyle: { width: 3 },
      areaStyle: kind === "Area" ? { opacity: 0.16 } : undefined,
      itemStyle: { borderRadius: kind === "Bar" ? [3, 3, 0, 0] : 0 },
    };
  } else if (kind === "Pie" || kind === "Donut") {
    const all = [...groups];
    if (all.some((p) => p[1] < 0))
      throw Error("Part-to-whole charts require nonnegative totals.");
    if (!all.some((p) => p[1] > 0))
      throw Error("Part-to-whole charts need a positive total.");
    const top = sorted.slice(0, 6);
    if (all.length > 6)
      top.push([
        "Other groups",
        all.reduce((a, p) => a + p[1], 0) - top.reduce((a, p) => a + p[1], 0),
      ]);
    series = {
      type: "pie",
      radius: kind === "Donut" ? ["42%", "69%"] : "68%",
      data: top.map(([name, value]) => ({ name, value })),
      label: { formatter: "{b}", overflow: "truncate", width: 65 },
    };
    axis = {};
  } else if (kind === "Scatter") {
    if (px.type !== "Number" || !numeric)
      throw Error("Choose two numeric fields.");
    series = {
      type: "scatter",
      symbolSize: 5,
      data: t.rows
        .filter((r) => number(r[x]) !== null && number(r[y]) !== null)
        .map((r) => [number(r[x]), number(r[y])]),
    };
    axis = {
      xAxis: {
        type: "value",
        name: t.columns[x],
        nameLocation: "middle",
        nameGap: 26,
      },
      yAxis: { type: "value" },
    };
    title = t.columns[y] + " vs " + t.columns[x];
  } else if (kind === "Heatmap") {
    const xl = px.frequencies.slice(0, 8).map((p) => String(p[0])),
      yl = py.frequencies.slice(0, 8).map((p) => String(p[0]));
    const counts = new Map<string, number>();
    for (const r of t.rows) {
      const a = xl.indexOf(String(r[x])),
        b = yl.indexOf(String(r[y]));
      if (a >= 0 && b >= 0)
        counts.set(a + "," + b, (counts.get(a + "," + b) ?? 0) + 1);
    }
    const cells = [...counts].map(([k, v]) => [...k.split(",").map(Number), v]);
    axis = {
      xAxis: { type: "category", data: xl },
      yAxis: { type: "category", data: yl },
    };
    series = { type: "heatmap", data: cells };
    additional = {
      visualMap: {
        show: false,
        min: 0,
        max: Math.max(1, ...counts.values()),
        inRange: { color: ["#f4e8d3", "#b64a27"] },
      },
    };
    title = "Record count by " + t.columns[x] + " × " + t.columns[y];
  } else {
    if (!numeric || !vals.length) throw Error("Choose a numeric measure.");
    title = t.columns[y] + " distribution";
    if (kind === "Box plot") {
      axis = {
        xAxis: { type: "category", data: [t.columns[y]] },
        yAxis: { type: "value" },
      };
      series = {
        type: "boxplot",
        data: [
          [
            vals[0],
            quantile(vals, 0.25),
            quantile(vals, 0.5),
            quantile(vals, 0.75),
            vals.at(-1),
          ],
        ],
      };
      title += " · min to max";
    } else {
      const n =
          vals[0] === vals.at(-1)
            ? 1
            : Math.min(12, Math.ceil(Math.sqrt(vals.length))),
        step = (vals.at(-1)! - vals[0]) / n || 1;
      labels = Array.from({ length: n }, (_, i) => fmt(vals[0] + i * step));
      values = Array(n).fill(0);
      for (const v of vals)
        values[Math.min(n - 1, Math.floor((v - vals[0]) / step))]++;
      series = { type: "bar", barGap: 0, barCategoryGap: "2%", data: values };
      axis = {
        xAxis: { type: "category", data: labels },
        yAxis: { type: "value" },
      };
    }
  }
  return {
    title,
    value: null,
    options: { ...axis, ...additional, series: [series] },
  };
}
export default function Chart({ table, spec }: { table: Table; spec: Spec }) {
  const ref = useRef<HTMLDivElement>(null),
    instance = useRef<ec.EChartsType | null>(null);
  const { title, value, error, options } = useMemo(() => {
    try {
      return { ...chartData(table, spec), error: "" };
    } catch (e) {
      return {
        title: "",
        value: null,
        error: (e as Error).message,
        options: {},
      };
    }
  }, [table, spec]);
  useEffect(() => {
    if (!ref.current || error || spec.kind === "KPI" || !table.rows.length)
      return;
    const chart = ec.init(ref.current);
    instance.current = chart;
    function draw() {
      const css = getComputedStyle(document.documentElement),
        color = css.getPropertyValue("--muted").trim(),
        border = css.getPropertyValue("--border").trim();
      const opts = options as Record<string, Record<string, unknown>>;
      const axis = (a: Record<string, unknown>) => ({
        ...a,
        axisLabel: {
          color,
          fontSize: 10,
          hideOverlap: true,
          width: 75,
          overflow: "truncate",
        },
        axisLine: { lineStyle: { color: border } },
        splitLine: { lineStyle: { color: border, type: "dashed" } },
      });
      chart.setOption(
        {
          ...opts,
          ...(opts.xAxis
            ? { xAxis: axis(opts.xAxis), yAxis: axis(opts.yAxis) }
            : {}),
          animation: false,
          color: colors,
          textStyle: { color },
          aria: { enabled: true },
          tooltip: {
            trigger: "item",
            renderMode: "richText",
            confine: true,
            backgroundColor: css.getPropertyValue("--card").trim(),
            borderColor: border,
            textStyle: { color: css.getPropertyValue("--ink").trim() },
          },
          legend: {
            ...(opts.legend ?? {}),
            show: !!opts.legend,
            textStyle: { color },
          },
          grid: { left: 6, right: 12, top: 18, bottom: 18, containLabel: true },
        },
        true,
      );
    }
    draw();
    const resize = new ResizeObserver(() => chart.resize());
    resize.observe(ref.current);
    const observer = new MutationObserver(draw);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => {
      resize.disconnect();
      observer.disconnect();
      chart.dispose();
      instance.current = null;
    };
  }, [table, spec, error, options]);
  return (
    <>
      <div className="panelhead">
        <h3>{title || spec.kind}</h3>
        {!error && spec.kind !== "KPI" && table.rows.length > 0 && (
          <button
            className="iconbtn"
            aria-label={"Export chart PNG: " + title}
            onClick={() => {
              const a = document.createElement("a");
              a.download = "InsightHub-chart.png";
              a.href =
                instance.current?.getDataURL({
                  pixelRatio: 2,
                  backgroundColor: getComputedStyle(document.body)
                    .backgroundColor,
                }) ?? "";
              a.click();
            }}
          >
            <Download size={14} />
          </button>
        )}
      </div>
      {error || !table.rows.length ? (
        <p className="empty">{error || "No matching records."}</p>
      ) : spec.kind === "KPI" ? (
        <strong style={{ font: "40px Georgia" }}>{fmt(value)}</strong>
      ) : (
        <div className="chart" role="img" aria-label={title} ref={ref} />
      )}
    </>
  );
}
