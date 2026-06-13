import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { appConfigQuery } from "@/lib/queries";
import { updateAppConfig } from "@/lib/mutations";
import type { AppConfig } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { data: cfg } = useQuery(appConfigQuery());
  const [draft, setDraft] = useState<AppConfig | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (cfg && !draft) setDraft(cfg);
  }, [cfg, draft]);

  if (!draft) return <div className="text-muted-foreground">{t("common.loading")}</div>;

  const save = async () => {
    setSaving(true);
    try {
      await updateAppConfig(draft);
      toast.success(t("common.saved"));
      qc.invalidateQueries({ queryKey: ["appConfig"] });
    } catch (e) {
      console.error(e);
      toast.error(t("common.error"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <h1 className="text-2xl font-semibold">{t("nav.settings")}</h1>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Branding</CardTitle>
        </CardHeader>
        <CardContent className="grid sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label>App name (EN)</Label>
            <Input
              value={draft.branding.appName}
              onChange={(e) =>
                setDraft({ ...draft, branding: { ...draft.branding, appName: e.target.value } })
              }
            />
          </div>
          <div className="space-y-1">
            <Label>App name (AR)</Label>
            <Input
              value={draft.branding.appNameAr}
              onChange={(e) =>
                setDraft({ ...draft, branding: { ...draft.branding, appNameAr: e.target.value } })
              }
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label>Logo URL</Label>
            <Input
              value={draft.branding.logoUrl}
              onChange={(e) =>
                setDraft({ ...draft, branding: { ...draft.branding, logoUrl: e.target.value } })
              }
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Order flow</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1">
            <Label>Show order in kitchen N hours before delivery</Label>
            <Input
              type="number"
              value={draft.orderFlow.showOrderBeforeDeliveryHours}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  orderFlow: {
                    ...draft.orderFlow,
                    showOrderBeforeDeliveryHours: Number(e.target.value) || 0,
                  },
                })
              }
            />
          </div>
          <div className="space-y-1">
            <Label>Auto-archive delivered orders after (hours)</Label>
            <Input
              type="number"
              value={draft.orderFlow.archiveAfterHours}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  orderFlow: { ...draft.orderFlow, archiveAfterHours: Number(e.target.value) || 0 },
                })
              }
            />
          </div>
          <div className="flex items-center gap-2">
            <Switch
              checked={draft.orderFlow.autoArchiveDeliveredOrders}
              onCheckedChange={(v) =>
                setDraft({
                  ...draft,
                  orderFlow: { ...draft.orderFlow, autoArchiveDeliveredOrders: v },
                })
              }
            />
            <Label>Auto-archive on delivery</Label>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">General</CardTitle>
        </CardHeader>
        <CardContent className="grid sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label>Currency</Label>
            <Input
              value={draft.general.currency}
              onChange={(e) =>
                setDraft({ ...draft, general: { ...draft.general, currency: e.target.value } })
              }
            />
          </div>
          <div className="space-y-1">
            <Label>Timezone</Label>
            <Input
              value={draft.general.timezone}
              onChange={(e) =>
                setDraft({ ...draft, general: { ...draft.general, timezone: e.target.value } })
              }
            />
          </div>
          {[
            ["enableNotifications", "Notifications"],
            ["enableWhatsAppSharing", "WhatsApp sharing"],
            ["enablePdfInvoices", "PDF invoices"],
            ["enablePrinting", "Printing"],
          ].map(([key, label]) => (
            <div className="flex items-center gap-2" key={key}>
              <Switch
                checked={(draft.general as unknown as Record<string, boolean>)[key]}
                onCheckedChange={(v) =>
                  setDraft({
                    ...draft,
                    general: { ...draft.general, [key]: v } as AppConfig["general"],
                  })
                }
              />
              <Label>{label}</Label>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={save} disabled={saving}>
          {saving ? t("common.saving") : t("common.save")}
        </Button>
      </div>
    </div>
  );
}
