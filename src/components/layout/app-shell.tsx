import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  ClipboardList,
  PlusCircle,
  ChefHat,
  Utensils,
  Archive,
  Users,
  Package,
  Tags,
  Building2,
  UserCog,
  BarChart3,
  Settings as SettingsIcon,
  ScrollText,
  Globe,
  LogOut,
  Menu,
  UtensilsCrossed,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useAuth } from "@/lib/auth-context";
import { toggleLanguage } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { RoleId } from "@/lib/types";

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  roles?: RoleId[];
}

function useNavItems(): NavItem[] {
  const { t } = useTranslation();
  return [
    { to: "/dashboard", label: t("nav.dashboard"), icon: LayoutDashboard, roles: ["admin"] },
    { to: "/orders", label: t("nav.orders"), icon: ClipboardList, roles: ["admin"] },
    { to: "/orders/new", label: t("nav.newOrder"), icon: PlusCircle, roles: ["admin"] },
    { to: "/kitchen", label: t("nav.kitchen"), icon: ChefHat, roles: ["admin", "kitchenStaff"] },
    { to: "/preparation", label: t("nav.preparation"), icon: Utensils, roles: ["admin", "preparationStaff"] },
    { to: "/archive", label: t("nav.archive"), icon: Archive, roles: ["admin"] },
    { to: "/customers", label: t("nav.customers"), icon: Users, roles: ["admin"] },
    { to: "/products", label: t("nav.products"), icon: Package, roles: ["admin"] },
    { to: "/categories", label: t("nav.categories"), icon: Tags, roles: ["admin"] },
    { to: "/departments", label: t("nav.departments"), icon: Building2, roles: ["admin"] },
    { to: "/staff", label: t("nav.staff"), icon: UserCog, roles: ["admin"] },
    { to: "/reports", label: t("nav.reports"), icon: BarChart3, roles: ["admin"] },
    { to: "/settings", label: t("nav.settings"), icon: SettingsIcon, roles: ["admin"] },
    { to: "/audit-logs", label: t("nav.auditLogs"), icon: ScrollText, roles: ["admin"] },
  ];
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const items = useNavItems();
  const { profile } = useAuth();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { t, i18n } = useTranslation();

  const visible = items.filter(
    (item) => !item.roles || (profile && item.roles.includes(profile.roleId)),
  );

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 px-4 py-5 border-b border-sidebar-border">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary/70 text-primary-foreground shadow-sm">
          <UtensilsCrossed className="h-5 w-5" />
        </div>
        <div className="leading-tight">
          <div className="font-semibold">{i18n.language === "ar" ? "المنجف" : "Al Munjaf"}</div>
          <div className="text-xs text-muted-foreground">{t("app.tagline")}</div>
        </div>
      </div>
      <ScrollArea className="flex-1 px-2 py-3">
        <nav className="flex flex-col gap-0.5">
          {visible.map((item) => {
            const active =
              pathname === item.to ||
              (item.to !== "/dashboard" && pathname.startsWith(item.to + "/"));
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={onNavigate}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                  active
                    ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-sm"
                    : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </ScrollArea>
      <div className="border-t border-sidebar-border p-3 text-xs text-muted-foreground">
        {profile?.fullName} · {profile?.roleId}
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { signOut, profile } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen w-full bg-background">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-sidebar text-sidebar-foreground border-e border-sidebar-border">
        <SidebarContent />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border bg-card/80 px-3 backdrop-blur sm:px-5">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Menu">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 p-0 bg-sidebar text-sidebar-foreground">
              <SheetHeader className="sr-only">
                <SheetTitle>Navigation</SheetTitle>
              </SheetHeader>
              <SidebarContent onNavigate={() => setMobileOpen(false)} />
            </SheetContent>
          </Sheet>
          <div className="font-semibold truncate">{profile?.fullName ?? t("app.name")}</div>
          <div className="ms-auto flex items-center gap-1">
            <Button variant="ghost" size="sm" onClick={() => toggleLanguage()}>
              <Globe className="h-4 w-4 me-1" />
              {t("common.language")}
            </Button>
            <Button variant="ghost" size="icon" aria-label={t("nav.signOut")} onClick={() => signOut()}>
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </header>
        <main className="flex-1 min-w-0 p-4 sm:p-6 pb-24 lg:pb-6">{children}</main>
      </div>
    </div>
  );
}
