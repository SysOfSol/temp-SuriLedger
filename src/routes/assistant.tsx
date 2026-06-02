import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { AIAssistant } from "@/components/AIAssistant";
import { useT } from "@/lib/i18n";
import { useLedger } from "@/lib/store";
import { Sparkles } from "lucide-react";

export const Route = createFileRoute("/assistant")({ component: Assistant });

function Assistant() {
  const t = useT();
  const { settings } = useLedger();

  // Tier check using the existing checkAccess logic
  const canAccessAI = settings.masterMode || (settings.tier && ['plus', 'growth', 'corporate'].includes(settings.tier));

  if (!canAccessAI) {
    return (
      <AppShell>
        <div className="rounded-3xl bg-card border border-border p-8 text-center">
          <Sparkles className="size-8 mx-auto text-brand" />
          <h2 className="font-display font-bold mt-3">AI Gids</h2>
          <p className="text-sm text-muted-foreground mt-2">
            Upgrade naar Plus, Growth of Corporate om de AI Gids te gebruiken.
          </p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <h1 className="font-display text-2xl font-bold mb-4 flex items-center gap-2">
        <Sparkles className="size-6 text-brand" /> {t("nav.assistant")}
      </h1>
      <div className="relative min-h-[60vh]">
        <AIAssistant />
      </div>
    </AppShell>
  );
}
