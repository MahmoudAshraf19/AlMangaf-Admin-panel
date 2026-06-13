import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useMemo, useState } from "react";
import { Plus, Search } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { appConfigQuery } from "@/lib/queries";
import { useRealtimeOrders } from "@/lib/realtime";
import { formatCurrency, formatDateTime } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/orders/")({
  component: OrdersList,
});

const STATUSES = [
  "pending",
  "in_kitchen",
  "sent_to_preparation",
  "in_preparation",
  "ready",
  "delivered",
  "cancelled",
] as const;

function OrdersList() {
  const { t, i18n } = useTranslation();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [search, setSearch] = useState("");

  const { data: cfg } = useQuery(appConfigQuery());
  const { data: orders, isLoading } = useRealtimeOrders({
    archived: false,
    status: statusFilter === "all" ? undefined : [statusFilter],
    pageSize: 100,
  });
  const currency = cfg?.general.currency ?? "SAR";

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return orders ?? [];
    return (orders ?? []).filter((o) => {
      return (
        o.customer?.name?.toLowerCase().includes(q) ||
        o.customer?.phone?.includes(q) ||
        String(o.serialNumber).includes(q) ||
        o.orderId?.toLowerCase().includes(q)
      );
    });
  }, [orders, search]);

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      <div className="flex flex-wrap items-center gap-2 justify-between">
        <h1 className="text-2xl font-semibold">{t("orders.title")}</h1>
        <Button asChild>
          <Link to="/orders/new">
            <Plus className="h-4 w-4 me-1" /> {t("orders.create")}
          </Link>
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="h-4 w-4 absolute top-2.5 start-3 text-muted-foreground" />
          <Input
            placeholder={t("common.search")}
            className="ps-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("common.all")}</SelectItem>
            {STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {t(`orders.status.${s}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="p-4 space-y-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-muted-foreground">{t("common.empty")}</div>
        ) : (
          <div className="divide-y divide-border">
            {filtered.map((o) => (
              <Link
                key={o.docId ?? o.orderId}
                to="/orders/$orderId"
                params={{ orderId: o.docId ?? o.orderId }}
                className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-muted/50"
              >
                <div className="min-w-0">
                  <div className="font-medium truncate">
                    #{o.serialNumber} · {o.customer?.name || "—"}
                  </div>
                  <div className="text-xs text-muted-foreground truncate">
                    {o.customer?.phone} · {formatDateTime(o.timing?.createdAt, i18n.language)}
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <Badge variant="secondary">{t(`orders.status.${o.status?.currentStatus ?? "pending"}`)}</Badge>
                  <div className="font-semibold tabular-nums w-28 text-end">
                    {formatCurrency(o.payment?.totalAmount ?? 0, currency, i18n.language)}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
