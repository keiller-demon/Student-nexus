import { useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { Heart, MessageCircle, Bookmark, MoreHorizontal, Trash2, Flag } from "lucide-react";
import { Link } from "wouter";
import { PostWithAuthor } from "@workspace/api-client-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@workspace/replit-auth-web";

interface PostCardProps {
  post: PostWithAuthor;
  onLike?: () => void;
  onSave?: () => void;
  onDelete?: () => void;
  rank?: number;
}

const typeColors = {
  question: "bg-blue-100 text-blue-800 border-blue-200",
  note: "bg-emerald-100 text-emerald-800 border-emerald-200",
  tip: "bg-amber-100 text-amber-800 border-amber-200"
};

function getRankTag(rank: number) {
  if (rank === 1) return { label: "#glob no 1", cls: "bg-yellow-400 text-yellow-900 border-yellow-500" };
  if (rank === 2) return { label: "#glob no 2", cls: "bg-gray-300 text-gray-800 border-gray-400" };
  if (rank === 3) return { label: "#glob no 3", cls: "bg-amber-600 text-white border-amber-700" };
  if (rank <= 10) return { label: `#glob no ${rank}`, cls: "bg-primary/10 text-primary border-primary/30" };
  if (rank <= 25) return { label: `#glob no ${rank}`, cls: "bg-blue-50 text-blue-700 border-blue-200" };
  if (rank <= 50) return { label: `#glob no ${rank}`, cls: "bg-muted text-muted-foreground border-border" };
  return { label: `#glob no ${rank}`, cls: "bg-muted/50 text-muted-foreground border-border" };
}

export function PostCard({ post, onLike, onSave, onDelete, rank = 1 }: PostCardProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showReportDialog, setShowReportDialog] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [isReporting, setIsReporting] = useState(false);

  const isOwn = user?.id === post.authorId;

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/posts/${post.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed");
      toast({ title: "Post deleted" });
      setShowDeleteDialog(false);
      onDelete?.();
    } catch {
      toast({ title: "Failed to delete post", variant: "destructive" });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleReport = async () => {
    if (!reportReason.trim()) return;
    setIsReporting(true);
    try {
      const res = await fetch(`/api/posts/${post.id}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reportReason.trim() }),
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: "Report submitted", description: "Thank you. A moderator will review this post." });
      setShowReportDialog(false);
      setReportReason("");
    } catch {
      toast({ title: "Failed to submit report", variant: "destructive" });
    } finally {
      setIsReporting(false);
    }
  };

  return (
    <>
      <div className="bg-card border rounded-xl overflow-hidden transition-shadow hover:shadow-md">
        <div className="p-5">
          <div className="flex justify-between items-start mb-4 gap-3">
            <Link href={`/profile/${post.authorId}`} className="flex items-center gap-3 group min-w-0">
              <Avatar className="h-10 w-10 border border-primary/10 transition-transform group-hover:scale-105 shrink-0">
                <AvatarImage src={post.author.profileImageUrl || undefined} />
                <AvatarFallback className="bg-primary/5 text-primary">
                  {post.author.displayName.substring(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-medium text-sm group-hover:text-primary transition-colors truncate">
                    {post.author.displayName}
                  </p>
                  {rank && (
                    <Badge variant="outline" className={`text-[10px] px-1.5 py-0 h-4 border font-semibold shrink-0 ${getRankTag(rank).cls}`}>
                      {getRankTag(rank).label}
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  {formatDistanceToNow(new Date(post.createdAt), { addSuffix: true })}
                </p>
              </div>
            </Link>

            <div className="flex items-center gap-2 shrink-0">
              <Badge variant="outline" className={`capitalize ${typeColors[post.type]}`}>
                {post.type}
              </Badge>

              {user && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground">
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {isOwn ? (
                      <DropdownMenuItem
                        className="text-destructive focus:text-destructive focus:bg-destructive/10 gap-2"
                        onClick={() => setShowDeleteDialog(true)}
                      >
                        <Trash2 className="h-4 w-4" />
                        Delete post
                      </DropdownMenuItem>
                    ) : (
                      <DropdownMenuItem
                        className="gap-2"
                        onClick={() => setShowReportDialog(true)}
                      >
                        <Flag className="h-4 w-4" />
                        Report post
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          </div>

          <Link href={`/post/${post.id}`}>
            <div className="space-y-4 cursor-pointer group">
              <p className="text-foreground whitespace-pre-wrap leading-relaxed">
                {post.content}
              </p>
              {post.imageUrl && (
                <div className="rounded-lg overflow-hidden border bg-muted/30">
                  <img
                    src={post.imageUrl}
                    alt="Post attachment"
                    className="w-full h-auto max-h-96 object-cover"
                  />
                </div>
              )}
            </div>
          </Link>
        </div>

        <div className="px-5 py-3 border-t bg-muted/10 flex items-center justify-between">
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              className={`gap-2 ${post.liked ? "text-red-500 hover:text-red-600 hover:bg-red-50" : "text-muted-foreground"}`}
              onClick={onLike}
              data-testid={`button-like-${post.id}`}
            >
              <Heart className={`h-4 w-4 ${post.liked ? "fill-current" : ""}`} />
              <span className="text-xs font-medium">{post.likeCount || 0}</span>
            </Button>

            <Link href={`/post/${post.id}`}>
              <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground">
                <MessageCircle className="h-4 w-4" />
                <span className="text-xs font-medium">{post.commentCount || 0}</span>
              </Button>
            </Link>
          </div>

          <Button
            variant="ghost"
            size="sm"
            className={post.saved ? "text-primary hover:bg-primary/10" : "text-muted-foreground"}
            onClick={onSave}
            data-testid={`button-save-${post.id}`}
          >
            <Bookmark className={`h-4 w-4 ${post.saved ? "fill-current" : ""}`} />
          </Button>
        </div>
      </div>

      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this post?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. The post and all its comments will be permanently removed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive hover:bg-destructive/90 text-destructive-foreground"
              onClick={handleDelete}
              disabled={isDeleting}
            >
              {isDeleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={showReportDialog} onOpenChange={setShowReportDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Report this post</DialogTitle>
            <DialogDescription>
              Tell us why you're reporting this post. Your report will be reviewed by a moderator.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            placeholder="Describe the issue (e.g. spam, inappropriate content, harassment...)"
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
    </>
  );
}
