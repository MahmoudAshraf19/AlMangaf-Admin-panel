import { createFileRoute, Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { ChevronRight, ExternalLink, ClipboardList, CheckCircle2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { appConfigQuery } from "@/lib/queries";
import { useRealtimeOrders } from "@/lib/realtime";
import { transitionOrder } from "@/lib/mutations";
import { useAuth } from "@/lib/auth-context";
import { formatTime } from "@/lib/format";
import type { OrderStatus } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/preparation")({
  component: PreparationBoard,
});

type Tab = "inPrep" | "ready";

function PreparationBoard() {
  const { t, i18n } = useTranslation();
  const { profile } = useAuth();
  const qc = useQueryClient();
  const { data: cfg } = useQuery(appConfigQuery());
  const [activeTab, setActiveTab] = useState<Tab>("inPrep");
  const [busy, setBusy] = useState<string | null>(null);

  const { data: inPrepOrders, isLoading: loadingInPrep } = useRealtimeOrders({
    department: "preparation",
    status: ["sent_to_preparation", "in_preparation"],
    archived: false,
    pageSize: 100,
  });

  const { data: readyOrders, isLoading: loadingReady } = useRealtimeOrders({
    department: "preparation",
    status: ["ready"],
    archived: false,
    pageSize: 100,
  });

  const inPrepCount = inPrepOrders?.length ?? 0;
  const readyCount = readyOrders?.length ?? 0;

  const advance = async (docId: string, to: OrderStatus) => {
    const orderId = docId;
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

  const isLoading = activeTab === "inPrep" ? loadingInPrep : loadingReady;
  const orders = activeTab === "inPrep" ? (inPrepOrders ?? []) : (readyOrders ?? []);

  const nextFor = (s: OrderStatus): { to: OrderStatus; key: string } | null => {
    if (s === "sent_to_preparation") return { to: "in_preparation", key: "orders.status.in_preparation" };
    if (s === "in_preparation") return { to: "ready", key: "orders.actions.markReady" };
    if (s === "ready") return { to: "delivered", key: "orders.actions.markDelivered" };
    return null;
  };

  const emptyKey = activeTab === "inPrep" ? "preparation.inPrepEmpty" : "preparation.readyEmpty";

  return (
    <div className="flex gap-0 h-full min-h-[calc(100vh-8rem)]">
      <aside className="w-[140px] shrink-0 border-e border-border bg-muted/30 rounded-s-lg flex flex-col py-3 gap-1">
        <div className="px-3 pb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {i18n.language === "ar" ? "التجهيز" : "Preparation"}
        </div>

        <button
          onClick={() => setActiveTab("inPrep")}
          className={`mx-2 rounded-md px-3 py-3 text-start transition-colors flex flex-col gap-0.5 ${
            activeTab === "inPrep"
              ? "bg-background shadow-sm border border-border text-foreground"
              : "text-muted-foreground hover:bg-background/60"
          }`}
        >
          <div className="flex items-center gap-1.5">
            <ClipboardList className="h-4 w-4 shrink-0" />
            {inPrepCount > 0 && (
              <span className={`text-xs font-semibold rounded-full px-1.5 py-0.5 leading-none ${
                activeTab === "inPrep" ? "bg-primary text-primary-foreground" : "bg-muted-foreground/20"
              }`}>
                {inPrepCount}
              </span>
            )}
          </div>
          <span className="text-xs font-medium leading-tight">In Prep</span>
          <span className="text-[10px] leading-tight opacity-70">قيد التجهيز</span>
        </button>

        <button
          onClick={() => setActiveTab("ready")}
          className={`mx-2 rounded-md px-3 py-3 text-start transition-colors flex flex-col gap-0.5 ${
            activeTab === "ready"
              ? "bg-background shadow-sm border border-border text-foreground"
              : "text-muted-foreground hover:bg-background/60"
          }`}
        >
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {readyCount > 0 && (
              <span className={`text-xs font-semibold rounded-full px-1.5 py-0.5 leading-none ${
                activeTab === "ready" ? "bg-green-600 text-white" : "bg-muted-foreground/20"
              }`}>
                {readyCount}
              </span>
            )}
          </div>
          <span className="text-xs font-medium leading-tight">Ready</span>
          <span className="text-[10px] leading-tight opacity-70">جاهز</span>
        </button>
      </aside>

      <div className="flex-1 min-w-0 p-4">
        <div className="flex items-center gap-2 mb-4">
          <h1 className="text-xl font-semibold">
            {activeTab === "inPrep" ? (
              <>{i18n.language === "ar" ? "قيد التجهيز" : "In Preparation"}</>
            ) : (
              <>{i18n.language === "ar" ? "جاهز للتسليم" : "Ready for Delivery"}</>
            )}
          </h1>
          {activeTab === "ready" && readyCount > 0 && (
            <span className="text-xs font-semibold rounded-full bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 px-2 py-0.5">
              {readyCount} {i18n.language === "ar" ? "طلب" : "orders"}
            </span>
          )}
          {activeTab === "inPrep" && inPrepCount > 0 && (
            <span className="text-xs font-semibold rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 px-2 py-0.5">
              {inPrepCount} {i18n.language === "ar" ? "طلب" : "orders"}
            </span>
          )}
        </div>

        {isLoading ? (
          <div className="text-muted-foreground">{t("common.loading")}</div>
        ) : orders.length === 0 ? (
          <Card>
            <CardContent className="py-16 text-center text-muted-foreground">
              <div className="flex flex-col items-center gap-2">
                {activeTab === "ready" ? (
                  <CheckCircle2 className="h-10 w-10 opacity-20" />
                ) : (
                  <ClipboardList className="h-10 w-10 opacity-20" />
                )}
                <span>{t(emptyKey)}</span>
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {orders.map((o) => {
              const nx = nextFor(o.status.currentStatus);
              const isReady = o.status.currentStatus === "ready";
              return (
                <Card
                  key={o.docId ?? o.orderId}
                  className={`overflow-hidden border-l-4 ${
                    isReady
                      ? "border-l-green-500 dark:border-l-green-600"
                      : "border-l-amber-400 dark:border-l-amber-500"
                  }`}
                >
                  <CardContent className="pt-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="font-bold text-lg leading-none">#{o.serialNumber}</div>
                      <Badge
                        variant={isReady ? "default" : "secondary"}
                        className={isReady ? "bg-green-600 hover:bg-green-600 text-white" : ""}
                      >
                        {t(`orders.status.${o.status.currentStatus}`)}
                      </Badge>
                    </div>

                    <div className="text-sm">
                      <div className="font-medium">{o.customer?.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {t("orders.deliveryTime")}: {formatTime(o.timing?.deliveryTime, i18n.language)}
                      </div>
                    </div>

                    <div className="text-sm border-t border-border pt-2 space-y-1">
                      {o.items.map((it) => (
                        <div key={it.itemId} className="flex justify-between gap-2">
                          <span className="truncate text-xs">
                            {i18n.language === "ar" ? it.productNameAr : it.productName}
                          </span>
                          <span className="tabular-nums text-muted-foreground text-xs shrink-0">
                            ×{it.quantity}
                          </span>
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
                          className={`flex-1 ${isReady ? "bg-green-600 hover:bg-green-700" : ""}`}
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
    </div>
  );
}
