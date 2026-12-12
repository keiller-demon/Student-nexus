import { useState, useEffect, useRef } from "react";
import { useParams, Link } from "wouter";
import { formatDistanceToNow } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListChatMessages,
  getListChatMessagesQueryKey,
  useSendChatMessage,
  useListChatConversations,
  getListChatConversationsQueryKey
} from "@workspace/api-client-react";
import { useAuth } from "@workspace/replit-auth-web";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, ArrowLeft, Send } from "lucide-react";

export default function ChatConversation() {
  const { id } = useParams();
  const conversationId = Number(id);
  const { user } = useAuth();
  const [content, setContent] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();

  const { data: conversations, isLoading: convLoading } = useListChatConversations({
    query: { queryKey: getListChatConversationsQueryKey() }
  });

  const conversation = conversations?.find(c => c.id === conversationId);

  const { data: messages, isLoading: msgLoading } = useListChatMessages(conversationId, {
    query: { enabled: !!conversationId, queryKey: getListChatMessagesQueryKey(conversationId), refetchInterval: 3000 }
  });

  const sendMessage = useSendChatMessage();

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || !user) return;

    sendMessage.mutate({ id: conversationId, data: { content } }, {
      onSuccess: () => {
        setContent("");
        queryClient.invalidateQueries({ queryKey: getListChatMessagesQueryKey(conversationId) });
        queryClient.invalidateQueries({ queryKey: getListChatConversationsQueryKey() });
      }
    });
  };

  if (convLoading || (msgLoading && !messages)) {
    return (
      <div className="flex justify-center items-center h-[calc(100dvh-8rem)]">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto bg-card border rounded-2xl shadow-sm overflow-hidden h-[calc(100dvh-8rem)] flex flex-col">
      <div className="p-3 sm:p-4 border-b bg-muted/10 flex items-center gap-3 shrink-0">
        <Link href="/chat">
          <Button variant="ghost" size="icon" className="shrink-0 -ml-2 text-muted-foreground hover:text-foreground">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </Link>
        {conversation?.otherUser && (
          <Link href={`/profile/${conversation.otherUser.id}`} className="flex items-center gap-3 hover:opacity-80 transition-opacity">
            <Avatar className="h-10 w-10 border border-primary/20">
              <AvatarImage src={conversation.otherUser.profileImageUrl || undefined} />
              <AvatarFallback className="bg-primary/10 text-primary">
                {conversation.otherUser.displayName.substring(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-semibold text-sm leading-tight">{conversation.otherUser.displayName}</h2>
                <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 border font-semibold bg-primary/10 text-primary border-primary/30 shrink-0">
                  #glob no 1
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">Student</p>
            </div>
          </Link>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 bg-gray-50/50">
        {messages && messages.length > 0 ? (
          messages.map((msg) => {
            const isMe = msg.senderId === user?.id;
            return (
              <div key={msg.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[75%] rounded-2xl px-4 py-2 ${
                    isMe
                      ? 'bg-primary text-primary-foreground rounded-br-sm'
                      : 'bg-card border shadow-sm text-foreground rounded-bl-sm'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <span className="font-medium text-xs">{isMe ? "You" : conversation?.otherUser?.displayName ?? "Student"}</span>
                    {!isMe && (
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 border font-semibold bg-primary/10 text-primary border-primary/30 shrink-0">
                        #glob no 1
                      </Badge>
                    )}
                  </div>
                  <p className="whitespace-pre-wrap text-sm">{msg.content}</p>
                </div>
                <span className="text-[10px] text-muted-foreground mt-1 mx-1">
                  {formatDistanceToNow(new Date(msg.createdAt), { addSuffix: true })}
                </span>
              </div>
            );
          })
        ) : (
          <div className="h-full flex items-center justify-center">
            <p className="text-muted-foreground text-sm text-center">
              No messages yet.<br/>Say hi to start the conversation!
            </p>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-3 sm:p-4 border-t bg-card shrink-0">
        <form onSubmit={handleSend} className="flex gap-2 items-end">
          <Input
            placeholder="Type a message..."
            className="flex-1 bg-muted/30 focus-visible:ring-primary/50 rounded-xl"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            data-testid="input-chat-message"
          />
          <Button
            type="submit"
            disabled={!content.trim() || sendMessage.isPending}
            size="icon"
            className="rounded-xl shrink-0 bg-primary hover:bg-primary/90 transition-colors h-10 w-10"
            data-testid="button-send-message"
          >
            {sendMessage.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </Button>
        </form>
      </div>
    </div>
  );
}
