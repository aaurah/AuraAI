import { useState, useRef, useCallback } from "react";
import { SimpleMarkdown } from "@/lib/markdown";
import { Sparkles, User, ThumbsUp, ThumbsDown, Copy, Volume2, Share2, MoreHorizontal, RefreshCw, Check, VolumeX, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface MessageBubbleProps {
  role: string;
  content: string;
  isStreaming?: boolean;
  imageBase64?: string | null;
  imageMediaType?: string | null;
  conversationId?: number;
  onRegenerate?: () => void;
}

type Feedback = "up" | "down" | null;

export function MessageBubble({
  role,
  content,
  isStreaming,
  imageBase64,
  imageMediaType,
  conversationId,
  onRegenerate,
}: MessageBubbleProps) {
  const isAssistant = role === "assistant";

  const [feedback, setFeedback] = useState<Feedback>(null);
  const [copied, setCopied] = useState(false);
  const [shared, setShared] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [ttsState, setTtsState] = useState<"idle" | "loading" | "playing">("idle");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const moreRef = useRef<HTMLDivElement>(null);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback
      const el = document.createElement("textarea");
      el.value = content;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
    setShowMore(false);
  }, [content]);

  const handleShare = useCallback(async () => {
    const url = conversationId
      ? `${window.location.origin}/c/${conversationId}`
      : window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Aura AI conversation", url });
      } else {
        await navigator.clipboard.writeText(url);
        setShared(true);
        setTimeout(() => setShared(false), 2000);
      }
    } catch {
      // ignore user cancel
    }
    setShowMore(false);
  }, [conversationId]);

  const handleReadAloud = useCallback(async () => {
    if (ttsState === "playing") {
      audioRef.current?.pause();
      if (audioRef.current) {
        audioRef.current.src = "";
      }
      setTtsState("idle");
      return;
    }

    setTtsState("loading");
    try {
      const resp = await fetch("/api/openai/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: content.slice(0, 4096) }),
      });
      if (!resp.ok) throw new Error("TTS failed");
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => { setTtsState("idle"); URL.revokeObjectURL(url); };
      audio.onerror = () => { setTtsState("idle"); URL.revokeObjectURL(url); };
      await audio.play();
      setTtsState("playing");
    } catch {
      setTtsState("idle");
    }
  }, [content, ttsState]);

  const handleRegenerate = useCallback(() => {
    setShowMore(false);
    onRegenerate?.();
  }, [onRegenerate]);

  const handleFeedback = (val: "up" | "down") => {
    setFeedback(prev => prev === val ? null : val);
    setShowMore(false);
  };

  return (
    <div
      className={cn(
        "group flex w-full gap-4 px-4 py-5 md:px-8",
        isAssistant ? "bg-muted/30" : "",
      )}
    >
      <div className="mx-auto flex w-full max-w-3xl gap-4 md:gap-6">
        {/* Avatar */}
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

        {/* Content */}
        <div className="flex-1 space-y-2 overflow-hidden min-w-0">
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

          {/* Action bar — only for completed assistant messages */}
          {isAssistant && !isStreaming && content && (
            <div className="flex items-center gap-0.5 pt-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity duration-150">
              {/* Thumbs up */}
              <ActionBtn
                onClick={() => handleFeedback("up")}
                active={feedback === "up"}
                activeClass="text-green-400"
                title="Good response"
                testId="button-feedback-up"
              >
                <ThumbsUp className="h-3.5 w-3.5" />
              </ActionBtn>

              {/* Thumbs down */}
              <ActionBtn
                onClick={() => handleFeedback("down")}
                active={feedback === "down"}
                activeClass="text-red-400"
                title="Bad response"
                testId="button-feedback-down"
              >
                <ThumbsDown className="h-3.5 w-3.5" />
              </ActionBtn>

              <div className="w-px h-4 bg-border mx-1" />

              {/* Copy */}
              <ActionBtn onClick={handleCopy} title="Copy" testId="button-copy">
                {copied ? <Check className="h-3.5 w-3.5 text-green-400" /> : <Copy className="h-3.5 w-3.5" />}
              </ActionBtn>

              {/* Read aloud */}
              <ActionBtn
                onClick={handleReadAloud}
                active={ttsState === "playing"}
                activeClass="text-primary"
                title={ttsState === "playing" ? "Stop" : "Read aloud"}
                testId="button-read-aloud"
              >
                {ttsState === "loading" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : ttsState === "playing" ? (
                  <VolumeX className="h-3.5 w-3.5" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
              </ActionBtn>

              {/* Share */}
              <ActionBtn onClick={handleShare} title="Share conversation" testId="button-share">
                {shared ? <Check className="h-3.5 w-3.5 text-green-400" /> : <Share2 className="h-3.5 w-3.5" />}
              </ActionBtn>

              {/* More */}
              <div className="relative" ref={moreRef}>
                <ActionBtn
                  onClick={() => setShowMore(p => !p)}
                  active={showMore}
                  activeClass="text-foreground bg-accent"
                  title="More options"
                  testId="button-more-options"
                >
                  <MoreHorizontal className="h-3.5 w-3.5" />
                </ActionBtn>

                {showMore && (
                  <>
                    {/* Backdrop */}
                    <div className="fixed inset-0 z-10" onClick={() => setShowMore(false)} />
                    <div className="absolute bottom-full left-0 mb-2 z-20 w-52 rounded-xl border bg-popover shadow-xl overflow-hidden animate-in slide-in-from-bottom-2">
                      <DropdownItem icon={Copy} label="Copy" onClick={handleCopy} />
                      {onRegenerate && (
                        <DropdownItem icon={RefreshCw} label="Regenerate" onClick={handleRegenerate} />
                      )}
                      <div className="h-px bg-border my-1" />
                      <DropdownItem
                        icon={ThumbsUp}
                        label="Good response"
                        onClick={() => handleFeedback("up")}
                        active={feedback === "up"}
                        activeClass="text-green-400"
                      />
                      <DropdownItem
                        icon={ThumbsDown}
                        label="Bad response"
                        onClick={() => handleFeedback("down")}
                        active={feedback === "down"}
                        activeClass="text-red-400"
                      />
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* --- Small reusable pieces --- */

function ActionBtn({
  onClick,
  children,
  active,
  activeClass,
  title,
  testId,
}: {
  onClick: () => void;
  children: React.ReactNode;
  active?: boolean;
  activeClass?: string;
  title?: string;
  testId?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      data-testid={testId}
      className={cn(
        "flex h-7 w-7 items-center justify-center rounded-md transition-colors",
        "text-muted-foreground hover:text-foreground hover:bg-accent/60",
        active && activeClass,
      )}
    >
      {children}
    </button>
  );
}

function DropdownItem({
  icon: Icon,
  label,
  onClick,
  active,
  activeClass,
}: {
  icon: React.ElementType;
  label: string;
  onClick: () => void;
  active?: boolean;
  activeClass?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-3 px-4 py-2.5 text-sm text-left transition-colors",
        "text-muted-foreground hover:bg-accent hover:text-foreground",
        active && activeClass,
      )}
    >
      <Icon className="h-4 w-4 flex-shrink-0" />
      {label}
    </button>
  );
}
