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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { usersQuery, rolesQuery, departmentsQuery } from "@/lib/queries";
import { upsertUser, deleteUser } from "@/lib/mutations";
import type { UserProfile } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/staff")({
  component: Page,
});

function Page() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { data: users, isLoading } = useQuery(usersQuery());
  const { data: roles } = useQuery(rolesQuery());
  const { data: departments } = useQuery(departmentsQuery());
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Partial<UserProfile> | null>(null);

  const save = async () => {
    if (!editing?.fullName || !editing?.roleId) {
      toast.error("Missing required fields");
      return;
    }
    try {
      await upsertUser({
        ...editing,
        email: editing.email ?? "",
        phone: editing.phone ?? "",
        departmentId: editing.departmentId ?? null,
        isActive: editing.isActive ?? true,
      });
      toast.success(t("common.saved"));
      setOpen(false);
      setEditing(null);
      qc.invalidateQueries({ queryKey: ["users"] });
    } catch (e) {
      console.error(e);
      toast.error(t("common.error"));
    }
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this user?")) return;
    await deleteUser(id);
    qc.invalidateQueries({ queryKey: ["users"] });
  };

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{t("nav.staff")}</h1>
        <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setEditing(null); }}>
          <DialogTrigger asChild>
            <Button onClick={() => setEditing({ isActive: true, departmentId: null })}>
              <Plus className="h-4 w-4 me-1" /> {t("common.create")}
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{editing?.userId ? t("common.edit") : t("common.create")}</DialogTitle>
            </DialogHeader>
            <div className="grid sm:grid-cols-2 gap-3">
              <Field label={t("common.name")}>
                <Input value={editing?.fullName ?? ""} onChange={(e) => setEditing({ ...editing, fullName: e.target.value })} />
              </Field>
              <Field label="Email">
                <Input type="email" value={editing?.email ?? ""} onChange={(e) => setEditing({ ...editing, email: e.target.value })} />
              </Field>
              <Field label="Phone">
                <Input value={editing?.phone ?? ""} onChange={(e) => setEditing({ ...editing, phone: e.target.value })} />
              </Field>
              <Field label="Role">
                <Select value={editing?.roleId ?? ""} onValueChange={(v) => setEditing({ ...editing, roleId: v as any })}>
                  <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                  <SelectContent>
                    {(roles ?? []).map((r) => (
                      <SelectItem key={r.roleId} value={r.roleId}>{r.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Department">
                <Select value={editing?.departmentId ?? ""} onValueChange={(v) => setEditing({ ...editing, departmentId: v as any || null })}>
                  <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">None</SelectItem>
                    {(departments ?? []).map((d) => (
                      <SelectItem key={d.departmentId} value={d.departmentId}>{d.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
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
          <CardTitle>Staff Members</CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          {isLoading ? (
            <div className="text-muted-foreground">{t("common.loading")}</div>
          ) : (users ?? []).length === 0 ? (
            <div className="py-10 text-center text-muted-foreground">{t("common.empty")}</div>
          ) : (
            <div className="divide-y divide-border">
              {(users ?? []).map((u) => (
                <div key={u.userId} className="flex items-center justify-between py-3">
                  <div>
                    <div className="font-medium">{u.fullName}</div>
                    <div className="text-xs text-muted-foreground">{u.email}</div>
                    {u.phone && <div className="text-xs text-muted-foreground">{u.phone}</div>}
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary">{u.roleId}</Badge>
                    {u.departmentId && <Badge variant="outline">{u.departmentId}</Badge>}
                    {u.isActive ? <Badge>{t("common.active")}</Badge> : <Badge variant="secondary">{t("common.inactive")}</Badge>}
                    <div className="flex gap-1 ml-2">
                      <Button variant="ghost" size="icon" onClick={() => { setEditing(u); setOpen(true); }}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="text-destructive" onClick={() => remove(u.userId)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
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
