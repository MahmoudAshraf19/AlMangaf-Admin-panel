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
import { Badge } from "@/components/ui/badge";
import { categoriesQuery } from "@/lib/queries";
import { upsertCategory, deleteCategory } from "@/lib/mutations";
import type { Category } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/categories")({
  component: CategoriesPage,
});

function CategoriesPage() {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const { data: cats, isLoading } = useQuery(categoriesQuery());
  const [editing, setEditing] = useState<Partial<Category> | null>(null);
  const [open, setOpen] = useState(false);

  const save = async () => {
    if (!editing?.name || !editing?.nameAr) {
      toast.error("Name and Arabic name required");
      return;
    }
    try {
      await upsertCategory(editing);
      toast.success(t("common.saved"));
      setOpen(false);
      setEditing(null);
      qc.invalidateQueries({ queryKey: ["categories"] });
    } catch (e) {
      console.error(e);
      toast.error(t("common.error"));
    }
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this category?")) return;
    try {
      await deleteCategory(id);
      qc.invalidateQueries({ queryKey: ["categories"] });
    } catch (e) {
      console.error(e);
      toast.error(t("common.error"));
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{t("categories.title")}</h1>
        <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setEditing(null); }}>
          <DialogTrigger asChild>
            <Button onClick={() => setEditing({ isActive: true })}>
              <Plus className="h-4 w-4 me-1" /> {t("common.create")}
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editing?.categoryId ? t("common.edit") : t("common.create")}</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <div className="space-y-1">
                <Label>Name (EN)</Label>
                <Input
                  value={editing?.name ?? ""}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>الاسم (AR)</Label>
                <Input
                  value={editing?.nameAr ?? ""}
                  onChange={(e) => setEditing({ ...editing, nameAr: e.target.value })}
                />
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  checked={editing?.isActive ?? true}
                  onCheckedChange={(v) => setEditing({ ...editing, isActive: v })}
                />
                <Label>{t("common.active")}</Label>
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
          ) : (cats ?? []).length === 0 ? (
            <div className="py-10 text-center text-muted-foreground">{t("common.empty")}</div>
          ) : (
            <div className="divide-y divide-border">
              {(cats ?? []).map((c) => (
                <div key={c.categoryId} className="flex items-center justify-between py-3">
                  <div>
                    <div className="font-medium">{i18n.language === "ar" ? c.nameAr : c.name}</div>
                    <div className="text-xs text-muted-foreground">{i18n.language === "ar" ? c.name : c.nameAr}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    {c.isActive ? <Badge variant="outline">{t("common.active")}</Badge> : <Badge variant="secondary">{t("common.inactive")}</Badge>}
                    <Button variant="ghost" size="icon" onClick={() => { setEditing(c); setOpen(true); }}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="text-destructive" onClick={() => remove(c.categoryId)}>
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
