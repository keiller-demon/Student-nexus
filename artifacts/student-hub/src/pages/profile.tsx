import { useState } from "react";
import { useParams, useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { useQuery } from "@tanstack/react-query";
import {
  useGetUserProfile,
  getGetUserProfileQueryKey,
  useListUserPosts,
  getListUserPostsQueryKey,
  useTogglePostLike,
  useTogglePostSave,
  useCreateChatConversation,
  getListChatConversationsQueryKey,
} from "@workspace/api-client-react";
import { PostCard } from "@/components/post-card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@workspace/replit-auth-web";
import { Loader2, CalendarDays, FileText, MessageSquare, UserX, UserCheck, Flag, ShieldAlert } from "lucide-react";
import { format } from "date-fns";

export default function Profile() {
  const { id } = useParams();
  const userId = id!;
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuth();
  const { toast } = useToast();

  const [showReportDialog, setShowReportDialog] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [isReporting, setIsReporting] = useState(false);
  const [isTogglingBlock, setIsTogglingBlock] = useState(false);
  const [isStartingChat, setIsStartingChat] = useState(false);
  const createConversation = useCreateChatConversation();

  const { data: profile, isLoading: profileLoading } = useGetUserProfile(userId, {
    query: { enabled: !!userId, queryKey: getGetUserProfileQueryKey(userId) }
  });

  const { data: posts, isLoading: postsLoading } = useListUserPosts(userId, {
    query: { enabled: !!userId, queryKey: getListUserPostsQueryKey(userId) }
  });

  const { data: blockStatus, refetch: refetchBlock } = useQuery({
    queryKey: ["block-status", userId],
    queryFn: async () => {
      const res = await fetch(`/api/users/${userId}/block`);
      if (!res.ok) return { blocked: false };
      return res.json() as Promise<{ blocked: boolean }>;
    },
    enabled: !!currentUser && currentUser.id !== userId,
  });

  const toggleLike = useTogglePostLike();
  const toggleSave = useTogglePostSave();

  const handleLike = (postId: number) => {
    toggleLike.mutate({ id: postId }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListUserPostsQueryKey(userId) });
      }
    });
  };

  const handleSave = (postId: number) => {
    toggleSave.mutate({ id: postId }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListUserPostsQueryKey(userId) });
      }
    });
  };

  const handleToggleBlock = async () => {
    setIsTogglingBlock(true);
    try {
      const isBlocked = blockStatus?.blocked;
      const res = await fetch(`/api/users/${userId}/block`, {
        method: isBlocked ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
      });
      if (!res.ok) throw new Error("Failed");
      await refetchBlock();
      toast({ title: isBlocked ? "User unblocked" : "User blocked" });
    } catch {
      toast({ title: "Action failed", variant: "destructive" });
    } finally {
      setIsTogglingBlock(false);
    }
  };

  // Opens the existing conversation with this user, or creates one, then
  // navigates straight into it. The server reuses an existing chat if present.
  const handleMessage = () => {
    setIsStartingChat(true);
    createConversation.mutate(
      { data: { recipientId: userId } },
      {
        onSuccess: (conversation) => {
          queryClient.invalidateQueries({ queryKey: getListChatConversationsQueryKey() });
          setLocation(`/chat/${conversation.id}`);
        },
        onError: () => {
          toast({
            title: "Couldn't start the chat",
            description: "You can't message this user right now.",
            variant: "destructive",
          });
        },
        onSettled: () => setIsStartingChat(false),
      }
    );
  };

  const handleReport = async () => {
    if (!reportReason.trim()) return;
    setIsReporting(true);
    try {
      const res = await fetch(`/api/users/${userId}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reportReason.trim() }),
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: "Report submitted", description: "A moderator will review this account." });
      setShowReportDialog(false);
      setReportReason("");
    } catch {
      toast({ title: "Failed to submit report", variant: "destructive" });
    } finally {
      setIsReporting(false);
    }
  };

  const isOwnProfile = currentUser?.id === userId;
  const isBlocked = blockStatus?.blocked ?? false;

  if (profileLoading) {
    return (
      <div className="flex justify-center p-12">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="text-center p-12 bg-card rounded-2xl border shadow-sm max-w-2xl mx-auto mt-8">
        <h2 className="text-xl font-bold mb-2">User not found</h2>
        <p className="text-muted-foreground">The profile you're looking for doesn't exist.</p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <div className="bg-card border rounded-2xl p-6 sm:p-8 shadow-sm text-center relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-24 bg-primary/10"></div>
        <div className="relative z-10">
          <Avatar className="w-24 h-24 sm:w-32 sm:h-32 border-4 border-card mx-auto mb-4 shadow-sm bg-white">
            <AvatarImage src={profile.profileImageUrl || undefined} className="object-cover" />
            <AvatarFallback className="bg-primary/5 text-primary text-3xl">
              {profile.displayName.substring(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mb-2">{profile.displayName}</h1>
          {(profile as any).isBanned && (
            <div className="inline-flex items-center gap-1.5 text-xs text-red-600 bg-red-50 border border-red-200 rounded-full px-3 py-1 mb-3">
              <ShieldAlert className="w-3.5 h-3.5" />
              Suspended account
            </div>
          )}
          {profile.bio && <p className="text-muted-foreground mb-4 max-w-md mx-auto">{profile.bio}</p>}

          <div className="flex flex-wrap justify-center gap-4 text-sm font-medium text-muted-foreground mt-4">
            <div className="flex items-center gap-1.5 bg-muted/50 px-3 py-1.5 rounded-lg border">
              <FileText className="w-4 h-4 text-primary" />
              <span><strong className="text-foreground">{profile.postCount || 0}</strong> posts</span>
            </div>
            <div className="flex items-center gap-1.5 bg-muted/50 px-3 py-1.5 rounded-lg border">
              <CalendarDays className="w-4 h-4 text-primary" />
              <span>Joined {format(new Date(profile.createdAt), 'MMMM yyyy')}</span>
            </div>
          </div>

          {!isOwnProfile && currentUser && (
            <div className="flex flex-wrap justify-center gap-3 mt-6">
              {!isBlocked && (
                <Button
                  size="sm"
                  className="gap-2"
                  onClick={handleMessage}
                  disabled={isStartingChat}
                >
                  {isStartingChat ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <MessageSquare className="h-4 w-4" />
                  )}
                  Message
                </Button>
              )}
              <Button
                variant={isBlocked ? "default" : "outline"}
                size="sm"
                className={`gap-2 ${isBlocked ? "bg-muted text-foreground hover:bg-muted/80" : ""}`}
                onClick={handleToggleBlock}
                disabled={isTogglingBlock}
              >
                {isTogglingBlock ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : isBlocked ? (
                  <UserCheck className="h-4 w-4" />
                ) : (
                  <UserX className="h-4 w-4" />
                )}
                {isBlocked ? "Unblock" : "Block"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="gap-2 text-orange-600 border-orange-200 hover:bg-orange-50 hover:text-orange-700"
                onClick={() => setShowReportDialog(true)}
              >
                <Flag className="h-4 w-4" />
                Report
              </Button>
            </div>
          )}
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="text-xl font-bold tracking-tight px-1 flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-primary" />
          Recent Activity
        </h2>

        {postsLoading ? (
          <div className="flex justify-center p-8">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
          </div>
        ) : posts && posts.length > 0 ? (
          <div className="space-y-4">
            {posts.map(post => (
              <PostCard
                key={post.id}
                post={post}
                onLike={() => handleLike(post.id)}
                onSave={() => handleSave(post.id)}
                onDelete={() => queryClient.invalidateQueries({ queryKey: getListUserPostsQueryKey(userId) })}
              />
            ))}
          </div>
        ) : (
          <div className="text-center p-12 bg-card border rounded-xl shadow-sm">
            <p className="text-muted-foreground">This user hasn't posted anything yet.</p>
          </div>
        )}
      </div>

      <Dialog open={showReportDialog} onOpenChange={(open) => { if (!open) { setShowReportDialog(false); setReportReason(""); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Report this account</DialogTitle>
            <DialogDescription>
              Describe why you're reporting <strong>{profile.displayName}</strong>. A moderator will review this.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            placeholder="Describe the issue (e.g. harassment, spam, impersonation...)"
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value)}
            className="min-h-[100px] resize-none"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowReportDialog(false); setReportReason(""); }}>
              Cancel
            </Button>
            <Button onClick={handleReport} disabled={!reportReason.trim() || isReporting}>
              {isReporting ? "Submitting..." : "Submit Report"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
