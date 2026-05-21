import { useListOpenaiConversations, useCreateOpenaiConversation, useDeleteOpenaiConversation, getListOpenaiConversationsQueryKey } from "@workspace/api-client-react";
import { Link, useLocation } from "wouter";
import { Plus, MessageSquare, Code, Brain, Sparkles, Trash2, Settings, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";

const MODE_ICONS = {
  chat: MessageSquare,
  coding: Code,
  reasoning: Brain,
  aura: Sparkles,
};

const MODE_COLORS = {
  chat: "text-blue-400",
  coding: "text-green-400",
  reasoning: "text-purple-400",
  aura: "text-primary glow-electric",
};

export function Sidebar({ currentId }: { currentId?: number }) {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { data: conversations = [], isLoading } = useListOpenaiConversations();
  
  const createMutation = useCreateOpenaiConversation({
    mutation: {
      onSuccess: (newConv) => {
        queryClient.invalidateQueries({ queryKey: getListOpenaiConversationsQueryKey() });
        setLocation(`/c/${newConv.id}`);
      }
    }
  });

  const deleteMutation = useDeleteOpenaiConversation({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListOpenaiConversationsQueryKey() });
        setLocation("/");
      }
    }
  });

  const handleCreate = () => {
    createMutation.mutate({ data: { title: "New Conversation", mode: "chat" } });
  };

  return (
    <div className="flex h-full w-64 flex-col bg-sidebar border-r flex-shrink-0">
      <div className="p-4">
        <button
          onClick={handleCreate}
          disabled={createMutation.isPending}
          className="flex w-full items-center gap-2 rounded-lg bg-primary/10 px-4 py-2.5 text-sm font-medium text-primary hover:bg-primary/20 transition-colors"
        >
          {createMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          New Chat
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-1">
        {isLoading ? (
          <div className="px-4 py-2 text-xs text-muted-foreground">Loading...</div>
        ) : conversations.length === 0 ? (
          <div className="px-4 py-8 text-center text-xs text-muted-foreground">No conversations yet</div>
        ) : (
          conversations.map((conv) => {
            const Icon = MODE_ICONS[conv.mode as keyof typeof MODE_ICONS] || MessageSquare;
            const isSelected = currentId === conv.id;
            
            return (
              <div
                key={conv.id}
                className={cn(
                  "group flex items-center justify-between rounded-md px-3 py-2 text-sm transition-colors",
                  isSelected ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
                )}
              >
                <Link href={`/c/${conv.id}`} className="flex flex-1 items-center gap-3 overflow-hidden truncate">
                  <Icon className={cn("h-4 w-4 flex-shrink-0", isSelected ? MODE_COLORS[conv.mode as keyof typeof MODE_COLORS] : "")} />
                  <span className="truncate">{conv.title || "New Chat"}</span>
                </Link>
                
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (confirm("Delete this conversation?")) {
                      deleteMutation.mutate({ id: conv.id });
                    }
                  }}
                  className="opacity-0 group-hover:opacity-100 hover:text-destructive transition-opacity"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            );
          })
        )}
      </div>

      <div className="border-t p-4">
        <Link href="/settings" className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-accent hover:text-foreground transition-colors">
          <Settings className="h-4 w-4" />
          Settings
        </Link>
      </div>
    </div>
  );
}
