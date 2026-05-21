import { useState, useRef, useEffect } from "react";
import { Send, MessageSquare, Code, Brain, Sparkles, ImagePlus, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface ChatInputProps {
  onSend: (content: string, mode: string, imageBase64?: string, imageMediaType?: string) => void;
  disabled?: boolean;
}

const MODES = [
  { id: "chat", label: "Chat", icon: MessageSquare, color: "text-blue-400" },
  { id: "coding", label: "Coding", icon: Code, color: "text-green-400" },
  { id: "reasoning", label: "Reasoning", icon: Brain, color: "text-purple-400" },
  { id: "aura", label: "Aura", icon: Sparkles, color: "text-primary" },
];

export function ChatInput({ onSend, disabled }: ChatInputProps) {
  const [content, setContent] = useState("");
  const [mode, setMode] = useState("chat");
  const [showModes, setShowModes] = useState(false);
  const [imageBase64, setImageBase64] = useState<string | undefined>();
  const [imageMediaType, setImageMediaType] = useState<string | undefined>();
  const [imagePreview, setImagePreview] = useState<string | undefined>();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 160)}px`;
    }
  }, [content]);

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      const [header, base64] = dataUrl.split(",");
      const mediaType = header.replace("data:", "").replace(";base64", "");
      setImageBase64(base64);
      setImageMediaType(mediaType);
      setImagePreview(dataUrl);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const removeImage = () => {
    setImageBase64(undefined);
    setImageMediaType(undefined);
    setImagePreview(undefined);
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if ((!content.trim() && !imageBase64) || disabled) return;
    onSend(content.trim() || "What is in this image?", mode, imageBase64, imageMediaType);
    setContent("");
    removeImage();
    // Re-focus after send on desktop; avoid on mobile to prevent keyboard flash
    if (window.innerWidth >= 768) {
      setTimeout(() => textareaRef.current?.focus(), 0);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const activeMode = MODES.find((m) => m.id === mode)!;
  const ActiveIcon = activeMode.icon;

  return (
    <div className="relative mx-auto w-full max-w-3xl px-3 md:px-4 pb-4 md:pb-6 pt-2">
      <div className="relative flex flex-col rounded-2xl border bg-background shadow-lg overflow-hidden transition-all focus-within:ring-1 focus-within:ring-primary/50 focus-within:border-primary/50">

        {/* Mode bar */}
        <div className="flex items-center justify-between px-3 py-2 border-b bg-muted/20">
          <div className="relative">
            <button
              type="button"
              data-testid="button-mode-selector"
              onClick={() => setShowModes(!showModes)}
              className="flex items-center gap-2 rounded-full bg-accent/50 px-3 py-1.5 text-xs font-medium hover:bg-accent text-muted-foreground transition-colors active:scale-95"
            >
              <ActiveIcon className={cn("h-3.5 w-3.5", activeMode.color)} />
              {activeMode.label}
            </button>

            {showModes && (
              <div className="absolute bottom-full left-0 mb-2 w-44 rounded-xl border bg-popover p-1.5 shadow-xl animate-in slide-in-from-bottom-2 z-10">
                {MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    data-testid={`button-mode-${m.id}`}
                    onClick={() => { setMode(m.id); setShowModes(false); }}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-left transition-colors",
                      mode === m.id
                        ? "bg-accent/80 text-foreground"
                        : "hover:bg-accent/50 text-muted-foreground",
                    )}
                  >
                    <m.icon className={cn("h-4 w-4", m.color)} />
                    {m.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Image preview */}
        {imagePreview && (
          <div className="relative px-3 pt-3 flex items-start gap-2">
            <div className="relative inline-block">
              <img
                src={imagePreview}
                alt="Attached"
                className="h-16 w-16 md:h-20 md:w-20 rounded-lg object-cover border border-border"
              />
              <button
                type="button"
                data-testid="button-remove-image"
                onClick={removeImage}
                className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-destructive text-destructive-foreground shadow"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
            <span className="text-xs text-muted-foreground mt-1">
              Image attached — AI will read and analyze it
            </span>
          </div>
        )}

        {/* Input row */}
        <div className="flex items-end gap-2 p-3">
          {/* Image attach button */}
          <button
            type="button"
            data-testid="button-attach-image"
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled}
            className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground hover:text-foreground hover:bg-accent/50 transition-colors flex-shrink-0 disabled:opacity-40 active:scale-95"
            title="Attach image"
          >
            <ImagePlus className="h-4 w-4 md:h-4 md:w-4" />
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="hidden"
            onChange={handleImageSelect}
            data-testid="input-image-upload"
          />

          <textarea
            ref={textareaRef}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={imagePreview ? "Ask about this image…" : `Message Aura AI (${activeMode.label} mode)…`}
            className="flex-1 resize-none bg-transparent px-2 py-1 text-sm outline-none placeholder:text-muted-foreground/60 min-h-[24px] max-h-[160px]"
            rows={1}
            disabled={disabled}
            data-testid="input-message"
          />

          {/* Send button — larger touch target on mobile */}
          <button
            onClick={handleSubmit}
            disabled={(!content.trim() && !imageBase64) || disabled}
            data-testid="button-send"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground disabled:opacity-50 disabled:bg-muted disabled:text-muted-foreground transition-all hover:opacity-90 flex-shrink-0 active:scale-95"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mt-2 text-center text-[11px] text-muted-foreground/60">
        Aura AI can make mistakes. Verify important information.
      </div>
    </div>
  );
}
