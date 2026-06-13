import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ordersQuery, appConfigQuery } from "@/lib/queries";
import { asDate, formatCurrency } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/reports")({
  component: Reports,
});

function Reports() {
  const { t, i18n } = useTranslation();
  const { data: cfg } = useQuery(appConfigQuery());
  const { data: orders } = useQuery(ordersQuery({ pageSize: 200 }));
  const currency = cfg?.general.currency ?? "SAR";

  const byDay = useMemo(() => {
    const map = new Map<string, number>();
    (orders ?? []).forEach((o) => {
      const d = asDate(o.timing?.createdAt);
      if (!d) return;
      const key = d.toISOString().slice(0, 10);
      map.set(key, (map.get(key) ?? 0) + (o.payment?.totalAmount ?? 0));
    });
    return Array.from(map.entries())
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .slice(-14)
      .map(([date, revenue]) => ({ date: date.slice(5), revenue }));
  }, [orders]);

  const byStatus = useMemo(() => {
    const map = new Map<string, number>();
    (orders ?? []).forEach((o) => {
      const s = o.status?.currentStatus ?? "pending";
      map.set(s, (map.get(s) ?? 0) + 1);
    });
    return Array.from(map.entries()).map(([status, count]) => ({
      status: t(`orders.status.${status}`),
      count,
    }));
  }, [orders, t]);

  const totalRev = (orders ?? []).reduce((s, o) => s + (o.payment?.totalAmount ?? 0), 0);

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      <h1 className="text-2xl font-semibold">{t("nav.reports")}</h1>

      <div className="grid sm:grid-cols-3 gap-3">
        <Card><CardContent className="pt-6">
          <div className="text-xs text-muted-foreground uppercase">Total revenue</div>
          <div className="text-2xl font-semibold tabular-nums">{formatCurrency(totalRev, currency, i18n.language)}</div>
        </CardContent></Card>
        <Card><CardContent className="pt-6">
          <div className="text-xs text-muted-foreground uppercase">Orders</div>
          <div className="text-2xl font-semibold tabular-nums">{(orders ?? []).length}</div>
        </CardContent></Card>
        <Card><CardContent className="pt-6">
          <div className="text-xs text-muted-foreground uppercase">Average ticket</div>
          <div className="text-2xl font-semibold tabular-nums">
            {formatCurrency(orders?.length ? totalRev / orders.length : 0, currency, i18n.language)}
          </div>
        </CardContent></Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Revenue (last 14 days)</CardTitle></CardHeader>
        <CardContent className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={byDay}>
              <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="revenue" stroke="#d4a373" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Orders by status</CardTitle></CardHeader>
        <CardContent className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={byStatus}>
              <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" />
              <XAxis dataKey="status" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="count" fill="#ccd5ae" />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}
