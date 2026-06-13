import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Trash2, Plus, Minus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { appConfigQuery, categoriesQuery, customersQuery, productsQuery } from "@/lib/queries";
import { createOrder, upsertCustomer } from "@/lib/mutations";
import { useAuth } from "@/lib/auth-context";
import { formatCurrency } from "@/lib/format";
import type { Product, PaymentMethod } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/orders/new")({
  component: NewOrder,
});

interface DraftItem {
  productId: string;
  productName: string;
  productNameAr: string;
  categoryId: string;
  type: string;
  unitPrice: number;
  quantity: number;
  notes?: string;
  imageUrl?: string;
}

function toLocalISO(d: Date) {
  const off = d.getTimezoneOffset();
  const local = new Date(d.getTime() - off * 60_000);
  return local.toISOString().slice(0, 16);
}

function NewOrder() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const { data: products, isLoading: pLoad } = useQuery(productsQuery());
  const { data: cats } = useQuery(categoriesQuery());
  const { data: cfg } = useQuery(appConfigQuery());
  const { data: customersList } = useQuery(customersQuery());
  const currency = cfg?.general.currency ?? "SAR";

  const [customerMode, setCustomerMode] = useState<"existing" | "new">("new");
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>("");
  const [customer, setCustomer] = useState({ name: "", phone: "", notes: "" });
  const now = new Date();
  const inOneHour = new Date(Date.now() + 60 * 60_000);
  const [orderTime, setOrderTime] = useState(toLocalISO(now));
  const [deliveryTime, setDeliveryTime] = useState(toLocalISO(inOneHour));
  const [items, setItems] = useState<DraftItem[]>([]);
  const [discount, setDiscount] = useState(0);
  const [tax, setTax] = useState(0);
  const [paid, setPaid] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [activeCat, setActiveCat] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const visibleProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (products ?? [])
      .filter((p) => p.isActive !== false && p.isAvailable !== false)
      .filter((p) => activeCat === "all" || p.categoryId === activeCat)
      .filter(
        (p) => !q || p.name.toLowerCase().includes(q) || p.nameAr.includes(q),
      );
  }, [products, activeCat, search]);

  const subTotal = items.reduce((s, it) => s + it.unitPrice * it.quantity, 0);
  const total = Math.max(0, subTotal - discount + tax);
  const remaining = Math.max(0, total - paid);

  const addProduct = (p: Product) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.productId === p.productId);
      if (existing) {
        return prev.map((i) =>
          i.productId === p.productId ? { ...i, quantity: i.quantity + 1 } : i,
        );
      }
      return [
        ...prev,
        {
          productId: p.productId,
          productName: p.name,
          productNameAr: p.nameAr,
          categoryId: p.categoryId,
          type: p.type || "Food",
          unitPrice: p.salePrice ?? p.price,
          quantity: 1,
          imageUrl: p.imageUrl,
        },
      ];
    });
  };

  const updateQty = (productId: string, delta: number) => {
    setItems((prev) =>
      prev
        .map((i) => (i.productId === productId ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0),
    );
  };

  const onSubmit = async () => {
    if (!profile) return;
    if (!customer.name.trim() || !customer.phone.trim()) {
      toast.error("Customer name and phone are required");
      return;
    }
    if (items.length === 0) {
      toast.error(t("orders.noItems"));
      return;
    }
    setSubmitting(true);
    try {
      // Persist new customer if mode is "new"
      if (customerMode === "new") {
        try {
          await upsertCustomer({
            name: customer.name.trim(),
            phone: customer.phone.trim(),
            notes: customer.notes ?? "",
          });
        } catch (e) {
          console.warn("[customer] save failed (continuing):", e);
        }
      }
      const id = await createOrder({
        customer: { name: customer.name, phone: customer.phone, notes: customer.notes },
        items: items.map((it) => ({
          productId: it.productId,
          productName: it.productName,
          productNameAr: it.productNameAr,
          categoryId: it.categoryId,
          type: it.type,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          notes: it.notes ?? "",
          imageUrl: it.imageUrl ?? "",
        })),
        orderTime: new Date(orderTime),
        deliveryTime: new Date(deliveryTime),
        paidAmount: paid,
        discount,
        tax,
        paymentMethod,
        showOrderBeforeDeliveryHours: cfg?.orderFlow.showOrderBeforeDeliveryHours ?? 12,
        createdBy: profile.userId,
        createdByRole: profile.roleId,
        createdByDepartment: profile.departmentId,
      });
      toast.success("Order created");
      navigate({ to: "/orders/$orderId", params: { orderId: id } });
    } catch (err) {
      console.error(err);
      toast.error("Failed to create order");
    } finally {
      setSubmitting(false);
    }
  };

  const pickExistingCustomer = (id: string) => {
    setSelectedCustomerId(id);
    const c = (customersList ?? []).find((x) => x.customerId === id);
    if (c) {
      setCustomer({ name: c.name ?? "", phone: c.phone ?? "", notes: c.notes ?? "" });
    }
  };

  return (
    <div className="max-w-7xl mx-auto grid gap-4 lg:grid-cols-[1fr_380px]">
      {/* Catalog */}
      <div className="space-y-3 min-w-0">
        <h1 className="text-2xl font-semibold">{t("orders.create")}</h1>

        <div className="flex flex-wrap gap-2">
          <Input
            placeholder={t("common.search")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 min-w-[200px]"
          />
          <Select value={activeCat} onValueChange={setActiveCat}>
            <SelectTrigger className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("common.all")}</SelectItem>
              {(cats ?? []).map((c) => (
                <SelectItem key={c.categoryId} value={c.categoryId}>
                  {i18n.language === "ar" ? c.nameAr : c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {pLoad ? (
          <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
        ) : visibleProducts.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              {t("common.empty")}
            </CardContent>
          </Card>
        ) : (
          <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-3">
            {visibleProducts.map((p) => (
              <button
                key={p.productId}
                onClick={() => addProduct(p)}
                className="text-start bg-card border border-border rounded-xl p-3 hover:border-primary hover:shadow-sm transition-all"
              >
                <div className="font-medium truncate">
                  {i18n.language === "ar" ? p.nameAr : p.name}
                </div>
                <div className="text-xs text-muted-foreground truncate">
                  {i18n.language === "ar" ? p.name : p.nameAr}
                </div>
                <div className="mt-2 text-primary font-semibold tabular-nums">
                  {formatCurrency(p.salePrice ?? p.price, currency, i18n.language)}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Cart */}
      <div className="space-y-3 lg:sticky lg:top-20 lg:self-start">
        <Card>
          <CardContent className="pt-4 space-y-3">
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant={customerMode === "existing" ? "default" : "outline"}
                className="flex-1"
                onClick={() => setCustomerMode("existing")}
              >
                {i18n.language === "ar" ? "عميل موجود" : "Existing customer"}
              </Button>
              <Button
                type="button"
                size="sm"
                variant={customerMode === "new" ? "default" : "outline"}
                className="flex-1"
                onClick={() => {
                  setCustomerMode("new");
                  setSelectedCustomerId("");
                  setCustomer({ name: "", phone: "", notes: "" });
                }}
              >
                {i18n.language === "ar" ? "عميل جديد" : "New customer"}
              </Button>
            </div>

            {customerMode === "existing" && (
              <div className="space-y-1">
                <Label className="text-xs">{t("nav.customers")}</Label>
                <Select value={selectedCustomerId} onValueChange={pickExistingCustomer}>
                  <SelectTrigger>
                    <SelectValue placeholder={i18n.language === "ar" ? "اختر عميلاً" : "Select a customer"} />
                  </SelectTrigger>
                  <SelectContent>
                    {(customersList ?? []).map((c) => (
                      <SelectItem key={c.customerId} value={c.customerId}>
                        {c.name} · {c.phone}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">{t("orders.customerName")}</Label>
                <Input
                  value={customer.name}
                  onChange={(e) => setCustomer({ ...customer, name: e.target.value })}
                  readOnly={customerMode === "existing"}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">{t("orders.customerPhone")}</Label>
                <Input
                  value={customer.phone}
                  onChange={(e) => setCustomer({ ...customer, phone: e.target.value })}
                  readOnly={customerMode === "existing"}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">{t("orders.orderTime")}</Label>
                <Input
                  type="datetime-local"
                  value={orderTime}
                  onChange={(e) => setOrderTime(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">{t("orders.deliveryTime")}</Label>
                <Input
                  type="datetime-local"
                  value={deliveryTime}
                  onChange={(e) => setDeliveryTime(e.target.value)}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4">
            <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground mb-2">
              {t("orders.items")} <Badge variant="secondary" className="ms-1">{items.length}</Badge>
            </div>
            {items.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">
                {t("orders.noItems")}
              </p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-auto">
                {items.map((it) => (
                  <div
                    key={it.productId}
                    className="flex items-center gap-2 text-sm border border-border rounded-lg p-2"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="truncate font-medium">
                        {i18n.language === "ar" ? it.productNameAr : it.productName}
                      </div>
                      <div className="text-xs text-muted-foreground tabular-nums">
                        {formatCurrency(it.unitPrice, currency, i18n.language)} × {it.quantity}
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => updateQty(it.productId, -1)}
                    >
                      <Minus className="h-3 w-3" />
                    </Button>
                    <span className="w-6 text-center tabular-nums">{it.quantity}</span>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => updateQty(it.productId, 1)}
                    >
                      <Plus className="h-3 w-3" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-destructive"
                      onClick={() =>
                        setItems((prev) => prev.filter((i) => i.productId !== it.productId))
                      }
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4 space-y-2 text-sm">
            <Row label={t("orders.subtotal")} value={formatCurrency(subTotal, currency, i18n.language)} />
            <div className="flex gap-2 items-center">
              <Label className="flex-1 text-muted-foreground">{t("orders.discount")}</Label>
              <Input
                type="number"
                value={discount}
                min={0}
                onChange={(e) => setDiscount(Number(e.target.value) || 0)}
                className="w-28 text-end"
              />
            </div>
            <div className="flex gap-2 items-center">
              <Label className="flex-1 text-muted-foreground">{t("orders.tax")}</Label>
              <Input
                type="number"
                value={tax}
                min={0}
                onChange={(e) => setTax(Number(e.target.value) || 0)}
                className="w-28 text-end"
              />
            </div>
            <Row label={t("orders.totalAmount")} value={formatCurrency(total, currency, i18n.language)} bold />
            <div className="flex gap-2 items-center">
              <Label className="flex-1 text-muted-foreground">{t("orders.paidAmount")}</Label>
              <Input
                type="number"
                value={paid}
                min={0}
                onChange={(e) => setPaid(Number(e.target.value) || 0)}
                className="w-28 text-end"
              />
            </div>
            <Row label={t("orders.remainingAmount")} value={formatCurrency(remaining, currency, i18n.language)} />
            <div className="flex gap-2 items-center">
              <Label className="flex-1 text-muted-foreground">{t("orders.paymentMethod")}</Label>
              <Select value={paymentMethod} onValueChange={(v) => setPaymentMethod(v as PaymentMethod)}>
                <SelectTrigger className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">{t("orders.method.cash")}</SelectItem>
                  <SelectItem value="card">{t("orders.method.card")}</SelectItem>
                  <SelectItem value="transfer">{t("orders.method.transfer")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Textarea
              placeholder={t("common.notes")}
              value={customer.notes}
              onChange={(e) => setCustomer({ ...customer, notes: e.target.value })}
              className="min-h-16"
            />
            <Button className="w-full" disabled={submitting} onClick={onSubmit}>
              {submitting ? t("common.saving") : t("orders.create")}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className={`flex items-center justify-between ${bold ? "font-semibold text-base pt-2 border-t border-border" : "text-muted-foreground"}`}>
      <span>{label}</span>
      <span className="tabular-nums text-foreground">{value}</span>
    </div>
  );
}
