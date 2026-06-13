import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  TrendingUp,
  ClipboardList,
  Wallet,
  Receipt,
  Clock,
  ChefHat,
  CheckCircle2,
  Users,
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { appConfigQuery, customersQuery } from "@/lib/queries";
import { useRealtimeOrders } from "@/lib/realtime";
import { formatCurrency, formatDateTime, asDate } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/dashboard")({
  component: Dashboard,
});

const STATUS_COLORS: Record<string, string> = {
  pending: "#d4a373",
  in_kitchen: "#bc6c25",
  sent_to_preparation: "#ccd5ae",
  in_preparation: "#a3b18a",
  ready: "#588157",
  delivered: "#3a5a40",
  cancelled: "#9d4e4e",
};

function Dashboard() {
  const { t, i18n } = useTranslation();
  const { data: cfg } = useQuery(appConfigQuery());
  const { data: orders, isLoading } = useRealtimeOrders({ archived: false, pageSize: 200 });
  const { data: customers } = useQuery(customersQuery());
  const currency = cfg?.general.currency ?? "SAR";
  const ordersList = orders ?? [];

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const todays = ordersList.filter((o) => {
    const d = asDate(o.timing?.createdAt);
    return d && d >= today;
  });
  const revenueToday = todays.reduce((s, o) => s + (o.payment?.totalAmount ?? 0), 0);
  const pending = ordersList.reduce((s, o) => s + (o.payment?.remainingAmount ?? 0), 0);
  const avg = todays.length ? revenueToday / todays.length : 0;
  const activeOrders = ordersList.filter(
    (o) => !["delivered", "cancelled"].includes(o.status?.currentStatus ?? ""),
  ).length;
  const readyOrders = ordersList.filter((o) => o.status?.currentStatus === "ready").length;
  const inKitchen = ordersList.filter(
    (o) => o.status?.currentDepartment === "kitchen" && !["delivered", "cancelled"].includes(o.status?.currentStatus ?? ""),
  ).length;

  // Last 7 days revenue
  const dailyData = useMemo(() => {
    const days: { key: string; label: string; revenue: number; count: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      const next = new Date(d);
      next.setDate(d.getDate() + 1);
      const dayOrders = ordersList.filter((o) => {
        const od = asDate(o.timing?.createdAt);
        return od && od >= d && od < next;
      });
      days.push({
        key: d.toISOString().slice(0, 10),
        label: new Intl.DateTimeFormat(i18n.language === "ar" ? "ar-EG" : "en-GB", {
          weekday: "short",
        }).format(d),
        revenue: dayOrders.reduce((s, o) => s + (o.payment?.totalAmount ?? 0), 0),
        count: dayOrders.length,
      });
    }
    return days;
  }, [ordersList, i18n.language]);

  // Status breakdown
  const statusData = useMemo(() => {
    const counts = new Map<string, number>();
    ordersList.forEach((o) => {
      const s = o.status?.currentStatus ?? "pending";
      counts.set(s, (counts.get(s) ?? 0) + 1);
    });
    return Array.from(counts.entries()).map(([status, value]) => ({
      status,
      name: t(`orders.status.${status}`, status),
      value,
      color: STATUS_COLORS[status] ?? "#d4a373",
    }));
  }, [ordersList, t]);

  // Top products
  const topProducts = useMemo(() => {
    const map = new Map<string, { name: string; qty: number; revenue: number }>();
    ordersList.forEach((o) => {
      (o.items ?? []).forEach((it) => {
        const name = i18n.language === "ar" ? it.productNameAr : it.productName;
        const prev = map.get(it.productId) ?? { name, qty: 0, revenue: 0 };
        prev.qty += it.quantity;
        prev.revenue += it.totalPrice ?? it.unitPrice * it.quantity;
        map.set(it.productId, prev);
      });
    });
    return Array.from(map.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);
  }, [ordersList, i18n.language]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-2xl font-semibold">{t("dashboard.title")}</h1>
        <p className="text-sm text-muted-foreground">
          {new Intl.DateTimeFormat(i18n.language === "ar" ? "ar-EG" : "en-GB", {
            dateStyle: "full",
          }).format(new Date())}
        </p>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          icon={<TrendingUp className="h-4 w-4" />}
          label={t("dashboard.revenueToday")}
          value={formatCurrency(revenueToday, currency, i18n.language)}
          tone="primary"
        />
        <KpiCard
          icon={<ClipboardList className="h-4 w-4" />}
          label={t("dashboard.ordersToday")}
          value={String(todays.length)}
          tone="accent"
        />
        <KpiCard
          icon={<Wallet className="h-4 w-4" />}
          label={t("dashboard.pendingPayments")}
          value={formatCurrency(pending, currency, i18n.language)}
          tone="warn"
        />
        <KpiCard
          icon={<Receipt className="h-4 w-4" />}
          label={t("dashboard.avgTicket")}
          value={formatCurrency(avg, currency, i18n.language)}
          tone="muted"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MiniStat icon={<Clock className="h-4 w-4" />} label={i18n.language === "ar" ? "أوامر نشطة" : "Active orders"} value={activeOrders} />
        <MiniStat icon={<ChefHat className="h-4 w-4" />} label={i18n.language === "ar" ? "في المطبخ" : "In kitchen"} value={inKitchen} />
        <MiniStat icon={<CheckCircle2 className="h-4 w-4" />} label={i18n.language === "ar" ? "جاهزة" : "Ready"} value={readyOrders} />
        <MiniStat icon={<Users className="h-4 w-4" />} label={i18n.language === "ar" ? "العملاء" : "Customers"} value={customers?.length ?? 0} />
      </div>

      {/* Charts */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">
              {i18n.language === "ar" ? "إيرادات آخر 7 أيام" : "Revenue — last 7 days"}
            </CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="label" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    background: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="revenue" fill="#d4a373" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {i18n.language === "ar" ? "حالات الطلبات" : "Order statuses"}
            </CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            {statusData.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center pt-12">{t("common.empty")}</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={statusData} dataKey="value" nameKey="name" innerRadius={40} outerRadius={70} paddingAngle={2}>
                    {statusData.map((entry) => (
                      <Cell key={entry.status} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      background: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">
              {i18n.language === "ar" ? "عدد الطلبات اليومي" : "Daily order count"}
            </CardTitle>
          </CardHeader>
          <CardContent className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={dailyData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="label" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    background: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Line type="monotone" dataKey="count" stroke="#bc6c25" strokeWidth={2} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {i18n.language === "ar" ? "الأكثر مبيعاً" : "Top products"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {topProducts.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">{t("common.empty")}</p>
            ) : (
              <ul className="space-y-2">
                {topProducts.map((p, idx) => (
                  <li key={idx} className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-semibold shrink-0">
                        {idx + 1}
                      </span>
                      <span className="truncate">{p.name}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant="secondary">×{p.qty}</Badge>
                      <span className="tabular-nums text-xs text-muted-foreground">
                        {formatCurrency(p.revenue, currency, i18n.language)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("dashboard.recentOrders")}</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : ordersList.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">{t("common.empty")}</p>
          ) : (
            <div className="divide-y divide-border">
              {ordersList.slice(0, 10).map((o) => (
                <Link
                  key={o.orderId}
                  to="/orders/$orderId"
                  params={{ orderId: o.orderId }}
                  className="flex items-center justify-between py-3 hover:bg-muted/50 px-2 -mx-2 rounded-md transition-colors"
                >
                  <div className="min-w-0">
                    <div className="font-medium truncate">{o.customer?.name || "—"}</div>
                    <div className="text-xs text-muted-foreground">
                      #{o.serialNumber} · {formatDateTime(o.timing?.createdAt, i18n.language)}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <Badge variant="secondary">{t(`orders.status.${o.status?.currentStatus ?? "pending"}`)}</Badge>
                    <div className="font-semibold tabular-nums">
                      {formatCurrency(o.payment?.totalAmount ?? 0, currency, i18n.language)}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function KpiCard({
  label,
  value,
  icon,
  tone,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  tone: "primary" | "accent" | "warn" | "muted";
}) {
  const tones: Record<string, string> = {
    primary: "from-primary/15 to-primary/5 text-primary",
    accent: "from-accent/30 to-accent/10 text-foreground",
    warn: "from-orange-500/15 to-orange-500/5 text-orange-700 dark:text-orange-400",
    muted: "from-muted to-muted/40 text-foreground",
  };
  return (
    <Card className={`bg-gradient-to-br ${tones[tone]} border-border/60`}>
      <CardContent className="pt-6">
        <div className="flex items-center justify-between">
          <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
          <div className="opacity-70">{icon}</div>
        </div>
        <div className="text-2xl font-semibold mt-2 tabular-nums">{value}</div>
      </CardContent>
    </Card>
  );
}

function MiniStat({ icon, label, value }: { icon: React.ReactNode; label: string; value: number | string }) {
  return (
    <Card>
      <CardContent className="pt-4 pb-4 flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
          {icon}
        </div>
        <div>
          <div className="text-xs text-muted-foreground">{label}</div>
          <div className="text-lg font-semibold tabular-nums">{value}</div>
        </div>
      </CardContent>
    </Card>
  );
}
