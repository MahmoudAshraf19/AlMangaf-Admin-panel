import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ordersQuery, appConfigQuery } from "@/lib/queries";
import { formatCurrency, formatDateTime } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/archive")({
  component: ArchivePage,
});

function ArchivePage() {
  const { t, i18n } = useTranslation();
  const { data: cfg } = useQuery(appConfigQuery());
  const { data: orders, isLoading } = useQuery(ordersQuery({ archived: true, pageSize: 100 }));
  const currency = cfg?.general.currency ?? "SAR";

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      <h1 className="text-2xl font-semibold">{t("nav.archive")}</h1>
      <Card>
        <CardContent className="pt-4">
          {isLoading ? (
            <div className="text-muted-foreground">{t("common.loading")}</div>
          ) : (orders ?? []).length === 0 ? (
            <div className="py-10 text-center text-muted-foreground">{t("common.empty")}</div>
          ) : (
            <div className="divide-y divide-border">
              {(orders ?? []).map((o) => (
                <Link
                  key={o.orderId}
                  to="/orders/$orderId"
                  params={{ orderId: o.orderId }}
                  className="flex items-center justify-between gap-3 py-3 hover:bg-muted/50 -mx-2 px-2 rounded-md"
                >
                  <div className="min-w-0">
                    <div className="font-medium truncate">
                      #{o.serialNumber} · {o.customer?.name}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {formatDateTime(o.timing?.createdAt, i18n.language)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">{t(`orders.status.${o.status?.currentStatus ?? "delivered"}`)}</Badge>
                    <div className="font-semibold tabular-nums w-24 text-end">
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
