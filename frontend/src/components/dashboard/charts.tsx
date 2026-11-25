"use client";

import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import type { ChartDatum } from "@icmp/shared";
import { Card } from "@/components/ui/card";

// Lead with --primary (the button indigo) so the dominant series matches the
// portal's accent; the rest provide distinct categories.
const CHART_COLORS = [
  "var(--primary)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-5)",
  "var(--chart-1)",
  "#0ea5e9",
  "#10b981",
  "#f59e0b",
  "#ec4899",
  "#8b5cf6",
];

function ChartCard({
  title,
  children,
  bodyClassName,
}: {
  title: string;
  children: React.ReactNode;
  bodyClassName?: string;
}) {
  return (
    <Card className="flex flex-col p-5">
      <h2 className="mb-4 text-sm font-semibold text-foreground">{title}</h2>
      <div className={bodyClassName ?? "h-64"}>{children}</div>
    </Card>
  );
}

const tooltipStyle = {
  borderRadius: 8,
  border: "1px solid var(--border)",
  fontSize: 12,
  boxShadow: "0 4px 12px rgb(0 0 0 / 0.08)",
} as const;

/** Truncate text to one line. */
function truncate(label: string, max: number) {
  return label.length > max ? `${label.slice(0, max - 1)}…` : label;
}

/** Custom y-axis tick: title on top, department as smaller subtext below. */
function AdAxisTick(props: {
  x?: number;
  y?: number;
  payload?: { value?: string };
}) {
  const { x = 0, y = 0, payload } = props;
  const [title, dept] = (payload?.value ?? "").split(" · ");
  return (
    <g transform={`translate(${x},${y})`}>
      <text x={-8} y={dept ? -2 : 4} textAnchor="end" fontSize={11} fontWeight={500} fill="var(--foreground)">
        {truncate(title ?? "", 20)}
      </text>
      {dept ? (
        <text x={-8} y={11} textAnchor="end" fontSize={9} fill="var(--muted-foreground)">
          {truncate(dept, 22)}
        </text>
      ) : null}
    </g>
  );
}

export function ApplicationsPerAdChart({ data }: { data: ChartDatum[] }) {
  return (
    <ChartCard title="Applications per Advertisement (Top 8)" bodyClassName="h-72">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ left: 8, right: 32, top: 4, bottom: 4 }}>
          <CartesianGrid horizontal={false} stroke="var(--border)" />
          <XAxis
            type="number"
            tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
            tickLine={false}
            axisLine={{ stroke: "var(--border)" }}
            allowDecimals={false}
          />
          <YAxis
            type="category"
            dataKey="label"
            width={160}
            interval={0}
            tick={<AdAxisTick />}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            cursor={{ fill: "var(--muted)" }}
            contentStyle={tooltipStyle}
            formatter={(value) => [value as number, "Applications"]}
            labelFormatter={(label) => String(label).replace(" · ", " — ")}
          />
          <Bar dataKey="value" fill="var(--primary)" radius={[0, 4, 4, 0]} maxBarSize={20}>
            <LabelList
              dataKey="value"
              position="right"
              offset={8}
              style={{ fontSize: 11, fontWeight: 600, fill: "var(--muted-foreground)" }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function DepartmentChart({ data }: { data: ChartDatum[] }) {
  const total = data.reduce((sum, d) => sum + d.value, 0);
  return (
    <ChartCard title="Department Distribution" bodyClassName="flex flex-col gap-4 sm:flex-row sm:items-center">
      <div className="h-52 w-full sm:w-1/2">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="label"
              cx="50%"
              cy="50%"
              innerRadius={52}
              outerRadius={84}
              paddingAngle={2}
              stroke="var(--card)"
              strokeWidth={2}
            >
              {data.map((_, i) => (
                <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={tooltipStyle}
              formatter={(value, name) => {
                const v = Number(value);
                return [`${v} (${total ? Math.round((v / total) * 100) : 0}%)`, name as string];
              }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>

      {/* Full legend with values. Long lists scroll inside the card instead of stretching it. */}
      <ul className="flex max-h-52 flex-1 flex-col gap-1.5 overflow-y-auto pr-2 sm:w-1/2">
        {data.map((d, i) => (
          <li key={d.label} className="flex items-center gap-2 text-xs">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-sm"
              style={{ background: CHART_COLORS[i % CHART_COLORS.length] }}
            />
            <span className="min-w-0 flex-1 truncate text-muted-foreground" title={d.label}>
              {d.label}
            </span>
            <span className="shrink-0 font-medium tabular-nums text-foreground">{d.value}</span>
          </li>
        ))}
      </ul>
    </ChartCard>
  );
}

export function StatusChart({ data }: { data: ChartDatum[] }) {
  // Shorten the long status label so x-axis ticks aren't truncated.
  const shaped = data.map((d) => ({
    ...d,
    short: d.label === "Round1Completed" ? "Round 1" : d.label,
  }));
  return (
    <ChartCard title="Status Distribution">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={shaped} margin={{ left: -16, right: 8, top: 4, bottom: 4 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis
            dataKey="short"
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            interval={0}
            tickLine={false}
            axisLine={{ stroke: "var(--border)" }}
          />
          <YAxis
            tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
          />
          <Tooltip cursor={{ fill: "var(--muted)" }} contentStyle={tooltipStyle} />
          <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={56}>
            {shaped.map((_, i) => (
              <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
