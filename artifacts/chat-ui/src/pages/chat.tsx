import { useState, useRef, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { useGetOpenaiConversation, useListOpenaiMessages, useCreateOpenaiConversation, getGetOpenaiConversationQueryKey, getListOpenaiMessagesQueryKey, getListOpenaiConversationsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Sidebar } from "@/components/layout/sidebar";
import { MessageBubble } from "@/components/chat/message-bubble";
import { ChatInput } from "@/components/chat/chat-input";
import { Sparkles, Loader2, MessageSquare, Code, Brain } from "lucide-react";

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

  const { data: conversation, isLoading: isLoadingConv } = useGetOpenaiConversation(id || 0, {
    query: { enabled: !!id, queryKey: getGetOpenaiConversationQueryKey(id || 0) }
  });

  const { data: messages = [], isLoading: isLoadingMsgs } = useListOpenaiMessages(id || 0, {
    query: { enabled: !!id, queryKey: getListOpenaiMessagesQueryKey(id || 0) }
  });

  const createMutation = useCreateOpenaiConversation({
    mutation: {
      onSuccess: (newConv) => {
        queryClient.invalidateQueries({ queryKey: getListOpenaiConversationsQueryKey() });
      }
    }
  });

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, streamingContent, optimisticUserMessage, isStreaming]);

  const handleSend = async (content: string, mode: string, imageBase64?: string, imageMediaType?: string) => {
    let targetId = id;
    
    // Create conversation if it doesn't exist
    if (!targetId) {
      try {
        const newConv = await createMutation.mutateAsync({
          data: { title: content.slice(0, 40) + "...", mode }
        });
        targetId = newConv.id;
        setLocation(`/c/${targetId}`, { replace: true });
      } catch (e) {
        console.error("Failed to create conversation", e);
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
        const lines = chunk.split("\n").filter(line => line.trim() !== "");

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));
              if (data.done) {
                break;
              }
              if (data.content) {
                fullContent += data.content;
                setStreamingContent(fullContent);
              }
            } catch (e) {
              // Ignore parse errors for incomplete chunks
            }
          }
        }
      }
    } catch (error) {
      console.error("Streaming error:", error);
    } finally {
      // Invalidate messages list to get final saved state
      queryClient.invalidateQueries({ queryKey: getListOpenaiMessagesQueryKey(targetId!) });
      setIsStreaming(false);
      setStreamingContent("");
      setOptimisticUserMessage("");
      setOptimisticImageBase64(undefined);
      setOptimisticImageMediaType(undefined);
    }
  };

  const isInitialLoading = !!id && (isLoadingConv || isLoadingMsgs);

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-background text-foreground">
      <Sidebar currentId={id} />
      
      <main className="flex flex-1 flex-col relative overflow-hidden">
        {isInitialLoading ? (
          <div className="flex-1 flex items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary opacity-50" />
          </div>
        ) : !id ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8">
            <div className="mb-8 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/20 text-primary border border-primary/30 shadow-[0_0_30px_-5px_hsl(var(--primary)/0.5)]">
              <Sparkles className="h-8 w-8" />
            </div>
            <h1 className="text-3xl font-bold tracking-tight mb-2">Welcome to Aura AI</h1>
            <p className="text-muted-foreground max-w-md text-center mb-12">
              Your intelligent, responsive command center. Choose a mode below and start exploring.
            </p>
            
            <div className="grid grid-cols-2 gap-4 max-w-2xl w-full">
              {[
                { icon: MessageSquare, title: "Chat", desc: "General assistant for everyday tasks", mode: "chat" },
                { icon: Code, title: "Coding", desc: "Expert programming and architecture", mode: "coding" },
                { icon: Brain, title: "Reasoning", desc: "Deep analytical problem solving", mode: "reasoning" },
                { icon: Sparkles, title: "Aura", desc: "Creative and immersive personality", mode: "aura" },
              ].map((m) => (
                <div key={m.mode} className="flex flex-col gap-2 rounded-xl border bg-card p-5 text-card-foreground shadow-sm hover:border-primary/50 transition-colors cursor-pointer" onClick={() => handleSend("Hello!", m.mode)}>
                  <m.icon className="h-5 w-5 text-primary" />
                  <h3 className="font-semibold text-sm">{m.title}</h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">{m.desc}</p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div ref={scrollRef} className="flex-1 overflow-y-auto scroll-smooth">
            <div className="min-h-full flex flex-col pt-8 pb-32">
              {messages.map((msg) => (
                <MessageBubble
                  key={msg.id}
                  role={msg.role}
                  content={msg.content}
                  imageBase64={msg.imageBase64}
                  imageMediaType={msg.imageMediaType}
                />
              ))}
              
              {optimisticUserMessage && (
                <MessageBubble
                  role="user"
                  content={optimisticUserMessage}
                  imageBase64={optimisticImageBase64}
                  imageMediaType={optimisticImageMediaType}
                />
              )}
              
              {isStreaming && (
                <MessageBubble role="assistant" content={streamingContent} isStreaming={true} />
              )}
            </div>
          </div>
        )}

        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-background via-background to-transparent pt-10">
          <ChatInput onSend={handleSend} disabled={isStreaming} />
        </div>
      </main>
    </div>
  );
}
