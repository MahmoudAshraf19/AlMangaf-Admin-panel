import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useState } from "react";
import { toast } from "sonner";
import { Plus, Pencil, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { categoriesQuery, productsQuery } from "@/lib/queries";
import { upsertProduct, deleteProduct } from "@/lib/mutations";
import { compressAndUploadImage } from "@/lib/upload";
import { formatCurrency } from "@/lib/format";
import type { Product } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/products")({
  component: ProductsPage,
});

function ProductsPage() {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const { data: products, isLoading } = useQuery(productsQuery());
  const { data: cats } = useQuery(categoriesQuery());
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Partial<Product> | null>(null);
  const [uploading, setUploading] = useState(false);

  const save = async () => {
    if (!editing?.name || !editing?.nameAr || !editing.categoryId) {
      toast.error("Missing required fields");
      return;
    }
    try {
      await upsertProduct({
        ...editing,
        price: Number(editing.price) || 0,
        salePrice: editing.salePrice ? Number(editing.salePrice) : undefined,
        costPrice: editing.costPrice ? Number(editing.costPrice) : undefined,
        departmentId: editing.departmentId ?? "kitchen",
        type: editing.type ?? "Food",
      });
      toast.success(t("common.saved"));
      setOpen(false);
      setEditing(null);
      qc.invalidateQueries({ queryKey: ["products"] });
    } catch (e) {
      console.error(e);
      toast.error(t("common.error"));
    }
  };

  const upload = async (file: File) => {
    setUploading(true);
    try {
      const url = await compressAndUploadImage(
        file,
        `products/${Date.now()}_${file.name.replace(/[^a-z0-9.]/gi, "_")}`,
      );
      setEditing((prev) => ({ ...prev, imageUrl: url }));
    } catch (e) {
      console.error(e);
      toast.error("Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this product?")) return;
    await deleteProduct(id);
    qc.invalidateQueries({ queryKey: ["products"] });
  };

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{t("products.title")}</h1>
        <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setEditing(null); }}>
          <DialogTrigger asChild>
            <Button onClick={() => setEditing({ isActive: true, isAvailable: true })}>
              <Plus className="h-4 w-4 me-1" /> {t("common.create")}
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{editing?.productId ? t("common.edit") : t("common.create")}</DialogTitle>
            </DialogHeader>
            <div className="grid sm:grid-cols-2 gap-3">
              <Field label={t("products.name")}>
                <Input value={editing?.name ?? ""} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
              </Field>
              <Field label={t("products.nameAr")}>
                <Input value={editing?.nameAr ?? ""} onChange={(e) => setEditing({ ...editing, nameAr: e.target.value })} />
              </Field>
              <Field label={t("products.category")}>
                <Select value={editing?.categoryId ?? ""} onValueChange={(v) => setEditing({ ...editing, categoryId: v })}>
                  <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                  <SelectContent>
                    {(cats ?? []).map((c) => (
                      <SelectItem key={c.categoryId} value={c.categoryId}>
                        {i18n.language === "ar" ? c.nameAr : c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label={t("common.department")}>
                <Select value={editing?.departmentId ?? "kitchen"} onValueChange={(v) => setEditing({ ...editing, departmentId: v as Product["departmentId"] })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="kitchen">Kitchen</SelectItem>
                    <SelectItem value="preparation">Preparation</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field label={t("products.price")}>
                <Input type="number" value={editing?.price ?? 0} onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) })} />
              </Field>
              <Field label={t("products.salePrice")}>
                <Input type="number" value={editing?.salePrice ?? ""} onChange={(e) => setEditing({ ...editing, salePrice: Number(e.target.value) })} />
              </Field>
              <Field label={t("products.costPrice")}>
                <Input type="number" value={editing?.costPrice ?? ""} onChange={(e) => setEditing({ ...editing, costPrice: Number(e.target.value) })} />
              </Field>
              <Field label={t("products.prepTime")}>
                <Input type="number" value={editing?.preparationTimeMinutes ?? ""} onChange={(e) => setEditing({ ...editing, preparationTimeMinutes: Number(e.target.value) })} />
              </Field>
              <div className="sm:col-span-2 space-y-1">
                <Label>{t("products.image")}</Label>
                <div className="flex items-center gap-3">
                  {editing?.imageUrl && (
                    <img src={editing.imageUrl} alt="" className="h-16 w-16 rounded-md object-cover border border-border" />
                  )}
                  <Input
                    type="file"
                    accept="image/*"
                    disabled={uploading}
                    onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
                  />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Switch checked={editing?.isActive ?? true} onCheckedChange={(v) => setEditing({ ...editing, isActive: v })} />
                <Label>{t("common.active")}</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch checked={editing?.isAvailable ?? true} onCheckedChange={(v) => setEditing({ ...editing, isAvailable: v })} />
                <Label>{t("products.available")}</Label>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>{t("common.cancel")}</Button>
              <Button onClick={save}>{t("common.save")}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardContent className="pt-4">
          {isLoading ? (
            <div className="text-muted-foreground">{t("common.loading")}</div>
          ) : (products ?? []).length === 0 ? (
            <div className="py-10 text-center text-muted-foreground">{t("common.empty")}</div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {(products ?? []).map((p) => (
                <div key={p.productId} className="border border-border rounded-lg p-3 flex gap-3">
                  {p.imageUrl ? (
                    <img src={p.imageUrl} alt="" className="h-16 w-16 rounded-md object-cover" />
                  ) : (
                    <div className="h-16 w-16 rounded-md bg-secondary" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="font-medium truncate">{i18n.language === "ar" ? p.nameAr : p.name}</div>
                    <div className="text-xs text-muted-foreground truncate">{i18n.language === "ar" ? p.name : p.nameAr}</div>
                    <div className="mt-1 text-primary font-semibold tabular-nums text-sm">
                      {formatCurrency(p.salePrice ?? p.price, "SAR", i18n.language)}
                    </div>
                    <div className="flex gap-1 mt-1">
                      {!p.isActive && <Badge variant="secondary">{t("common.inactive")}</Badge>}
                      {!p.isAvailable && <Badge variant="outline">!{t("products.available")}</Badge>}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1">
                    <Button variant="ghost" size="icon" onClick={() => { setEditing(p); setOpen(true); }}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="text-destructive" onClick={() => remove(p.productId)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <Label>{label}</Label>
      {children}
    </div>
  );
}
