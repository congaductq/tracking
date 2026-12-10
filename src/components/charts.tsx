"use client";

import { useState, type ReactNode } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";
import { Table2, BarChart3 } from "lucide-react";
import { useI18n } from "@/lib/i18n";

/* Shared chart tokens: recessive axes and grid; text stays in text inks. */
const AXIS = { stroke: "#8b9894", fontSize: 11, tickLine: false, axisLine: false } as const;
const GRID = { stroke: "#e6ebe9", vertical: false } as const;

export interface Series {
  key: string;
  label: string;
  color: string;
  dashed?: boolean;
}

function TooltipBox({ active, payload, label }: Partial<TooltipContentProps<number, string>>) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-line bg-white px-3 py-2 text-xs shadow-lg">
      {label !== undefined && <p className="mb-1 font-medium text-ink">{label}</p>}
      {payload.map((p) => (
        <p key={String(p.dataKey ?? p.name)} className="flex items-center gap-2 text-ink-soft">
          <span className="h-2 w-2 rounded-full" style={{ background: (p.payload?.fill as string) ?? p.color }} />
          {p.name}
          <span className="ml-auto pl-3 font-semibold text-ink tabular-nums">{p.value}</span>
        </p>
      ))}
    </div>
  );
}

export function Legend({ items }: { items: { label: string; color: string; dashed?: boolean; value?: ReactNode }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-soft">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          {i.dashed ? (
            <span className="w-3.5 border-t-2 border-dashed" style={{ borderColor: i.color }} />
          ) : (
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: i.color }} />
          )}
          {i.label}
          {i.value !== undefined && <span className="font-semibold text-ink tabular-nums">{i.value}</span>}
        </li>
      ))}
    </ul>
  );
}

