import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useMemo, useState } from "react";
import { Plus, Search, Pencil, Trash2, Phone, Mail, MapPin } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { appConfigQuery, customersQuery } from "@/lib/queries";
import { upsertCustomer, deleteCustomer } from "@/lib/mutations";
import { formatCurrency } from "@/lib/format";
import type { Customer } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/customers")({
  component: CustomersPage,
});

type FormState = Partial<Customer>;

function emptyForm(): FormState {
  return { name: "", phone: "", email: "", address: "", notes: "", isActive: true };
}

function CustomersPage() {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const { data: customers, isLoading } = useQuery({
    ...customersQuery(),
    placeholderData: (prev) => prev,
  });
  const { data: cfg } = useQuery(appConfigQuery());
  const currency = cfg?.general.currency ?? "SAR";

  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const saveMut = useMutation({
    mutationFn: async () => {
      if (!form.name?.trim() || !form.phone?.trim()) {
        throw new Error(t("customers.required"));
      }
      await upsertCustomer({ ...form, customerId: editingId ?? undefined });
    },
    onSuccess: () => {
      toast.success(t("common.saved"));
      qc.invalidateQueries({ queryKey: ["customers"] });
      setOpen(false);
      setForm(emptyForm());
      setEditingId(null);
    },
    onError: (e: Error) => toast.error(e.message || t("common.error")),
  });

  const delMut = useMutation({
    mutationFn: async (id: string) => deleteCustomer(id),
    onSuccess: () => {
      toast.success(t("common.saved"));
      qc.invalidateQueries({ queryKey: ["customers"] });
      setDeletingId(null);
    },
    onError: () => toast.error(t("common.error")),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = customers ?? [];
    if (!q) return list;
    return list.filter((c) =>
      [c.name, c.phone, c.email, c.address].some((v) => v?.toLowerCase().includes(q)),
    );
  }, [customers, search]);

  function startCreate() {
    setForm(emptyForm());
    setEditingId(null);
    setOpen(true);
  }

  function startEdit(c: Customer) {
    setForm({
      name: c.name,
      phone: c.phone,
      email: c.email ?? "",
      address: c.address ?? "",
      notes: c.notes ?? "",
      isActive: c.isActive,
    });
    setEditingId(c.customerId);
    setOpen(true);
  }

  return (
    <div className="space-y-4 max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold">{t("nav.customers")}</h1>
          <p className="text-sm text-muted-foreground">
            {t("customers.subtitle")}
          </p>
        </div>
        <Button onClick={startCreate}>
          <Plus className="h-4 w-4 me-1" /> {t("customers.add")}
        </Button>
      </div>

      <div className="relative">
        <Search className="absolute top-2.5 start-3 h-4 w-4 text-muted-foreground" />
        <Input
          className="ps-9"
          placeholder={t("common.search")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {isLoading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            {t("common.empty")}
          </CardContent>
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((c) => (
            <Card key={c.customerId} className="overflow-hidden">
              <CardContent className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{c.name}</div>
                    <div className="flex items-center gap-1 text-sm text-muted-foreground">
                      <Phone className="h-3.5 w-3.5 shrink-0" />
                      <span dir="ltr">{c.phone}</span>
                    </div>
                  </div>
                  <Badge variant={c.isActive ? "secondary" : "outline"}>
                    {c.isActive ? t("common.active") : t("common.inactive")}
                  </Badge>
                </div>
                {c.email && (
                  <div className="flex items-center gap-1 text-xs text-muted-foreground truncate">
                    <Mail className="h-3 w-3 shrink-0" />
                    <span className="truncate">{c.email}</span>
                  </div>
                )}
                {c.address && (
                  <div className="flex items-start gap-1 text-xs text-muted-foreground">
                    <MapPin className="h-3 w-3 mt-0.5 shrink-0" />
                    <span className="line-clamp-2">{c.address}</span>
                  </div>
                )}
                <div className="flex items-center justify-between text-xs">
                  <div>
                    <div className="text-muted-foreground">{t("customers.orders")}</div>
                    <div className="font-semibold">{c.totalOrders ?? 0}</div>
                  </div>
                  <div className="text-end">
                    <div className="text-muted-foreground">{t("customers.spent")}</div>
                    <div className="font-semibold">
                      {formatCurrency(c.totalSpent ?? 0, currency, i18n.language)}
                    </div>
                  </div>
                </div>
                <div className="flex gap-2 pt-1">
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1"
                    onClick={() => startEdit(c)}
                  >
                    <Pencil className="h-3.5 w-3.5 me-1" /> {t("common.edit")}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive"
                    onClick={() => setDeletingId(c.customerId)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingId ? t("customers.edit") : t("customers.add")}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>{t("common.name")} *</Label>
              <Input
                value={form.name ?? ""}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <Label>{t("common.phone")} *</Label>
              <Input
                value={form.phone ?? ""}
                dir="ltr"
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <Label>{t("customers.email")}</Label>
              <Input
                type="email"
                value={form.email ?? ""}
                dir="ltr"
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <Label>{t("customers.address")}</Label>
              <Textarea
                rows={2}
                value={form.address ?? ""}
                onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <Label>{t("common.notes")}</Label>
              <Textarea
                rows={2}
                value={form.notes ?? ""}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button onClick={() => saveMut.mutate()} disabled={saveMut.isPending}>
              {saveMut.isPending ? t("common.saving") : t("common.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deletingId} onOpenChange={(o) => !o && setDeletingId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("customers.deleteTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("customers.deleteDesc")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingId && delMut.mutate(deletingId)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {t("common.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
