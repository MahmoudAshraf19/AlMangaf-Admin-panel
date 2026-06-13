import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useState, useMemo } from "react";
import { Search, X, SlidersHorizontal, CalendarIcon } from "lucide-react";
import type { DateRange } from "react-day-picker";
import { format } from "date-fns";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ordersQuery, appConfigQuery } from "@/lib/queries";
import { formatCurrency, formatDateTime } from "@/lib/format";
import type { OrderStatus } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/archive")({
  component: ArchivePage,
});

const ALL_STATUSES: OrderStatus[] = [
  "pending",
  "in_kitchen",
  "sent_to_preparation",
  "in_preparation",
  "ready",
  "delivered",
  "cancelled",
];

const STATUS_COLORS: Record<OrderStatus, string> = {
  pending: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
  in_kitchen: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400",
  sent_to_preparation: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
  in_preparation: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400",
  ready: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  delivered: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400",
  cancelled: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
};

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function ArchivePage() {
  const { t, i18n } = useTranslation();
  const isRtl = i18n.language === "ar";

  const { data: cfg } = useQuery(appConfigQuery());
  const { data: orders, isLoading } = useQuery(ordersQuery({ pageSize: 500 }));
  const currency = cfg?.general.currency ?? "SAR";

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | OrderStatus>("all");
  const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined);
  const [calOpen, setCalOpen] = useState(false);

  const filtered = useMemo(() => {
    const list = orders ?? [];
    const q = search.trim().toLowerCase();

    return list.filter((o) => {
      if (q) {
        const haystack = [
          o.customer?.name,
          o.customer?.phone,
          String(o.serialNumber ?? ""),
          o.orderId,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      if (statusFilter !== "all" && o.status?.currentStatus !== statusFilter) return false;

      if (dateRange?.from) {
        const ts = (o.timing?.createdAt as { toDate?: () => Date } | undefined)?.toDate?.();
        if (!ts) return false;
        const from = startOfDay(dateRange.from).getTime();
        if (ts.getTime() < from) return false;
        if (dateRange.to) {
          const to = startOfDay(dateRange.to).getTime() + 86399999;
          if (ts.getTime() > to) return false;
        }
      }

      return true;
    });
  }, [orders, search, statusFilter, dateRange]);

  const totalAmount = useMemo(
    () => filtered.reduce((s, o) => s + (o.payment?.totalAmount ?? 0), 0),
    [filtered],
  );

  const hasFilters = search !== "" || statusFilter !== "all" || !!dateRange?.from;

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("all");
    setDateRange(undefined);
  };

  const dateLabel = dateRange?.from
    ? dateRange.to
      ? `${format(dateRange.from, "dd/MM/yyyy")} — ${format(dateRange.to, "dd/MM/yyyy")}`
      : format(dateRange.from, "dd/MM/yyyy")
    : isRtl
      ? "اختر التاريخ"
      : "Pick date";

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h1 className="text-2xl font-semibold">{t("nav.archive")}</h1>
        <div className="text-sm text-muted-foreground">
          {isLoading ? (
            t("common.loading")
          ) : (
            <span>
              {filtered.length} {isRtl ? "طلب" : "orders"} ·{" "}
              {formatCurrency(totalAmount, currency, i18n.language)}
            </span>
          )}
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4" />
            {t("orders.filters")}
            {hasFilters && (
              <Button variant="ghost" size="sm" className="h-6 px-2 ms-auto text-xs" onClick={clearFilters}>
                <X className="h-3 w-3 me-1" />
                {isRtl ? "مسح الكل" : "Clear all"}
              </Button>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="grid sm:grid-cols-3 gap-3">
            {/* Search */}
            <div className="relative">
              <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isRtl ? "اسم، هاتف، رقم الطلب…" : "Name, phone, order #…"}
                className="ps-9"
              />
            </div>

            {/* Status */}
            <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}>
              <SelectTrigger>
                <SelectValue placeholder={t("common.status")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("common.all")}</SelectItem>
                {ALL_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {t(`orders.status.${s}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Calendar date range */}
            <Popover open={calOpen} onOpenChange={setCalOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={`justify-start text-start font-normal w-full ${!dateRange?.from ? "text-muted-foreground" : ""}`}
                >
                  <CalendarIcon className="h-4 w-4 me-2 shrink-0" />
                  <span className="truncate">{dateLabel}</span>
                  {dateRange?.from && (
                    <X
                      className="h-3.5 w-3.5 ms-auto shrink-0 opacity-60 hover:opacity-100"
                      onClick={(e) => { e.stopPropagation(); setDateRange(undefined); }}
                    />
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="range"
                  selected={dateRange}
                  onSelect={(range) => {
                    setDateRange(range);
                    if (range?.from && range?.to) setCalOpen(false);
                  }}
                  numberOfMonths={2}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
          </div>
        </CardContent>
      </Card>

      {/* Results */}
      <Card>
        <CardContent className="pt-4 p-0">
          {isLoading ? (
            <div className="py-10 text-center text-muted-foreground">{t("common.loading")}</div>
          ) : filtered.length === 0 ? (
            <div className="py-16 text-center text-muted-foreground">
              <Search className="h-10 w-10 opacity-20 mx-auto mb-3" />
              <div>{hasFilters ? (isRtl ? "لا توجد نتائج مطابقة" : "No matching orders") : t("common.empty")}</div>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {/* Header row */}
              <div className="hidden sm:grid grid-cols-[1fr_auto_auto_auto] gap-3 px-4 py-2 text-xs font-medium text-muted-foreground uppercase tracking-wide">
                <span>{isRtl ? "الطلب / العميل" : "Order / Customer"}</span>
                <span className="w-36 text-center">{t("common.status")}</span>
                <span className="w-24 text-end">{t("common.total")}</span>
                <span className="w-36 text-end">{isRtl ? "التاريخ" : "Date"}</span>
              </div>

              {filtered.map((o) => {
                const status = o.status?.currentStatus ?? "pending";
                return (
                  <Link
                    key={o.docId ?? o.orderId}
                    to="/orders/$orderId"
                    params={{ orderId: o.docId ?? o.orderId }}
                    className="grid sm:grid-cols-[1fr_auto_auto_auto] gap-3 items-center px-4 py-3 hover:bg-muted/50 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="font-medium truncate">
                        <span className="text-muted-foreground text-sm">#{o.serialNumber}</span>
                        {" · "}
                        {o.customer?.name || "—"}
                      </div>
                      <div className="text-xs text-muted-foreground truncate">
                        {o.customer?.phone}
                        {o.customer?.phone && o.orderId ? " · " : ""}
                        {o.orderId}
                      </div>
                    </div>

                    <div className="w-36 sm:text-center">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[status] ?? ""}`}
                      >
                        {t(`orders.status.${status}`)}
                      </span>
                    </div>

                    <div className="w-24 text-end font-semibold tabular-nums text-sm">
                      {formatCurrency(o.payment?.totalAmount ?? 0, currency, i18n.language)}
                    </div>

                    <div className="w-36 text-end text-xs text-muted-foreground">
                      {formatDateTime(o.timing?.createdAt, i18n.language)}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
