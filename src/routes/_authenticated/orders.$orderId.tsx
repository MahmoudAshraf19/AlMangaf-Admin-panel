import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, Printer, Share2, FileText, ChevronRight } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { appConfigQuery } from "@/lib/queries";
import { useRealtimeOrder } from "@/lib/realtime";
import {
  markOrderInvoice,
  markOrderPrinted,
  markOrderShared,
  transitionOrder,
} from "@/lib/mutations";
import { buildInvoicePdf, downloadPdf, openPdfInNewTab } from "@/lib/pdf-invoice";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { useAuth } from "@/lib/auth-context";
import type { OrderStatus } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/orders/$orderId")({
  component: OrderDetail,
});

const NEXT_LABEL: Partial<Record<OrderStatus, { to: OrderStatus; labelKey: string }>> = {
  pending: { to: "in_kitchen", labelKey: "orders.status.in_kitchen" },
  in_kitchen: { to: "sent_to_preparation", labelKey: "orders.actions.moveToPreparation" },
  sent_to_preparation: { to: "in_preparation", labelKey: "orders.status.in_preparation" },
  in_preparation: { to: "ready", labelKey: "orders.actions.markReady" },
  ready: { to: "delivered", labelKey: "orders.actions.markDelivered" },
};

function OrderDetail() {
  const { t, i18n } = useTranslation();
  const { orderId } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { profile } = useAuth();
  const { data: order, isLoading } = useRealtimeOrder(orderId);
  const { data: cfg } = useQuery(appConfigQuery());
  const [busy, setBusy] = useState(false);

  if (isLoading) {
    return <div className="p-6 text-muted-foreground">{t("common.loading")}</div>;
  }
  if (!order) {
    return <div className="p-6 text-muted-foreground">{t("common.empty")}</div>;
  }

  const currency = cfg?.general.currency ?? "SAR";
  const next = NEXT_LABEL[order.status?.currentStatus];

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["order", orderId] });
    qc.invalidateQueries({ queryKey: ["orders"] });
  };

  const doTransition = async () => {
    if (!next || !profile) return;
    setBusy(true);
    try {
      await transitionOrder({
        orderId,
        toStatus: next.to,
        performedBy: profile.userId,
        performedByName: profile.fullName,
        autoArchive: next.to === "delivered" && (cfg?.orderFlow.autoArchiveDeliveredOrders ?? true),
      });
      toast.success(t("common.saved"));
      refresh();
    } catch (err) {
      console.error(err);
      toast.error(t("common.error"));
    } finally {
      setBusy(false);
    }
  };

  const doPrint = async () => {
    if (!cfg) return;
    setBusy(true);
    try {
      const bytes = await buildInvoicePdf(order, cfg);
      openPdfInNewTab(bytes);
      await markOrderPrinted(orderId);
      await markOrderInvoice(orderId, "");
      refresh();
    } catch (err) {
      console.error(err);
      toast.error(t("common.error"));
    } finally {
      setBusy(false);
    }
  };

  const doDownload = async () => {
    if (!cfg) return;
    setBusy(true);
    try {
      const bytes = await buildInvoicePdf(order, cfg);
      downloadPdf(bytes, `${order.invoice?.invoiceNumber || order.orderId}.pdf`);
    } finally {
      setBusy(false);
    }
  };

  const doShareWhatsApp = async () => {
    const phone = order.customer.phone.replace(/\D/g, "");
    const summary = [
      `${cfg?.branding.appName || "Al Munjaf"}`,
      `Order ${order.orderId}`,
      `${t("orders.totalAmount")}: ${formatCurrency(order.payment.totalAmount, currency)}`,
      `${t("orders.remainingAmount")}: ${formatCurrency(order.payment.remainingAmount, currency)}`,
    ].join("\n");
    const url = `https://wa.me/${phone}?text=${encodeURIComponent(summary)}`;
    window.open(url, "_blank", "noopener,noreferrer");
    try {
      await markOrderShared(orderId);
      refresh();
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" onClick={() => navigate({ to: "/orders" })}>
          <ArrowLeft className="h-4 w-4 me-1 rtl:rotate-180" />
          {t("common.back")}
        </Button>
        <div className="ms-auto flex flex-wrap gap-2">
          {next && (
            <Button onClick={doTransition} disabled={busy}>
              <ChevronRight className="h-4 w-4 me-1 rtl:rotate-180" />
              {t(next.labelKey)}
            </Button>
          )}
          <Button variant="outline" onClick={doPrint} disabled={busy}>
            <Printer className="h-4 w-4 me-1" />
            {t("common.print")}
          </Button>
          <Button variant="outline" onClick={doDownload} disabled={busy}>
            <FileText className="h-4 w-4 me-1" />
            PDF
          </Button>
          <Button variant="outline" onClick={doShareWhatsApp}>
            <Share2 className="h-4 w-4 me-1" />
            WhatsApp
          </Button>
        </div>
      </div>

      <div className="grid lg:grid-cols-[1fr_300px] gap-4">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>
                #{order.serialNumber} · {order.orderId}
              </CardTitle>
              <Badge variant="secondary">{t(`orders.status.${order.status?.currentStatus}`)}</Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              {formatDateTime(order.timing?.createdAt, i18n.language)}
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="text-xs uppercase text-muted-foreground mb-1">{t("orders.customer")}</div>
              <div className="font-medium">{order.customer.name}</div>
              <div className="text-sm text-muted-foreground">{order.customer.phone}</div>
              {order.customer.notes && (
                <div className="text-sm text-muted-foreground mt-1">{order.customer.notes}</div>
              )}
            </div>
            <Separator />
            <div>
              <div className="text-xs uppercase text-muted-foreground mb-2">{t("orders.items")}</div>
              <div className="divide-y divide-border">
                {order.items.map((it) => (
                  <div key={it.itemId} className="flex items-center justify-between py-2 text-sm">
                    <div>
                      <div className="font-medium">
                        {i18n.language === "ar" ? it.productNameAr : it.productName}
                      </div>
                      {it.notes && <div className="text-xs text-muted-foreground">{it.notes}</div>}
                    </div>
                    <div className="text-end tabular-nums">
                      <div>
                        {it.quantity} × {formatCurrency(it.unitPrice, currency, i18n.language)}
                      </div>
                      <div className="font-medium">
                        {formatCurrency(it.totalPrice, currency, i18n.language)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("orders.paymentStatus")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Row label={t("orders.subtotal")} value={formatCurrency(order.payment.subTotal, currency, i18n.language)} />
            <Row label={t("orders.discount")} value={formatCurrency(order.payment.discount, currency, i18n.language)} />
            <Row label={t("orders.tax")} value={formatCurrency(order.payment.tax, currency, i18n.language)} />
            <Separator />
            <Row label={t("orders.totalAmount")} value={formatCurrency(order.payment.totalAmount, currency, i18n.language)} bold />
            <Row label={t("orders.paidAmount")} value={formatCurrency(order.payment.paidAmount, currency, i18n.language)} />
            <Row label={t("orders.remainingAmount")} value={formatCurrency(order.payment.remainingAmount, currency, i18n.language)} />
            <Separator />
            <div className="flex justify-between">
              <span className="text-muted-foreground">{t("orders.paymentMethod")}</span>
              <Badge variant="outline">{t(`orders.method.${order.payment.paymentMethod}`)}</Badge>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{t("orders.paymentStatus")}</span>
              <Badge>{t(`orders.payment.${order.payment.paymentStatus}`)}</Badge>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className={`flex justify-between ${bold ? "font-semibold text-base" : "text-muted-foreground"}`}>
      <span>{label}</span>
      <span className="tabular-nums text-foreground">{value}</span>
    </div>
  );
}
