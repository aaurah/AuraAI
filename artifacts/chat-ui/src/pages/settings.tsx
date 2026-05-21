import { useState } from "react";
import { Link } from "wouter";
import { Sidebar } from "@/components/layout/sidebar";
import { useGetOpenaiStats, getGetOpenaiStatsQueryKey } from "@workspace/api-client-react";
import { MessageSquare, Code, Brain, Sparkles, Activity, MessageCircle, Layers, Menu, ArrowLeft } from "lucide-react";

export default function Settings() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const { data: stats, isLoading } = useGetOpenaiStats({
    query: { queryKey: getGetOpenaiStatsQueryKey() },
  });

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-background text-foreground">
      {/* Desktop sidebar */}
      <div className="hidden md:flex md:flex-shrink-0 md:h-full">
        <Sidebar />
      </div>

      {/* Mobile sidebar overlay */}
      <div className="md:hidden">
        <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      </div>

      <main className="flex flex-1 flex-col overflow-hidden min-w-0">
        {/* Mobile top bar */}
        <div className="flex items-center gap-3 border-b px-4 py-3 md:hidden bg-background/80 backdrop-blur-sm flex-shrink-0">
          <button
            onClick={() => setSidebarOpen(true)}
            data-testid="button-open-sidebar-settings"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-semibold text-sm">Settings</span>
          <div className="flex-1" />
          <Link
            href="/"
            className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto p-5 md:p-8">
          <div className="mx-auto max-w-4xl space-y-6 md:space-y-8">
            <div className="hidden md:block">
              <h1 className="text-3xl font-bold tracking-tight">Settings & Usage</h1>
              <p className="text-muted-foreground mt-2">
                Manage your Aura AI preferences and view usage statistics.
              </p>
            </div>

            {/* Stats cards */}
            <div className="grid gap-4 grid-cols-1 sm:grid-cols-3">
              <div className="rounded-xl border bg-card p-5 md:p-6 shadow-sm">
                <div className="flex items-center gap-3 text-muted-foreground mb-3 md:mb-4">
                  <Layers className="h-5 w-5 text-primary flex-shrink-0" />
                  <h3 className="font-semibold text-sm">Total Conversations</h3>
                </div>
                <div className="text-3xl font-bold">
                  {isLoading ? "-" : stats?.totalConversations ?? 0}
                </div>
              </div>

              <div className="rounded-xl border bg-card p-5 md:p-6 shadow-sm">
                <div className="flex items-center gap-3 text-muted-foreground mb-3 md:mb-4">
                  <MessageCircle className="h-5 w-5 text-primary flex-shrink-0" />
                  <h3 className="font-semibold text-sm">Total Messages</h3>
                </div>
                <div className="text-3xl font-bold">
                  {isLoading ? "-" : stats?.totalMessages ?? 0}
                </div>
              </div>

              <div className="rounded-xl border bg-card p-5 md:p-6 shadow-sm">
                <div className="flex items-center gap-3 text-muted-foreground mb-3 md:mb-4">
                  <Activity className="h-5 w-5 text-primary flex-shrink-0" />
                  <h3 className="font-semibold text-sm">Messages Today</h3>
                </div>
                <div className="text-3xl font-bold">
                  {isLoading ? "-" : stats?.todayMessages ?? 0}
                </div>
              </div>
            </div>

            {/* Mode breakdown */}
            <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
              <div className="border-b px-5 md:px-6 py-4">
                <h3 className="font-semibold">Mode Breakdown</h3>
              </div>
              <div className="p-5 md:p-6">
                {isLoading ? (
                  <div className="text-sm text-muted-foreground">Loading breakdown...</div>
                ) : !stats?.modeBreakdown ||
                  Object.keys(stats.modeBreakdown).length === 0 ? (
                  <div className="text-sm text-muted-foreground">No usage data yet.</div>
                ) : (
                  <div className="space-y-4">
                    {Object.entries(stats.modeBreakdown).map(([mode, count]) => {
                      const iconMap: Record<string, React.ElementType> = {
                        chat: MessageSquare,
                        coding: Code,
                        reasoning: Brain,
                        aura: Sparkles,
                      };
                      const Icon = iconMap[mode] || MessageSquare;
                      const total = stats.totalConversations || 1;
                      const percentage = Math.round((count / total) * 100);

                      return (
                        <div key={mode} className="flex items-center gap-4">
                          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent flex-shrink-0">
                            <Icon className="h-4 w-4 text-muted-foreground" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-sm font-medium capitalize">{mode}</span>
                              <span className="text-xs text-muted-foreground">
                                {count} ({percentage}%)
                              </span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-accent">
                              <div
                                className="h-full bg-primary transition-all duration-500"
                                style={{ width: `${percentage}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* About */}
            <div className="rounded-xl border bg-card p-5 md:p-6 shadow-sm">
              <h3 className="font-semibold mb-3">About Aura AI</h3>
              <div className="space-y-2 text-sm text-muted-foreground">
                <div className="flex justify-between">
                  <span>Modes available</span>
                  <span className="text-foreground font-medium">Chat, Coding, Reasoning, Aura</span>
                </div>
                <div className="flex justify-between">
                  <span>Image analysis</span>
                  <span className="text-foreground font-medium">Supported</span>
                </div>
                <div className="flex justify-between">
                  <span>Streaming responses</span>
                  <span className="text-foreground font-medium">Enabled</span>
                </div>
              </div>
            </div>

            {/* Danger zone */}
            <div className="rounded-xl border border-destructive/20 bg-destructive/5 p-5 md:p-6">
              <h3 className="font-semibold text-destructive mb-2">Danger Zone</h3>
              <p className="text-sm text-destructive/80 mb-4">
                Permanently delete all your conversations and messages. This action cannot be undone.
              </p>
              <button
                data-testid="button-delete-all"
                className="rounded-md bg-destructive px-4 py-2.5 text-sm font-medium text-destructive-foreground hover:bg-destructive/90 transition-colors active:scale-95"
              >
                Delete All Data
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
