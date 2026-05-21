import { useState, useRef, useCallback } from "react";
import { SimpleMarkdown } from "@/lib/markdown";
import {
  Sparkles, User,
  ThumbsUp, ThumbsDown,
  Copy, Volume2, Share2, MoreHorizontal,
  RefreshCw, Check, VolumeX, Loader2,
  TextSelect, FileEdit, X,
} from "lucide-react";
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
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectMode, setSelectMode] = useState(false);
  const [ttsState, setTtsState] = useState<"idle" | "loading" | "playing">("idle");
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(content);
    } catch {
      const el = document.createElement("textarea");
      el.value = content;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    setShowMore(false);
  }, [content]);

  const handleShare = useCallback(async () => {
    setShowMore(false);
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
    } catch { /* user cancelled */ }
  }, [conversationId]);

  const handleReadAloud = useCallback(async () => {
    setShowMore(false);
    if (ttsState === "playing") {
      audioRef.current?.pause();
      if (audioRef.current) audioRef.current.src = "";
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

  const handleFeedback = useCallback((val: "up" | "down") => {
    setFeedback(prev => prev === val ? null : val);
    setShowMore(false);
  }, []);

  const handleSelectMode = useCallback(() => {
    setSelectMode(true);
    setShowMore(false);
  }, []);

  const handleEditInPage = useCallback(() => {
    setShowEditModal(true);
    setShowMore(false);
  }, []);

  return (
    <>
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
              <div className={cn(selectMode && "select-text cursor-text")}>
                <SimpleMarkdown content={content} />
              </div>
            )}

            {isStreaming && content && (
              <span className="inline-block h-4 w-2 ml-1 bg-primary animate-pulse align-middle" />
            )}

            {/* ── Action bar ── */}
            {isAssistant && !isStreaming && content && (
              <div className="flex items-center gap-1 pt-2 opacity-100 md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100 transition-opacity duration-150">

                {/* Thumbs up */}
                <ActionBtn
                  onClick={() => handleFeedback("up")}
                  active={feedback === "up"}
                  activeClass="text-green-400"
                  title="Good response"
                  testId="button-feedback-up"
                >
                  <ThumbsUp className="h-[18px] w-[18px]" strokeWidth={1.75} />
                </ActionBtn>

                {/* Thumbs down */}
                <ActionBtn
                  onClick={() => handleFeedback("down")}
                  active={feedback === "down"}
                  activeClass="text-red-400"
                  title="Bad response"
                  testId="button-feedback-down"
                >
                  <ThumbsDown className="h-[18px] w-[18px]" strokeWidth={1.75} />
                </ActionBtn>

                {/* Copy */}
                <ActionBtn onClick={handleCopy} title="Copy" testId="button-copy">
                  {copied
                    ? <Check className="h-[18px] w-[18px] text-green-400" strokeWidth={1.75} />
                    : <Copy className="h-[18px] w-[18px]" strokeWidth={1.75} />}
                </ActionBtn>

                {/* Read aloud */}
                <ActionBtn
                  onClick={handleReadAloud}
                  active={ttsState === "playing"}
                  activeClass="text-primary"
                  title={ttsState === "playing" ? "Stop reading" : "Read aloud"}
                  testId="button-read-aloud"
                >
                  {ttsState === "loading"
                    ? <Loader2 className="h-[18px] w-[18px] animate-spin" strokeWidth={1.75} />
                    : ttsState === "playing"
                    ? <VolumeX className="h-[18px] w-[18px]" strokeWidth={1.75} />
                    : <Volume2 className="h-[18px] w-[18px]" strokeWidth={1.75} />}
                </ActionBtn>

                {/* Share */}
                <ActionBtn onClick={handleShare} title="Share conversation" testId="button-share">
                  {shared
                    ? <Check className="h-[18px] w-[18px] text-green-400" strokeWidth={1.75} />
                    : <Share2 className="h-[18px] w-[18px]" strokeWidth={1.75} />}
                </ActionBtn>

                {/* More ··· */}
                <div className="relative">
                  <ActionBtn
                    onClick={() => setShowMore(p => !p)}
                    active={showMore}
                    title="More options"
                    testId="button-more-options"
                  >
                    <MoreHorizontal className="h-[18px] w-[18px]" strokeWidth={1.75} />
                  </ActionBtn>

                  {showMore && (
                    <>
                      <div className="fixed inset-0 z-10" onClick={() => setShowMore(false)} />
                      <div
                        className="absolute bottom-full left-0 mb-2 z-20 w-56 overflow-hidden rounded-2xl border border-white/10 bg-[#1a1f2e] shadow-2xl"
                        style={{ animation: "fadeUp 0.15s ease-out" }}
                      >
                        <DropdownItem icon={Copy} label="Copy" onClick={handleCopy} />
                        <DropdownItem icon={TextSelect} label="Select more text" onClick={handleSelectMode} />
                        <DropdownItem icon={FileEdit} label="Edit in a page" onClick={handleEditInPage} />
                        <DropdownItem
                          icon={ttsState === "playing" ? VolumeX : Volume2}
                          label={ttsState === "playing" ? "Stop reading" : "Read this aloud"}
                          onClick={handleReadAloud}
                          active={ttsState === "playing"}
                          activeClass="text-primary"
                        />
                        <DropdownItem icon={Share2} label="Share" onClick={handleShare} />

                        {onRegenerate && (
                          <>
                            <div className="h-px bg-white/10 my-1 mx-0" />
                            <DropdownItem icon={RefreshCw} label="Regenerate" onClick={handleRegenerate} />
                          </>
                        )}

                        <div className="h-px bg-white/10 my-1 mx-0" />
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

            {/* Select-mode exit hint */}
            {selectMode && (
              <button
                onClick={() => setSelectMode(false)}
                className="mt-1 text-[11px] text-primary underline-offset-2 underline"
              >
                Done selecting
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ── Edit in a page modal ── */}
      {showEditModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={(e) => { if (e.target === e.currentTarget) setShowEditModal(false); }}
        >
          <div className="w-full max-w-2xl rounded-2xl bg-[#1a1f2e] border border-white/10 shadow-2xl flex flex-col max-h-[80vh]">
            {/* Modal header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
              <span className="text-sm font-semibold text-foreground">Message</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleCopy}
                  className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-white/10 hover:text-foreground transition-colors"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-green-400" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? "Copied!" : "Copy"}
                </button>
                <button
                  onClick={() => setShowEditModal(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-white/10 hover:text-foreground transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            {/* Modal body — selectable text */}
            <div className="flex-1 overflow-y-auto px-5 py-4 select-text cursor-text">
              <SimpleMarkdown content={content} />
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(6px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </>
  );
}

/* ── ActionBtn ──────────────────────────────────────────────────────────────── */
function ActionBtn({
  onClick, children, active, activeClass, title, testId,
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
        "flex h-8 w-8 items-center justify-center rounded-lg transition-colors",
        "text-muted-foreground hover:text-foreground hover:bg-white/8",
        active && activeClass,
      )}
    >
      {children}
    </button>
  );
}

/* ── DropdownItem ───────────────────────────────────────────────────────────── */
function DropdownItem({
  icon: Icon, label, onClick, active, activeClass,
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
        "flex w-full items-center gap-3.5 px-5 py-3.5 text-[15px] text-left transition-colors",
        "text-foreground/90 hover:bg-white/8",
        active && activeClass,
      )}
    >
      <Icon className="h-[19px] w-[19px] flex-shrink-0" strokeWidth={1.75} />
      {label}
    </button>
  );
}
