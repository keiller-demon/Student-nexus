import { useState, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListOpenaiConversations,
  getListOpenaiConversationsQueryKey,
  useCreateOpenaiConversation,
  useGetOpenaiConversation,
  getGetOpenaiConversationQueryKey,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2, BrainCircuit, Plus, Send, MessageSquare, ImagePlus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

export default function AiChat() {
  const [activeId, setActiveId] = useState<number | null>(null);
  const [input, setInput] = useState("");
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [streamingMessage, setStreamingMessage] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: convList, isLoading: listLoading } = useListOpenaiConversations({
    query: { queryKey: getListOpenaiConversationsQueryKey() },
  });

  const { data: activeConv, isLoading: convLoading } = useGetOpenaiConversation(
    activeId as number,
    { query: { enabled: !!activeId, queryKey: getGetOpenaiConversationQueryKey(activeId as number) } },
  );

  const createConv = useCreateOpenaiConversation();

  useEffect(() => {
    if (!activeId && convList && convList.length > 0) {
      setActiveId(convList[0].id);
    }
  }, [convList, activeId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeConv?.messages, streamingMessage]);

  const handleNewChat = () => {
    createConv.mutate(
      { data: { title: "New Study Session" } },
      {
        onSuccess: (newConv) => {
          setActiveId(newConv.id);
          queryClient.invalidateQueries({ queryKey: getListOpenaiConversationsQueryKey() });
        },
      },
    );
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast({ title: "Image must be under 5MB", variant: "destructive" });
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => setImagePreview(ev.target?.result as string);
    reader.readAsDataURL(file);
  };

  const clearImage = () => {
    setImagePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!input.trim() && !imagePreview) || !activeId || isStreaming) return;

    const userMessage = input.trim();
    const userImage = imagePreview;
    setInput("");
    setImagePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    setIsStreaming(true);
    setStreamingMessage("");

    // Optimistically add user message
    queryClient.setQueryData(getGetOpenaiConversationQueryKey(activeId), (old: any) => {
      if (!old) return old;
      return {
        ...old,
        messages: [
          ...old.messages,
          {
            id: Date.now(),
            conversationId: activeId,
            role: "user",
            content: userMessage || (userImage ? "Image attached" : ""),
            imageUrl: userImage,
            createdAt: new Date().toISOString(),
          },
        ],
      };
    });

    try {
      const response = await fetch(`/api/openai/conversations/${activeId}/messages`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: userMessage, imageUrl: userImage ?? undefined }),
      });

      if (!response.ok) throw new Error("Failed to send message");

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split("\n");

          for (const line of lines) {
            if (line.startsWith("data: ")) {
              const dataStr = line.replace("data: ", "").trim();
              if (!dataStr || dataStr === "[DONE]") continue;
              try {
                const data = JSON.parse(dataStr);
                if (data.done) {
                  queryClient.invalidateQueries({
                    queryKey: getGetOpenaiConversationQueryKey(activeId),
                  });
                  break;
                }
                if (data.content) {
                  setStreamingMessage((prev) => prev + data.content);
                }
              } catch {}
            }
          }
        }
      }
    } catch {
      toast({ title: "Failed to send message", variant: "destructive" });
    } finally {
      setIsStreaming(false);
      setStreamingMessage("");
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend(e as any);
    }
  };

  return (
    <div className="max-w-5xl mx-auto bg-card border rounded-2xl shadow-sm overflow-hidden h-[calc(100dvh-8rem)] flex">
      {/* Sidebar */}
      <div className="w-64 border-r bg-muted/10 flex-col hidden md:flex">
        <div className="p-4 border-b">
          <Button onClick={handleNewChat} className="w-full gap-2" disabled={createConv.isPending}>
            {createConv.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Plus className="w-4 h-4" />
            )}
            New Chat
          </Button>
        </div>
        <ScrollArea className="flex-1">
          <div className="p-2 space-y-1">
            {listLoading ? (
              <div className="flex justify-center p-4">
                <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
              </div>
            ) : (
              convList?.map((conv) => (
                <button
                  key={conv.id}
                  onClick={() => setActiveId(conv.id)}
                  className={cn(
                    "w-full text-left px-3 py-2 rounded-lg text-sm truncate transition-colors flex items-center gap-2",
                    activeId === conv.id
                      ? "bg-primary/10 text-primary font-medium"
                      : "hover:bg-muted text-muted-foreground",
                  )}
                >
                  <MessageSquare className="w-4 h-4 shrink-0" />
                  <span className="truncate">{conv.title || "Study Session"}</span>
                </button>
              ))
            )}
          </div>
        </ScrollArea>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col min-w-0 bg-card">
        <div className="p-4 border-b flex items-center gap-3 bg-card z-10 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
            <BrainCircuit className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h2 className="font-semibold text-foreground">AI Study Assistant</h2>
            <p className="text-xs text-muted-foreground">Ask anything — supports text and images</p>
          </div>
          {/* Phone: conversation switcher */}
          <div className="ml-auto flex items-center gap-2 md:hidden">
            {!!convList?.length && (
              <select
                aria-label="Choose a chat"
                className="max-w-28 rounded-md border bg-card px-2 py-2 text-sm"
                value={activeId ?? ""}
                onChange={(e) => e.target.value && setActiveId(Number(e.target.value))}
              >
                <option value="">Chats</option>
                {convList.map((c) => (
                  <option key={c.id} value={c.id}>{c.title || "Study Session"}</option>
                ))}
              </select>
            )}
            <Button size="icon" aria-label="New chat" onClick={handleNewChat} disabled={createConv.isPending}>
              <Plus className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Chat History */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {convLoading && activeId ? (
            <div className="flex justify-center p-8">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : !activeId ? (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto">
              <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                <BrainCircuit className="w-8 h-8 text-primary" />
              </div>
              <h3 className="text-xl font-bold mb-2">Your AI Study Buddy</h3>
              <p className="text-muted-foreground mb-2">
                Ask questions, request explanations, or get help with your assignments.
              </p>
              <p className="text-sm text-muted-foreground mb-6">
                You can also attach images — diagrams, problems, notes!
              </p>
              <Button onClick={handleNewChat}>Start a Conversation</Button>
            </div>
          ) : (
            <>
              {(activeConv as any)?.messages.map((msg: any, idx: number) => (
                <div
                  key={msg.id || idx}
                  className={cn(
                    "flex gap-4 max-w-[85%]",
                    msg.role === "user" ? "ml-auto flex-row-reverse" : "",
                  )}
                >
                  <div
                    className={cn(
                      "w-8 h-8 shrink-0 rounded-lg flex items-center justify-center mt-1",
                      msg.role === "user"
                        ? "bg-muted"
                        : "bg-primary text-primary-foreground",
                    )}
                  >
                    {msg.role === "user" ? <UserIcon /> : <BrainCircuit className="w-5 h-5" />}
                  </div>
                  <div
                    className={cn(
                      "px-4 py-3 rounded-2xl text-sm leading-relaxed space-y-2",
                      msg.role === "user"
                        ? "bg-muted text-foreground"
                        : "bg-primary/5 border text-foreground",
                    )}
                  >
                    {msg.imageUrl && (
                      <div className="rounded-lg overflow-hidden border max-w-xs">
                        <img
                          src={msg.imageUrl}
                          alt="Attached"
                          className="w-full h-auto max-h-48 object-contain"
                        />
                      </div>
                    )}
                    {msg.content && (
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                    )}
                  </div>
                </div>
              ))}

              {isStreaming && streamingMessage && (
                <div className="flex gap-4 max-w-[85%]">
                  <div className="w-8 h-8 shrink-0 rounded-lg flex items-center justify-center mt-1 bg-primary text-primary-foreground">
                    <BrainCircuit className="w-5 h-5" />
                  </div>
                  <div className="px-4 py-3 rounded-2xl text-sm whitespace-pre-wrap leading-relaxed bg-primary/5 border text-foreground">
                    {streamingMessage}
                    <span className="inline-block w-1.5 h-4 ml-1 bg-primary animate-pulse align-middle" />
                  </div>
                </div>
              )}

              {isStreaming && !streamingMessage && (
                <div className="flex gap-4">
                  <div className="w-8 h-8 shrink-0 rounded-lg flex items-center justify-center bg-primary text-primary-foreground">
                    <BrainCircuit className="w-5 h-5" />
                  </div>
                  <div className="px-4 py-3 rounded-2xl bg-primary/5 border flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce [animation-delay:-0.3s]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce [animation-delay:-0.15s]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce" />
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </>
          )}
        </div>

        {/* Input Area */}
        {activeId && (
          <div className="p-4 border-t bg-card shrink-0">
            {imagePreview && (
              <div className="relative mb-2 inline-block">
                <img
                  src={imagePreview}
                  alt="Preview"
                  className="h-20 w-auto rounded-lg border object-cover"
                />
                <button
                  type="button"
                  className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 transition-colors"
                  onClick={clearImage}
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}
            <form onSubmit={handleSend} className="flex items-end gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleImageSelect}
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="shrink-0 h-10 w-10"
                onClick={() => fileInputRef.current?.click()}
                disabled={isStreaming}
                title="Attach image"
              >
                <ImagePlus className="w-4 h-4" />
              </Button>
              <Textarea
                placeholder="Ask your study assistant... (Shift+Enter for new line)"
                className="flex-1 min-h-[40px] max-h-32 resize-none rounded-xl bg-muted/50 border-muted-foreground/20 focus-visible:ring-primary/50 py-2.5"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={isStreaming}
                rows={1}
              />
              <Button
                type="submit"
                size="icon"
                disabled={(!input.trim() && !imagePreview) || isStreaming}
                className="shrink-0 h-10 w-10 rounded-xl"
              >
                {isStreaming ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </Button>
            </form>
            <p className="text-center text-[10px] text-muted-foreground mt-2">
              AI can make mistakes. Verify important study information.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function UserIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}
