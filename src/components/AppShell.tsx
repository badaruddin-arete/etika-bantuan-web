import { Link, useHydrated, useRouterState } from "@tanstack/react-router";
import { ClipboardCheck, Scale, History } from "lucide-react";
import type { ReactNode } from "react";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarTrigger, useSidebar,
} from "@/components/ui/sidebar";
import { Switch } from "@/components/ui/switch";
import { useAudit } from "@/lib/audit";
import { periksaKebijakan } from "@/lib/mesin";
import { useMode } from "@/lib/mode";

const items = [
  { title: "Audit Batch", url: "/", icon: ClipboardCheck },
  { title: "Perbandingan Etika", url: "/perbandingan", icon: Scale },
  { title: "Riwayat Audit", url: "/riwayat", icon: History },
] as const;

function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const path = useRouterState({ select: (r) => r.location.pathname });
  // Cangkang SPA diprarender pada "/"; penanda menu aktif baru dipasang setelah
  // hidrasi agar tidak tertinggal pada rute yang dibuka langsung.
  const terhidrasi = useHydrated();
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border px-3 py-4">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-sm bg-kant font-serif text-sm text-background">
            EB
          </div>
          {!collapsed && (
            <div className="leading-tight">
              <div className="font-serif text-base">Etika Bantuan</div>
              <div className="text-[11px] text-muted-foreground">Audit tata kelola</div>
            </div>
          )}
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Navigasi</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((it) => (
                <SidebarMenuItem key={it.url}>
                  <SidebarMenuButton
                    asChild
                    isActive={terhidrasi && path === it.url}
                    tooltip={it.title}
                    className="data-[active=true]:bg-primary data-[active=true]:text-primary-foreground data-[active=true]:hover:bg-primary data-[active=true]:hover:text-primary-foreground"
                  >
                    <Link to={it.url}>
                      <it.icon className="h-4 w-4" />
                      <span>{it.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}

function ConnectionChip() {
  const { mode, setMode, health } = useMode();
  const { kebijakanAktif } = useAudit();
  const live = mode === "live";
  // Pil berwarna merah bila server tidak terjangkau atau pagar etika dilanggar.
  const dilanggar = !!kebijakanAktif && periksaKebijakan(kebijakanAktif) !== null;
  const tone =
    dilanggar || (live && health === "down")
      ? "border-bad bg-bad-tint text-bad"
      : live && health !== "ok"
        ? "border-kant bg-background text-kant"
        : "border-kant-garis bg-kant-tint text-kant";
  const label = !live
    ? "Simulasi Klien · Deterministik"
    : health === "down"
      ? "Live · Server tidak terjangkau"
      : health === "ok"
        ? "Live · Terhubung"
        : "Live · Memeriksa…";
  return (
    <div className="flex min-w-0 items-center gap-2 sm:gap-3">
      <span
        role="status"
        title={dilanggar ? "Pagar etika dilanggar" : undefined}
        className={`inline-flex min-w-0 items-center rounded-sm border px-2 py-0.5 text-xs ${tone}`}
      >
        {label}
      </span>
      <label className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
        <span>
          Live (butuh
          <br className="sm:hidden" /> server lokal)
        </span>
        <Switch
          checked={live}
          onCheckedChange={(v) => setMode(v ? "live" : "demo")}
          aria-label="Live (butuh server lokal)"
        />
      </label>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { notice } = useMode();
  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full">
        <AppSidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="grid min-h-12 grid-cols-[auto_minmax(0,1fr)] items-center gap-2 border-b px-3 py-2">
            <SidebarTrigger />
            <div className="flex min-w-0 justify-end"><ConnectionChip /></div>
          </header>
          <main className="min-w-0 flex-1 px-4 py-8 sm:px-6">
            {notice && <p role="status" className="mx-auto mb-6 max-w-6xl rounded-sm border border-bad p-3 text-sm text-bad">{notice}</p>}
            {children}
          </main>
          <footer className="border-t px-6 py-4 text-xs text-muted-foreground">
            Prototipe edukasi. Parameter kebijakan bersifat ilustratif dan data bersifat fiktif. Kode: MIT; desain, diagram, dan dokumentasi: CC BY 4.0.
          </footer>
        </div>
      </div>
    </SidebarProvider>
  );
}
