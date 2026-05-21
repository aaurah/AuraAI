import { useState, useRef, useCallback } from "react";
import {
  useListOpenaiConversations,
  useCreateOpenaiConversation,
  useDeleteOpenaiConversation,
  getListOpenaiConversationsQueryKey,
} from "@workspace/api-client-react";
import { Link, useLocation } from "wouter";
import {
  Plus,
  MessageSquare,
  Code,
  Brain,
  Sparkles,
  Trash2,
  Settings,
  Loader2,
  X,
} from "lucide-react";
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
  aura: "text-primary",
};

const DELETE_ZONE = 72; // px revealed when fully swiped
const SWIPE_THRESHOLD = 36; // px needed to snap open

interface SidebarProps {
  currentId?: number;
  isOpen?: boolean;
  onClose?: () => void;
}

interface ConvItem {
  id: number;
  title: string;
  mode: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
}

/* ── Swipeable row ─────────────────────────────────────────────────────────── */
function SwipeableConvItem({
  conv,
  isSelected,
  onNavigate,
  onDelete,
}: {
  conv: ConvItem;
  isSelected: boolean;
  onNavigate: () => void;
  onDelete: () => void;
}) {
  const Icon = MODE_ICONS[conv.mode as keyof typeof MODE_ICONS] || MessageSquare;
  const modeColor = MODE_COLORS[conv.mode as keyof typeof MODE_COLORS] || "";

  const [offsetX, setOffsetX] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const startXRef = useRef(0);
  const startOffsetRef = useRef(0);
  const isDraggingRef = useRef(false);

  const snapTo = useCallback((target: number) => {
    setIsAnimating(true);
    setOffsetX(target);
    setIsOpen(target <= -SWIPE_THRESHOLD);
    setTimeout(() => setIsAnimating(false), 250);
  }, []);

  const handleTouchStart = (e: React.TouchEvent) => {
    startXRef.current = e.touches[0].clientX;
    startOffsetRef.current = offsetX;
    isDraggingRef.current = false;
    setIsAnimating(false);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    const dx = e.touches[0].clientX - startXRef.current;
    const newOffset = Math.min(0, Math.max(-DELETE_ZONE, startOffsetRef.current + dx));
    if (Math.abs(dx) > 4) isDraggingRef.current = true;
    setOffsetX(newOffset);
  };

  const handleTouchEnd = () => {
    if (!isDraggingRef.current) {
      // Tap: close if open, navigate if closed
      if (isOpen) { snapTo(0); return; }
      onNavigate();
      return;
    }
    // Snap open or closed based on threshold
    if (offsetX < -SWIPE_THRESHOLD) {
      snapTo(-DELETE_ZONE);
    } else {
      snapTo(0);
    }
  };

  const handleDeleteTap = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    e.stopPropagation();
    snapTo(0);
    onDelete();
  };

  return (
    <div
      className="relative overflow-hidden rounded-md"
      data-testid={`conv-item-${conv.id}`}
    >
      {/* Red delete zone (behind the row) */}
      <div
        className="absolute inset-y-0 right-0 flex items-center justify-center bg-destructive rounded-md"
        style={{ width: DELETE_ZONE }}
        aria-hidden="true"
      >
        <button
          onMouseDown={handleDeleteTap}
          onTouchStart={handleDeleteTap}
          data-testid={`button-swipe-delete-${conv.id}`}
          className="flex flex-col items-center gap-0.5 text-destructive-foreground px-4 h-full justify-center active:opacity-80 w-full"
        >
          <Trash2 className="h-4 w-4" />
          <span className="text-[10px] font-medium">Delete</span>
        </button>
      </div>

      {/* Slideable row */}
      <div
        className={cn(
          "group flex items-center justify-between rounded-md px-3 py-2.5 text-sm",
          "bg-sidebar relative z-10 select-none",
          isSelected
            ? "bg-accent text-accent-foreground"
            : "text-muted-foreground hover:bg-accent/50 hover:text-foreground",
          isAnimating && "transition-transform duration-200 ease-out",
        )}
        style={{ transform: `translateX(${offsetX}px)` }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {/* Desktop link (touch handled above) */}
        <Link
          href={`/c/${conv.id}`}
          className="flex flex-1 items-center gap-3 overflow-hidden truncate touch-none"
          onClick={(e) => {
            // On touch devices the touch handler navigates; only let click fire on desktop
            if (isDraggingRef.current) { e.preventDefault(); return; }
            if (isOpen) { e.preventDefault(); snapTo(0); return; }
            onNavigate();
          }}
        >
          <Icon
            className={cn(
              "h-4 w-4 flex-shrink-0",
              isSelected ? modeColor : "",
            )}
          />
          <span className="truncate">{conv.title || "New Chat"}</span>
        </Link>

        {/* Desktop-only trash icon (hidden on touch/hover) */}
        <button
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onDelete();
          }}
          data-testid={`button-delete-conv-${conv.id}`}
          className="ml-1 flex-shrink-0 opacity-0 group-hover:opacity-100 hover:text-destructive transition-opacity p-1 rounded hidden md:flex"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

