import { Link } from "wouter";
import { formatDistanceToNow } from "date-fns";
import {
  useListChatConversations,
  getListChatConversationsQueryKey,
} from "@workspace/api-client-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, MessageSquare, Plus, Search } from "lucide-react";
import { useState } from "react";

export default function ChatInbox() {
  const { data, isLoading } = useListChatConversations({ query: { queryKey: getListChatConversationsQueryKey() } });
  const [search, setSearch] = useState("");

  const filteredConversations = (data ?? []).filter(conv =>
    !search || conv.otherUser?.displayName.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="max-w-3xl mx-auto bg-card border rounded-2xl shadow-sm overflow-hidden h-[calc(100dvh-8rem)] flex flex-col">
      <div className="p-4 border-b bg-muted/10 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-primary" />
          <h1 className="text-xl font-bold">Messages</h1>
        </div>
        <Button size="sm" disabled className="opacity-50" title="Visit a profile to start a chat">
          <Plus className="w-4 h-4 mr-2" />
          New Chat
        </Button>
      </div>

      <div className="p-4 border-b">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search conversations..."
            className="pl-9 bg-muted/30"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="flex justify-center p-8">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : filteredConversations.length > 0 ? (
          <div className="divide-y divide-border/50">
            {filteredConversations.map((conv) => (
              <Link key={conv.id} href={`/chat/${conv.id}`}>
                <div className="p-4 hover:bg-muted/30 cursor-pointer transition-colors flex items-center gap-4 group">
                  <Avatar className="h-12 w-12 border border-primary/10 group-hover:border-primary/30 transition-colors">
                    <AvatarImage src={conv.otherUser?.profileImageUrl || undefined} />
                    <AvatarFallback className="bg-primary/10 text-primary font-medium">
                      {conv.otherUser?.displayName?.substring(0, 2).toUpperCase() || "??"}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-baseline mb-1">
                      <h3 className="font-semibold text-sm truncate group-hover:text-primary transition-colors">
                        {conv.otherUser?.displayName || "Unknown User"}
                      </h3>
                      <span className="text-xs text-muted-foreground whitespace-nowrap ml-2">
                        {conv.lastMessageAt ? formatDistanceToNow(new Date(conv.lastMessageAt), { addSuffix: true }) : ''}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground truncate">
                      {conv.lastMessage || "No messages yet"}
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="text-center p-12 h-full flex flex-col items-center justify-center">
            <MessageSquare className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-30" />
            <h3 className="text-lg font-medium text-foreground mb-1">No conversations</h3>
            <p className="text-sm text-muted-foreground max-w-[250px] mx-auto">
              {search ? "No matches found." : "When you message other students, your conversations will appear here."}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
