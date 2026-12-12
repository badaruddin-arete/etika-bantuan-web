import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import type { ReactNode } from "react";

import appCss from "../styles.css?url";
import { AuditProvider } from "../lib/audit";
import { ModeProvider } from "../lib/mode";
import { AppShell } from "../components/AppShell";

const KELAS_TOMBOL =
  "inline-flex items-center justify-center rounded-sm border border-foreground px-4 py-2 text-sm font-medium hover:bg-card";

function TidakDitemukan() {
  return (
    <div className="mx-auto max-w-md py-12 text-center">
      <h1 className="num text-6xl font-bold">404</h1>
      <h2 className="mt-4 text-xl font-semibold">Halaman tidak ditemukan</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Alamat yang dituju tidak tersedia atau sudah dipindahkan.
      </p>
      <Link to="/" className={`${KELAS_TOMBOL} mt-6`}>
        Ke halaman utama
      </Link>
    </div>
  );
}

/** Batas galat tingkat akar; galat hanya dicatat pada konsol peramban. */
function BatasGalat({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  return (
    <div role="alert" className="mx-auto max-w-md px-4 py-12 text-center">
      <h1 className="text-xl font-semibold tracking-tight">Halaman gagal dimuat</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Terjadi galat saat menampilkan halaman. Muat ulang atau kembali ke halaman utama.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <button
          onClick={() => {
            void router.invalidate();
            reset();
          }}
          className={KELAS_TOMBOL}
        >
          Coba lagi
        </button>
        <Link to="/" className={KELAS_TOMBOL}>
          Ke halaman utama
        </Link>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Etika Bantuan" },
      { name: "description", content: "Dasbor audit tata kelola seleksi bantuan sosial." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Source+Serif+4:opsz,wght@8..60,400;8..60,500;8..60,600&display=swap",
      },
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: `${import.meta.env.BASE_URL}favicon.svg`, type: "image/svg+xml" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: TidakDitemukan,
  errorComponent: BatasGalat,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <ModeProvider>
        <AuditProvider>
          <AppShell>
            <Outlet />
          </AppShell>
        </AuditProvider>
      </ModeProvider>
    </QueryClientProvider>
  );
}
