import { SimpleMarkdown } from "@/lib/markdown";
import { Sparkles, User } from "lucide-react";
import { cn } from "@/lib/utils";

interface MessageBubbleProps {
  role: string;
  content: string;
  isStreaming?: boolean;
  imageBase64?: string | null;
  imageMediaType?: string | null;
}

export function MessageBubble({ role, content, isStreaming, imageBase64, imageMediaType }: MessageBubbleProps) {
  const isAssistant = role === "assistant";

  return (
    <div className={cn("group flex w-full gap-4 px-4 py-6 md:px-8", isAssistant ? "bg-muted/30" : "")}>
      <div className="mx-auto flex w-full max-w-3xl gap-6">
        <div className="flex-shrink-0 mt-1">
          {isAssistant ? (
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/20 text-primary border border-primary/30 shadow-[0_0_15px_-3px_hsl(var(--primary)/0.3)]">
              <Sparkles className="h-4 w-4" />
            </div>
          ) : (
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
              <User className="h-4 w-4" />
            </div>
          )}
        </div>
        <div className="flex-1 space-y-2 overflow-hidden">
          <div className="text-sm font-semibold text-foreground/80">
            {isAssistant ? "Aura AI" : "You"}
          </div>
          {imageBase64 && imageMediaType && (
            <img
              src={`data:${imageMediaType};base64,${imageBase64}`}
              alt="Attached image"
              className="max-h-64 max-w-xs rounded-xl border border-border object-contain mb-2"
              data-testid="img-message-attachment"
            />
          )}
          {isStreaming && !content ? (
            <div className="flex items-center gap-1 h-6">
              <div className="h-2 w-2 rounded-full bg-primary animate-bounce [animation-delay:-0.3s]" />
              <div className="h-2 w-2 rounded-full bg-primary animate-bounce [animation-delay:-0.15s]" />
              <div className="h-2 w-2 rounded-full bg-primary animate-bounce" />
            </div>
          ) : (
            <SimpleMarkdown content={content} />
          )}
          {isStreaming && content && (
            <span className="inline-block h-4 w-2 ml-1 bg-primary animate-pulse align-middle" />
          )}
        </div>
      </div>
    </div>
  );
}
