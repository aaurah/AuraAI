import { Sidebar } from "@/components/layout/sidebar";
import { useGetOpenaiStats, getGetOpenaiStatsQueryKey } from "@workspace/api-client-react";
import { MessageSquare, Code, Brain, Sparkles, Activity, MessageCircle, Layers } from "lucide-react";

export default function Settings() {
  const { data: stats, isLoading } = useGetOpenaiStats({
    query: { queryKey: getGetOpenaiStatsQueryKey() }
  });

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-background text-foreground">
      <Sidebar />
      
      <main className="flex-1 overflow-y-auto p-8">
        <div className="mx-auto max-w-4xl space-y-8">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Settings & Usage</h1>
            <p className="text-muted-foreground mt-2">Manage your Aura AI preferences and view usage statistics.</p>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            <div className="rounded-xl border bg-card p-6 shadow-sm">
              <div className="flex items-center gap-3 text-muted-foreground mb-4">
                <Layers className="h-5 w-5 text-primary" />
                <h3 className="font-semibold text-sm">Total Conversations</h3>
              </div>
              <div className="text-3xl font-bold">
                {isLoading ? "-" : stats?.totalConversations || 0}
              </div>
            </div>
            
            <div className="rounded-xl border bg-card p-6 shadow-sm">
              <div className="flex items-center gap-3 text-muted-foreground mb-4">
                <MessageCircle className="h-5 w-5 text-primary" />
                <h3 className="font-semibold text-sm">Total Messages</h3>
              </div>
              <div className="text-3xl font-bold">
                {isLoading ? "-" : stats?.totalMessages || 0}
              </div>
            </div>
            
            <div className="rounded-xl border bg-card p-6 shadow-sm">
              <div className="flex items-center gap-3 text-muted-foreground mb-4">
                <Activity className="h-5 w-5 text-primary" />
                <h3 className="font-semibold text-sm">Messages Today</h3>
              </div>
              <div className="text-3xl font-bold">
                {isLoading ? "-" : stats?.todayMessages || 0}
              </div>
            </div>
          </div>

          <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
            <div className="border-b px-6 py-4">
              <h3 className="font-semibold">Mode Breakdown</h3>
            </div>
            <div className="p-6">
              {isLoading ? (
                <div className="text-sm text-muted-foreground">Loading breakdown...</div>
              ) : !stats?.modeBreakdown || Object.keys(stats.modeBreakdown).length === 0 ? (
                <div className="text-sm text-muted-foreground">No usage data yet.</div>
              ) : (
                <div className="space-y-4">
                  {Object.entries(stats.modeBreakdown).map(([mode, count]) => {
                    const iconMap: Record<string, any> = { chat: MessageSquare, coding: Code, reasoning: Brain, aura: Sparkles };
                    const Icon = iconMap[mode] || MessageSquare;
                    const total = stats.totalConversations || 1;
                    const percentage = Math.round((count / total) * 100);
                    
                    return (
                      <div key={mode} className="flex items-center gap-4">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent">
                          <Icon className="h-4 w-4 text-muted-foreground" />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-sm font-medium capitalize">{mode}</span>
                            <span className="text-xs text-muted-foreground">{count} ({percentage}%)</span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-accent">
                            <div 
                              className="h-full bg-primary" 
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
          
          <div className="rounded-xl border border-destructive/20 bg-destructive/5 p-6">
            <h3 className="font-semibold text-destructive mb-2">Danger Zone</h3>
            <p className="text-sm text-destructive/80 mb-4">
              Permanently delete all your conversations and messages. This action cannot be undone.
            </p>
            <button className="rounded-md bg-destructive px-4 py-2 text-sm font-medium text-destructive-foreground hover:bg-destructive/90 transition-colors">
              Delete All Data
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
