import { useState } from "react";
import { useParams, Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import {
  useGetPost,
  getGetPostQueryKey,
  useListPostComments,
  getListPostCommentsQueryKey,
  useCreateComment,
  useTogglePostLike,
  useTogglePostSave,
} from "@workspace/api-client-react";
import { PostCard } from "@/components/post-card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@workspace/replit-auth-web";
import { Loader2, ArrowLeft, MessageCircle, Trash2, Flag } from "lucide-react";

export default function PostDetail() {
  const { id } = useParams();
  const postId = Number(id);
  const [content, setContent] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const [deletingCommentId, setDeletingCommentId] = useState<number | null>(null);
  const [reportingCommentId, setReportingCommentId] = useState<number | null>(null);
  const [reportReason, setReportReason] = useState("");
  const [isDeletingComment, setIsDeletingComment] = useState(false);
  const [isReportingComment, setIsReportingComment] = useState(false);

  const { data: post, isLoading: postLoading } = useGetPost(postId, {
    query: { enabled: !!postId, queryKey: getGetPostQueryKey(postId) }
  });

  const { data: comments, isLoading: commentsLoading } = useListPostComments(postId, {
    query: { enabled: !!postId, queryKey: getListPostCommentsQueryKey(postId) }
  });

  const createComment = useCreateComment();
  const toggleLike = useTogglePostLike();
  const toggleSave = useTogglePostSave();

  const handleLike = () => {
    toggleLike.mutate({ id: postId }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetPostQueryKey(postId) });
      }
    });
  };

  const handleSave = () => {
    toggleSave.mutate({ id: postId }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetPostQueryKey(postId) });
      }
    });
  };

  const handleCreateComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;

    createComment.mutate({ id: postId, data: { content } }, {
      onSuccess: () => {
        setContent("");
        toast({ title: "Comment posted" });
        queryClient.invalidateQueries({ queryKey: getListPostCommentsQueryKey(postId) });
        queryClient.invalidateQueries({ queryKey: getGetPostQueryKey(postId) });
      },
      onError: () => {
        toast({ title: "Failed to post comment", variant: "destructive" });
      }
    });
  };

  const handleDeleteComment = async () => {
    if (!deletingCommentId) return;
    setIsDeletingComment(true);
    try {
      const res = await fetch(`/api/comments/${deletingCommentId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed");
      toast({ title: "Comment deleted" });
      setDeletingCommentId(null);
      queryClient.invalidateQueries({ queryKey: getListPostCommentsQueryKey(postId) });
      queryClient.invalidateQueries({ queryKey: getGetPostQueryKey(postId) });
    } catch {
      toast({ title: "Failed to delete comment", variant: "destructive" });
    } finally {
      setIsDeletingComment(false);
    }
  };

  const handleReportComment = async () => {
    if (!reportingCommentId || !reportReason.trim()) return;
    setIsReportingComment(true);
    try {
      const res = await fetch(`/api/comments/${reportingCommentId}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reportReason.trim() }),
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: "Report submitted", description: "A moderator will review this comment." });
      setReportingCommentId(null);
      setReportReason("");
    } catch {
      toast({ title: "Failed to submit report", variant: "destructive" });
    } finally {
      setIsReportingComment(false);
    }
  };

  if (postLoading) {
    return (
      <div className="flex justify-center p-12">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!post) {
    return (
      <div className="text-center p-12">
        <h3 className="text-lg font-medium mb-2">Post not found</h3>
        <Link href="/">
          <Button variant="outline">Go back home</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <Link href="/">
        <Button variant="ghost" className="mb-2 -ml-3 text-muted-foreground">
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Feed
        </Button>
      </Link>

      <PostCard
        post={post}
        onLike={handleLike}
        onSave={handleSave}
        onDelete={() => {
          queryClient.invalidateQueries({ queryKey: getGetPostQueryKey(postId) });
        }}
      />

      <div className="bg-card border rounded-xl p-5 shadow-sm mt-6">
        <h3 className="font-semibold mb-4 flex items-center gap-2">
          <MessageCircle className="w-5 h-5 text-primary" />
          Responses
        </h3>

        <form onSubmit={handleCreateComment} className="mb-8">
          <Textarea
            placeholder="Add to the discussion..."
            className="min-h-[80px] mb-3 resize-none bg-background focus-visible:ring-primary/50"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            data-testid="input-comment-content"
          />
          <div className="flex justify-end">
            <Button
              type="submit"
              disabled={!content.trim() || createComment.isPending}
              data-testid="button-submit-comment"
            >
              {createComment.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Reply
            </Button>
          </div>
        </form>

        <div className="space-y-5">
          {commentsLoading ? (
            <div className="flex justify-center p-4">
              <Loader2 className="w-6 h-6 animate-spin text-primary/60" />
            </div>
          ) : comments && comments.length > 0 ? (
            comments.map((comment) => (
              <div key={comment.id} className="flex gap-3">
                <Link href={`/profile/${comment.authorId}`}>
                  <Avatar className="h-8 w-8 cursor-pointer">
                    <AvatarImage src={comment.author.profileImageUrl || undefined} />
                    <AvatarFallback className="bg-primary/10 text-primary text-xs">
                      {comment.author.displayName.substring(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                </Link>
                <div className="flex-1 bg-muted/30 p-3 rounded-xl border border-muted">
                  <div className="flex items-baseline justify-between mb-1 gap-2">
                    <Link href={`/profile/${comment.authorId}`}>
                      <span className="font-medium text-sm cursor-pointer hover:underline">
                        {comment.author.displayName}
                      </span>
                    </Link>
                    <div className="flex items-center gap-1">
                      <span className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(comment.createdAt), { addSuffix: true })}
                      </span>
                      {user && (
                        <div className="flex items-center gap-1 ml-1">
                          {user.id === comment.authorId ? (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6 text-muted-foreground hover:text-destructive"
                              onClick={() => setDeletingCommentId(comment.id)}
                              title="Delete comment"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          ) : (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6 text-muted-foreground hover:text-orange-500"
                              onClick={() => setReportingCommentId(comment.id)}
                              title="Report comment"
                            >
                              <Flag className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                  <p className="text-sm text-foreground whitespace-pre-wrap">{comment.content}</p>
                </div>
              </div>
            ))
          ) : (
            <div className="text-center py-6">
              <p className="text-muted-foreground text-sm">No responses yet. Be the first to reply!</p>
            </div>
          )}
        </div>
      </div>

      <AlertDialog open={!!deletingCommentId} onOpenChange={(open) => { if (!open) setDeletingCommentId(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this comment?</AlertDialogTitle>
            <AlertDialogDescription>This action cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive hover:bg-destructive/90 text-destructive-foreground"
              onClick={handleDeleteComment}
              disabled={isDeletingComment}
            >
              {isDeletingComment ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={!!reportingCommentId} onOpenChange={(open) => { if (!open) { setReportingCommentId(null); setReportReason(""); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Report this comment</DialogTitle>
            <DialogDescription>
              Describe why you're reporting this comment. A moderator will review it.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            placeholder="Describe the issue..."
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value)}
            className="min-h-[100px] resize-none"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => { setReportingCommentId(null); setReportReason(""); }}>
              Cancel
            </Button>
            <Button onClick={handleReportComment} disabled={!reportReason.trim() || isReportingComment}>
              {isReportingComment ? "Submitting..." : "Submit Report"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