/* ── Sidebar ────────────────────────────────────────────────────────────────── */
export function Sidebar({ currentId, isOpen = true, onClose }: SidebarProps) {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { data: conversations = [], isLoading } = useListOpenaiConversations();

  const createMutation = useCreateOpenaiConversation({
    mutation: {
      onSuccess: (newConv) => {
        queryClient.invalidateQueries({ queryKey: getListOpenaiConversationsQueryKey() });
        setLocation(`/c/${newConv.id}`);
        onClose?.();
      },
    },
  });

  const deleteMutation = useDeleteOpenaiConversation({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListOpenaiConversationsQueryKey() });
        setLocation("/");
      },
    },
  });

  const handleCreate = () => {
    createMutation.mutate({ data: { title: "New Conversation", mode: "chat" } });
  };

  const handleDelete = (id: number) => {
    deleteMutation.mutate({ id });
  };

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && onClose && (
        <div
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm md:hidden"
          onClick={onClose}
          data-testid="sidebar-backdrop"
        />
      )}

      {/* Sidebar panel */}
      <div
        className={cn(
          "flex h-full flex-col bg-sidebar border-r flex-shrink-0 transition-transform duration-300 ease-in-out",
          "md:relative md:translate-x-0 md:w-64 md:z-auto",
          "fixed inset-y-0 left-0 z-40 w-72 md:flex",
          isOpen ? "translate-x-0" : "-translate-x-full",
        )}
        data-testid="sidebar"
      >
        {/* Header */}
        <div className="flex items-center gap-2 p-4">
          <button
            onClick={handleCreate}
            disabled={createMutation.isPending}
            data-testid="button-new-chat"
            className="flex flex-1 items-center gap-2 rounded-lg bg-primary/10 px-4 py-2.5 text-sm font-medium text-primary hover:bg-primary/20 transition-colors"
          >
            {createMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            New Chat
          </button>

          {onClose && (
            <button
              onClick={onClose}
              data-testid="button-close-sidebar"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground transition-colors md:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Hint for mobile */}
        {conversations.length > 0 && (
          <p className="px-4 pb-1 text-[10px] text-muted-foreground/50 md:hidden">
            Swipe left to delete
          </p>
        )}

        {/* Conversation list */}
        <div className="flex-1 overflow-y-auto px-3 py-2 space-y-1">
          {isLoading ? (
            <div className="px-4 py-2 text-xs text-muted-foreground">Loading…</div>
          ) : conversations.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-muted-foreground">
              No conversations yet
            </div>
          ) : (
            conversations.map((conv) => (
              <SwipeableConvItem
                key={conv.id}
                conv={conv}
                isSelected={currentId === conv.id}
                onNavigate={() => onClose?.()}
                onDelete={() => handleDelete(conv.id)}
              />
            ))
          )}
        </div>

        {/* Footer */}
        <div className="border-t p-4">
          <Link
            href="/settings"
            onClick={onClose}
            className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
            data-testid="link-settings"
          >
            <Settings className="h-4 w-4" />
            Settings
          </Link>
        </div>
      </div>
    </>
  );
}
