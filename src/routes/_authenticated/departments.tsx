import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useState } from "react";
import { toast } from "sonner";
import { Plus, Pencil, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { departmentsQuery } from "@/lib/queries";
import { upsertDepartment, deleteDepartment } from "@/lib/mutations";
import type { Department } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/departments")({
  component: Page,
});

function Page() {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const { data: departments, isLoading } = useQuery(departmentsQuery());
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Partial<Department> | null>(null);

  const save = async () => {
    if (!editing?.name || !editing?.accessCode) {
      toast.error("Missing required fields");
      return;
    }
    try {
      await upsertDepartment({
        ...editing,
        allowedStatuses: editing.allowedStatuses ?? [],
        nextStatus: editing.nextStatus ?? "pending",
      });
      toast.success(t("common.saved"));
      setOpen(false);
      setEditing(null);
      qc.invalidateQueries({ queryKey: ["departments"] });
    } catch (e) {
      console.error(e);
      toast.error(t("common.error"));
    }
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this department?")) return;
    await deleteDepartment(id);
    qc.invalidateQueries({ queryKey: ["departments"] });
  };

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{t("nav.departments")}</h1>
        <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setEditing(null); }}>
          <DialogTrigger asChild>
            <Button onClick={() => setEditing({ isActive: true, allowedStatuses: [], nextStatus: "pending" as any })}>
              <Plus className="h-4 w-4 me-1" /> {t("common.create")}
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{editing?.departmentId ? t("common.edit") : t("common.create")}</DialogTitle>
            </DialogHeader>
            <div className="grid sm:grid-cols-2 gap-3">
              <Field label={t("common.name")}>
                <Input value={editing?.name ?? ""} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
              </Field>
              <Field label="Display Name (Arabic)">
                <Input value={editing?.displayName ?? ""} onChange={(e) => setEditing({ ...editing, displayName: e.target.value })} />
              </Field>
              <Field label="Access Code">
                <Input type="text" value={editing?.accessCode ?? ""} onChange={(e) => setEditing({ ...editing, accessCode: e.target.value })} />
              </Field>
              <Field label="Image URL">
                <Input value={editing?.image ?? ""} onChange={(e) => setEditing({ ...editing, image: e.target.value })} />
              </Field>
              <div className="flex items-center gap-2">
                <Switch checked={editing?.isActive ?? true} onCheckedChange={(v) => setEditing({ ...editing, isActive: v })} />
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
        <CardHeader>
          <CardTitle>Departments</CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          {isLoading ? (
            <div className="text-muted-foreground">{t("common.loading")}</div>
          ) : (departments ?? []).length === 0 ? (
            <div className="py-10 text-center text-muted-foreground">{t("common.empty")}</div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {(departments ?? []).map((d) => (
                <div key={d.departmentId} className="border border-border rounded-lg p-3 flex gap-3">
                  {d.image ? (
                    <img src={d.image} alt="" className="h-16 w-16 rounded-md object-cover" />
                  ) : (
                    <div className="h-16 w-16 rounded-md bg-secondary" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="font-medium truncate">{d.name}</div>
                    {d.displayName && <div className="text-xs text-muted-foreground truncate">{d.displayName}</div>}
                    <div className="mt-1 text-xs text-muted-foreground">Code: {d.accessCode}</div>
                    {!d.isActive && <Badge variant="secondary" className="mt-1">{t("common.inactive")}</Badge>}
                  </div>
                  <div className="flex flex-col gap-1">
                    <Button variant="ghost" size="icon" onClick={() => { setEditing(d); setOpen(true); }}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="text-destructive" onClick={() => remove(d.departmentId)}>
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
