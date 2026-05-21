import { useState, useRef, useEffect } from "react";
import { Send, MessageSquare, Code, Brain, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

interface ChatInputProps {
  onSend: (content: string, mode: string) => void;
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
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  }, [content]);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!content.trim() || disabled) return;
    onSend(content.trim(), mode);
    setContent("");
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
    <div className="relative mx-auto w-full max-w-3xl px-4 pb-6 pt-2">
      <div className="relative flex flex-col rounded-2xl border bg-background shadow-lg overflow-hidden transition-all focus-within:ring-1 focus-within:ring-primary/50 focus-within:border-primary/50">
        
        <div className="flex items-center justify-between px-3 py-2 border-b bg-muted/20">
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowModes(!showModes)}
              className="flex items-center gap-2 rounded-full bg-accent/50 px-3 py-1.5 text-xs font-medium hover:bg-accent text-muted-foreground transition-colors"
            >
              <ActiveIcon className={cn("h-3.5 w-3.5", activeMode.color)} />
              {activeMode.label}
            </button>

            {showModes && (
              <div className="absolute bottom-full left-0 mb-2 w-48 rounded-xl border bg-popover p-1.5 shadow-xl animate-in slide-in-from-bottom-2">
                {MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setMode(m.id);
                      setShowModes(false);
                    }}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-left transition-colors",
                      mode === m.id ? "bg-accent/80 text-foreground" : "hover:bg-accent/50 text-muted-foreground"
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

        <div className="flex items-end gap-2 p-3">
          <textarea
            ref={textareaRef}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={`Message Aura AI (${activeMode.label} mode)...`}
            className="flex-1 resize-none bg-transparent px-2 py-1 text-sm outline-none placeholder:text-muted-foreground/60 min-h-[24px] max-h-[200px]"
            rows={1}
            disabled={disabled}
          />
          
          <button
            onClick={handleSubmit}
            disabled={!content.trim() || disabled}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground disabled:opacity-50 disabled:bg-muted disabled:text-muted-foreground transition-all hover:opacity-90 flex-shrink-0"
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
