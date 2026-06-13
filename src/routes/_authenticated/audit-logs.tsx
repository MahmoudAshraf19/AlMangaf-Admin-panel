import { createFileRoute } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Card, CardContent } from "@/components/ui/card";

export const Route = createFileRoute("/_authenticated/audit-logs")({
  component: () => {
    const { t } = useTranslation();
    return (
      <div className="max-w-5xl mx-auto space-y-4">
        <h1 className="text-2xl font-semibold">{t("nav.auditLogs")}</h1>
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            Audit log viewer — coming soon. Events are being written to auditLogs collection.
          </CardContent>
        </Card>
      </div>
    );
  },
});
