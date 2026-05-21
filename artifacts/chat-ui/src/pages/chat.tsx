import { useState, useRef, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import {
  useGetOpenaiConversation,
  useListOpenaiMessages,
  useCreateOpenaiConversation,
  getGetOpenaiConversationQueryKey,
  getListOpenaiMessagesQueryKey,
  getListOpenaiConversationsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Sidebar } from "@/components/layout/sidebar";
import { MessageBubble } from "@/components/chat/message-bubble";
import { ChatInput } from "@/components/chat/chat-input";
import { Sparkles, Loader2, MessageSquare, Code, Brain, Menu } from "lucide-react";

export default function Chat() {
  const params = useParams();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const id = params.id ? parseInt(params.id) : undefined;

  const scrollRef = useRef<HTMLDivElement>(null);

  const [streamingContent, setStreamingContent] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [optimisticUserMessage, setOptimisticUserMessage] = useState("");
  const [optimisticImageBase64, setOptimisticImageBase64] = useState<string | undefined>();
  const [optimisticImageMediaType, setOptimisticImageMediaType] = useState<string | undefined>();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [regeneratingContent, setRegeneratingContent] = useState("");
  const [isRegenerating, setIsRegenerating] = useState(false);

  const { data: conversation, isLoading: isLoadingConv } = useGetOpenaiConversation(
    id || 0,
    { query: { enabled: !!id, queryKey: getGetOpenaiConversationQueryKey(id || 0) } },
  );

  const { data: messages = [], isLoading: isLoadingMsgs } = useListOpenaiMessages(
    id || 0,
    { query: { enabled: !!id, queryKey: getListOpenaiMessagesQueryKey(id || 0) } },
  );

  const createMutation = useCreateOpenaiConversation({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListOpenaiConversationsQueryKey() });
      },
    },
  });

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, streamingContent, optimisticUserMessage, isStreaming]);

  // Close sidebar when navigating on mobile
  useEffect(() => {
    setSidebarOpen(false);
  }, [id]);

  const handleSend = async (
    content: string,
    mode: string,
    imageBase64?: string,
    imageMediaType?: string,
  ) => {
    let targetId = id;

    if (!targetId) {
      try {
        const newConv = await createMutation.mutateAsync({
          data: { title: content.slice(0, 40) + (content.length > 40 ? "…" : ""), mode },
        });
        targetId = newConv.id;
        setLocation(`/c/${targetId}`, { replace: true });
      } catch {
        return;
      }
    }

    setOptimisticUserMessage(content);
    setOptimisticImageBase64(imageBase64);
    setOptimisticImageMediaType(imageMediaType);
    setIsStreaming(true);
    setStreamingContent("");

    try {
      const response = await fetch(`/api/openai/conversations/${targetId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, imageBase64, imageMediaType }),
      });

      if (!response.body) throw new Error("No response body");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let fullContent = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split("\n").filter((line) => line.trim() !== "");

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));
              if (data.done) break;
              if (data.content) {
                fullContent += data.content;
                setStreamingContent(fullContent);
              }
            } catch {
              // ignore incomplete chunks
            }
          }
        }
      }
    } catch (error) {
      console.error("Streaming error:", error);
    } finally {
      queryClient.invalidateQueries({ queryKey: getListOpenaiMessagesQueryKey(targetId!) });
      setIsStreaming(false);
      setStreamingContent("");
      setOptimisticUserMessage("");
      setOptimisticImageBase64(undefined);
      setOptimisticImageMediaType(undefined);
    }
  };

  const handleRegenerate = async () => {
    if (!id || isStreaming || isRegenerating) return;
    setIsRegenerating(true);
    setRegeneratingContent("");

    try {
      const response = await fetch(`/api/openai/conversations/${id}/regenerate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      if (!response.body) throw new Error("No body");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let full = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        for (const line of chunk.split("\n").filter(l => l.trim())) {
          if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));
              if (data.done) break;
              if (data.content) { full += data.content; setRegeneratingContent(full); }
            } catch { /* ignore */ }
          }
        }
      }
    } catch (e) {
      console.error("Regenerate error:", e);
    } finally {
      queryClient.invalidateQueries({ queryKey: getListOpenaiMessagesQueryKey(id) });
      setIsRegenerating(false);
      setRegeneratingContent("");
    }
  };

  const isInitialLoading = !!id && (isLoadingConv || isLoadingMsgs);

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-background text-foreground">
      {/* Sidebar — hidden on mobile unless sidebarOpen, always visible on md+ */}
      <div className="hidden md:flex md:flex-shrink-0 md:h-full">
        <Sidebar currentId={id} />
      </div>

      {/* Mobile sidebar overlay */}
      <div className="md:hidden">
        <Sidebar
          currentId={id}
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
        />
      </div>

      {/* Main content */}
      <main className="flex flex-1 flex-col relative overflow-hidden min-w-0">
        {/* Mobile top bar */}
        <div className="flex items-center gap-3 border-b px-4 py-3 md:hidden bg-background/80 backdrop-blur-sm flex-shrink-0">
          <button
            onClick={() => setSidebarOpen(true)}
            data-testid="button-open-sidebar"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <Sparkles className="h-4 w-4 text-primary flex-shrink-0" />
            <span className="font-semibold text-sm truncate">
              {conversation?.title ?? "Aura AI"}
            </span>
          </div>
        </div>

        {isInitialLoading ? (
          <div className="flex-1 flex items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary opacity-50" />
          </div>
        ) : !id ? (
          /* Welcome / mode picker */
          <div className="flex-1 flex flex-col items-center justify-center p-6 overflow-y-auto">
            <div className="mb-6 flex h-14 w-14 md:h-16 md:w-16 items-center justify-center rounded-2xl bg-primary/20 text-primary border border-primary/30 shadow-[0_0_30px_-5px_hsl(var(--primary)/0.5)]">
              <Sparkles className="h-7 w-7 md:h-8 md:w-8" />
            </div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight mb-2 text-center">
              Welcome to Aura AI
            </h1>
            <p className="text-muted-foreground max-w-md text-center mb-8 md:mb-12 text-sm md:text-base">
              Your intelligent, responsive command center. Choose a mode below and start exploring.
            </p>

            <div className="grid grid-cols-2 gap-3 md:gap-4 w-full max-w-2xl">
              {[
                { icon: MessageSquare, title: "Chat", desc: "General assistant for everyday tasks", mode: "chat" },
                { icon: Code, title: "Coding", desc: "Expert programming and architecture", mode: "coding" },
                { icon: Brain, title: "Reasoning", desc: "Deep analytical problem solving", mode: "reasoning" },
                { icon: Sparkles, title: "Aura", desc: "Creative and immersive personality", mode: "aura" },
              ].map((m) => (
                <div
                  key={m.mode}
                  data-testid={`button-quick-mode-${m.mode}`}
                  className="flex flex-col gap-2 rounded-xl border bg-card p-4 md:p-5 text-card-foreground shadow-sm hover:border-primary/50 transition-colors cursor-pointer active:scale-[0.98]"
                  onClick={() => handleSend("Hello!", m.mode)}
                >
                  <m.icon className="h-5 w-5 text-primary" />
                  <h3 className="font-semibold text-sm">{m.title}</h3>
                  <p className="text-xs text-muted-foreground leading-relaxed hidden sm:block">
                    {m.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          /* Message list */
          <div ref={scrollRef} className="flex-1 overflow-y-auto scroll-smooth">
            <div className="min-h-full flex flex-col pt-4 md:pt-8 pb-36">
              {messages.map((msg, idx) => {
                const isLastAssistant =
                  msg.role === "assistant" && idx === messages.length - 1;
                return (
                  <MessageBubble
                    key={msg.id}
                    role={msg.role}
                    content={msg.content}
                    imageBase64={msg.imageBase64}
                    imageMediaType={msg.imageMediaType}
                    conversationId={id}
                    onRegenerate={isLastAssistant ? handleRegenerate : undefined}
                  />
                );
              })}

              {optimisticUserMessage && (
                <MessageBubble
                  role="user"
                  content={optimisticUserMessage}
                  imageBase64={optimisticImageBase64}
                  imageMediaType={optimisticImageMediaType}
                />
              )}

              {(isStreaming || isRegenerating) && (
                <MessageBubble
                  role="assistant"
                  content={isRegenerating ? regeneratingContent : streamingContent}
                  isStreaming={true}
                />
              )}
            </div>
          </div>
        )}

        {/* Floating input */}
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-background via-background to-transparent pt-10 pointer-events-none">
          <div className="pointer-events-auto">
            <ChatInput onSend={handleSend} disabled={isStreaming} />
          </div>
        </div>
      </main>
    </div>
  );
}
