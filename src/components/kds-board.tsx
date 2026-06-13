import { createFileRoute, Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { ChevronRight, ExternalLink } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { appConfigQuery } from "@/lib/queries";
import { useRealtimeOrders } from "@/lib/realtime";
import { transitionOrder } from "@/lib/mutations";
import { useAuth } from "@/lib/auth-context";
import { formatTime, asDate } from "@/lib/format";
import type { OrderStatus } from "@/lib/types";

export function makeKdsRoute(department: "kitchen" | "preparation", path: "/_authenticated/kitchen" | "/_authenticated/preparation") {
  return createFileRoute(path)({
    component: () => <KdsBoard department={department} />,
  });
}

export function KdsBoard({ department }: { department: "kitchen" | "preparation" }) {
  const { t, i18n } = useTranslation();
  const { profile } = useAuth();
  const qc = useQueryClient();
  const { data: cfg } = useQuery(appConfigQuery());
  const statuses: OrderStatus[] =
    department === "kitchen"
      ? ["pending", "in_kitchen"]
      : ["sent_to_preparation", "in_preparation", "ready"];
  const { data: orders, isLoading } = useRealtimeOrders({
    department,
    status: statuses,
    archived: false,
    pageSize: 100,
  });

  const now = Date.now();
  const visible = (orders ?? []).filter((o) => {
    if (department !== "kitchen") return true;
    const showAt = asDate(o.timing?.showInKitchenAt)?.getTime() ?? 0;
    return showAt <= now;
  });

  const [busy, setBusy] = useState<string | null>(null);

  const advance = async (orderId: string, to: OrderStatus) => {
    if (!profile) return;
    setBusy(orderId);
    try {
      await transitionOrder({
        orderId,
        toStatus: to,
        performedBy: profile.userId,
        performedByName: profile.fullName,
        autoArchive: to === "delivered" && (cfg?.orderFlow.autoArchiveDeliveredOrders ?? true),
      });
      toast.success(t("common.saved"));
      qc.invalidateQueries({ queryKey: ["orders"] });
    } catch (e) {
      console.error(e);
      toast.error(t("common.error"));
    } finally {
      setBusy(null);
    }
  };

  const nextFor = (s: OrderStatus): { to: OrderStatus; key: string } | null => {
    if (department === "kitchen") {
      if (s === "pending") return { to: "in_kitchen", key: "orders.status.in_kitchen" };
      if (s === "in_kitchen")
        return { to: "sent_to_preparation", key: "orders.actions.moveToPreparation" };
    } else {
      if (s === "sent_to_preparation")
        return { to: "in_preparation", key: "orders.status.in_preparation" };
      if (s === "in_preparation") return { to: "ready", key: "orders.actions.markReady" };
      if (s === "ready") return { to: "delivered", key: "orders.actions.markDelivered" };
    }
    return null;
  };

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      <h1 className="text-2xl font-semibold">
        {department === "kitchen" ? t("kitchen.title") : t("preparation.title")}
      </h1>
      {isLoading ? (
        <div className="text-muted-foreground">{t("common.loading")}</div>
      ) : visible.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            {department === "kitchen" ? t("kitchen.empty") : t("preparation.empty")}
          </CardContent>
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {visible.map((o) => {
            const nx = nextFor(o.status.currentStatus);
            return (
              <Card key={o.orderId} className="overflow-hidden">
                <CardContent className="pt-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="font-semibold">#{o.serialNumber}</div>
                    <Badge variant="secondary">{t(`orders.status.${o.status.currentStatus}`)}</Badge>
                  </div>
                  <div className="text-sm">
                    <div className="font-medium">{o.customer?.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {t("orders.deliveryTime")}: {formatTime(o.timing?.deliveryTime, i18n.language)}
                    </div>
                  </div>
                  <div className="text-sm border-t border-border pt-2 space-y-1">
                    {o.items.map((it) => (
                      <div key={it.itemId} className="flex justify-between">
                        <span className="truncate">
                          {i18n.language === "ar" ? it.productNameAr : it.productName}
                        </span>
                        <span className="tabular-nums text-muted-foreground">×{it.quantity}</span>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-2 pt-1">
                    <Button asChild variant="outline" size="sm" className="flex-1">
                      <Link to="/orders/$orderId" params={{ orderId: o.docId ?? o.orderId }}>
                        <ExternalLink className="h-3.5 w-3.5 me-1" />
                        {t("common.details")}
                      </Link>
                    </Button>
                    {nx && (
                      <Button
                        size="sm"
                        className="flex-1"
                        disabled={busy === (o.docId ?? o.orderId)}
                        onClick={() => advance(o.docId ?? o.orderId, nx.to)}
                      >
                        <ChevronRight className="h-4 w-4 me-1 rtl:rotate-180" />
                        {t(nx.key)}
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
