import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AIAssistant } from "@/components/AIAssistant";
import { SecurityProvider, useSecurityContext } from "@/components/SecurityProvider";
import { useLedger } from "@/lib/store";
import { runMigration, hasPendingMigration } from "@/lib/db-migration";
import { Shield } from "lucide-react";

import appCss from "../styles.css?url";

// ─── Not Found ────────────────────────────────────────────────────────────────

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {error.message || "Something went wrong on our end. You can try refreshing or head back home."}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => { router.invalidate(); reset(); }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

// ─── Route definition ─────────────────────────────────────────────────────────

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "SuriLedger — Slim financieel overzicht voor Suriname" },
      {
        name: "description",
        content:
          "SuriLedger: persoonlijke en zakelijke administratie voor de Surinaamse markt — cash, digitaal, BTW en AI-gids.",
      },
      { property: "og:title", content: "SuriLedger" },
      {
        property: "og:description",
        content: "Slim grootboek voor cash en digitaal geld in Suriname.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: "/manifest.json" },
      { rel: "apple-touch-icon", href: "/icons/icon-192x192.png" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;600;700;800&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500;600&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

// ─── Shell ────────────────────────────────────────────────────────────────────

function RootShell({ children }: { children: React.ReactNode }) {
  const { settings } = useLedger();

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", settings.theme || "default");
  }, [settings.theme]);

  return (
    <html lang="en">
      <head>
        <HeadContent />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="SuriLedger" />
        <meta name="mobile-web-app-capable" content="yes" />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

// ─── Migration overlay ────────────────────────────────────────────────────────

/**
 * Shown briefly while existing plain-text data is being encrypted.
 * Only appears on the very first unlock after the security update.
 */
function MigrationOverlay({ progress }: { progress: string }) {
  return (
    <div className="fixed inset-0 z-[9998] flex items-center justify-center bg-background/95 backdrop-blur-sm">
      <div className="max-w-xs w-full px-6 text-center">
        <div className="mb-4 flex justify-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
            <Shield className="h-7 w-7 text-primary animate-pulse" />
          </div>
        </div>
        <h2 className="text-lg font-semibold text-foreground">Data beveiligen…</h2>
        <p className="mt-1 text-sm text-muted-foreground">{progress}</p>
        <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-primary animate-[shimmer_1.5s_ease-in-out_infinite]" style={{ width: "60%" }} />
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Dit gebeurt eenmalig. Sluit de app niet af.
        </p>
      </div>
    </div>
  );
}

// ─── Secure app inner (only rendered when unlocked) ───────────────────────────

function SecureAppInner() {
  const { securityState } = useSecurityContext();
  const { init, initialized, settings } = useLedger();
  const router = useRouter();
  const { queryClient } = Route.useRouteContext();

  const [migrating, setMigrating] = useState(false);
  const [migrationProgress, setMigrationProgress] = useState("Bezig met versleutelen…");

  // Only run app logic when unlocked
  useEffect(() => {
    if (securityState !== "unlocked") return;

    (async () => {
      // 1. Check for and run pending migration before init
      const pending = await hasPendingMigration();
      if (pending) {
        setMigrating(true);
        setMigrationProgress("Bestaande data versleutelen…");
        try {
          const result = await runMigration();
          setMigrationProgress(
            `${result.migratedCount} records versleuteld. Even geduld…`,
          );
          // Brief pause so the user can see the success state
          await new Promise((r) => setTimeout(r, 800));
        } catch (err) {
          console.error("[Root] Migration failed:", err);
        } finally {
          setMigrating(false);
        }
      }

      // 2. Normal initialisation
      await init();
    })();
  }, [securityState, init]);

  useEffect(() => {
    if (
      initialized &&
      !settings.hasCompletedOnboarding &&
      window.location.pathname !== "/onboarding"
    ) {
      router.navigate({ to: "/onboarding" });
    }
  }, [initialized, settings.hasCompletedOnboarding, router]);

  if (securityState !== "unlocked") return null;

  if (migrating) {
    return <MigrationOverlay progress={migrationProgress} />;
  }

  if (!initialized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="size-8 border-2 border-brand border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <Outlet />
      <AIAssistant />
    </QueryClientProvider>
  );
}

// ─── Root component ───────────────────────────────────────────────────────────

function RootComponent() {
  return (
    <SecurityProvider>
      <SecureAppInner />
    </SecurityProvider>
  );
}