/** A panel that can flip any chart to its underlying table (the accessible view). */
export function ChartCard({
  title,
  subtitle,
  legend,
  table,
  children,
  className,
}: {
  title: string;
  subtitle?: string;
  legend?: ReactNode;
  table: { head: string[]; rows: (string | number)[][] };
  children: ReactNode;
  className?: string;
}) {
  const { t } = useI18n();
  const [asTable, setAsTable] = useState(false);
  return (
    <section className={`break-inside-avoid rounded-xl border border-line bg-white p-4 ${className ?? ""}`}>
      <div className="mb-3 flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-ink">{title}</h3>
          {subtitle && <p className="mt-0.5 text-xs text-ink-faint">{subtitle}</p>}
        </div>
        <button
          onClick={() => setAsTable((v) => !v)}
          className="rounded p-1 text-ink-faint hover:bg-canvas hover:text-ink print:hidden"
          title={asTable ? t("reports.chart") : t("reports.table")}
          aria-label={asTable ? t("reports.chart") : t("reports.table")}
          aria-pressed={asTable}
        >
          {asTable ? <BarChart3 size={16} /> : <Table2 size={16} />}
        </button>
      </div>
      {asTable ? (
        <div className="max-h-72 overflow-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-white text-ink-soft">
              <tr>
                {table.head.map((h, i) => (
                  <th key={h} className={`border-b border-line py-1.5 font-medium ${i ? "text-right" : ""}`}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((r, ri) => (
                <tr key={ri} className="border-b border-line/60">
                  {r.map((c, ci) => (
                    <td key={ci} className={`py-1.5 ${ci ? "text-right tabular-nums" : ""}`}>
                      {c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          {legend && <div className="mb-2">{legend}</div>}
          {children}
        </>
      )}
    </section>
  );
}

export function Donut({ data, height = 220, center }: { data: { name: string; value: number; color: string }[]; height?: number; center?: ReactNode }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  if (!total) return <Empty height={height} />;
  return (
    <div className="relative" style={{ height }}>
      <ResponsiveContainer>
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="92%" stroke="#fff" strokeWidth={2} isAnimationActive={false}>
            {data.map((d) => (
              <Cell key={d.name} fill={d.color} />
            ))}
          </Pie>
          <Tooltip content={<TooltipBox />} />
        </PieChart>
      </ResponsiveContainer>
      {center && <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">{center}</div>}
    </div>
  );
}

export function Bars({
  data,
  xKey,
  series,
  height = 240,
  stacked,
  layout = "horizontal",
  colorByRow,
}: {
  data: Record<string, string | number>[];
  xKey: string;
  series: Series[];
  height?: number;
  stacked?: boolean;
  layout?: "horizontal" | "vertical";
  /** For a single-series bar where each row carries its own `color`. */
  colorByRow?: boolean;
}) {
  if (!data.length) return <Empty height={height} />;
  const vertical = layout === "vertical";
  return (
    <div style={{ height }}>
      <ResponsiveContainer>
        <BarChart data={data} layout={vertical ? "vertical" : "horizontal"} margin={{ top: 4, right: 8, left: vertical ? 0 : -18, bottom: 0 }} barCategoryGap={vertical ? 6 : "22%"}>
          <CartesianGrid {...GRID} vertical={vertical} horizontal={!vertical} />
          {vertical ? (
            <>
              <XAxis type="number" allowDecimals={false} {...AXIS} />
              <YAxis type="category" dataKey={xKey} width={110} {...AXIS} tick={{ fill: "#55625e", fontSize: 12 }} />
            </>
          ) : (
            <>
              <XAxis dataKey={xKey} {...AXIS} tick={{ fill: "#55625e", fontSize: 11 }} />
              <YAxis allowDecimals={false} {...AXIS} />
            </>
          )}
          <Tooltip content={<TooltipBox />} cursor={{ fill: "#f2f5f3" }} />
          {series.map((s, idx) => {
            const last = idx === series.length - 1;
            const r = 4;
            const radius: [number, number, number, number] = stacked && !last ? [0, 0, 0, 0] : vertical ? [0, r, r, 0] : [r, r, 0, 0];
            return (
              <Bar
                key={s.key}
                dataKey={s.key}
                name={s.label}
                fill={s.color}
                stackId={stacked ? "a" : undefined}
                radius={radius}
                stroke="#fff"
                strokeWidth={stacked ? 2 : 0}
                maxBarSize={vertical ? 22 : 42}
                isAnimationActive={false}
              >
                {colorByRow && data.map((d, i) => <Cell key={i} fill={String(d.color)} />)}
              </Bar>
            );
          })}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Lines({ data, xKey, series, height = 240, area }: { data: Record<string, string | number | null>[]; xKey: string; series: Series[]; height?: number; area?: boolean }) {
  if (!data.length) return <Empty height={height} />;
  const common = { margin: { top: 6, right: 10, left: -18, bottom: 0 }, data };
  const axes = (
    <>
      <CartesianGrid {...GRID} />
      <XAxis dataKey={xKey} {...AXIS} minTickGap={18} tick={{ fill: "#55625e", fontSize: 11 }} />
      <YAxis allowDecimals={false} {...AXIS} />
      <Tooltip content={<TooltipBox />} cursor={{ stroke: "#8b9894", strokeDasharray: "3 3" }} />
    </>
  );
  return (
    <div style={{ height }}>
      <ResponsiveContainer>
        {area ? (
          <AreaChart {...common}>
            {axes}
            {series.map((s) => (
              <Area key={s.key} type="linear" dataKey={s.key} name={s.label} stroke={s.color} strokeWidth={2} fill={s.color} fillOpacity={0.12} dot={false} activeDot={{ r: 4, stroke: "#fff", strokeWidth: 2 }} isAnimationActive={false} />
            ))}
          </AreaChart>
        ) : (
          <LineChart {...common}>
            {axes}
            {series.map((s) => (
              <Line
                key={s.key}
                type="linear"
                dataKey={s.key}
                name={s.label}
                stroke={s.color}
                strokeWidth={2}
                strokeDasharray={s.dashed ? "5 4" : undefined}
                dot={false}
                activeDot={{ r: 4, stroke: "#fff", strokeWidth: 2 }}
                connectNulls={false}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}

function Empty({ height }: { height: number }) {
  const { t } = useI18n();
  return (
    <div className="flex items-center justify-center rounded-lg bg-canvas/60 text-sm text-ink-faint" style={{ height }}>
      {t("common.noData")}
    </div>
  );
}
