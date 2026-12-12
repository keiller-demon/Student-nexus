import { useState, useRef, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListPosts,
  getListPostsQueryKey,
  useCreatePost,
  useTogglePostLike,
  useTogglePostSave,
  PostType,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { PostCard } from "@/components/post-card";
import { Loader2, MessageSquarePlus, ImagePlus, X } from "lucide-react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";

export default function Home() {
  const [content, setContent] = useState("");
  const [type, setType] = useState<PostType>("question");
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading } = useListPosts();
  const createPost = useCreatePost();
  const toggleLike = useTogglePostLike();
  const toggleSave = useTogglePostSave();

  useEffect(() => {
    const timer = setInterval(() => {
      queryClient.invalidateQueries({ queryKey: getListPostsQueryKey() });
    }, 30000);
    return () => clearInterval(timer);
  }, [queryClient]);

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

  const handleCreatePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() && !imagePreview) return;

    createPost.mutate(
      { data: { content: content.trim(), type, imageUrl: imagePreview ?? undefined } },
      {
        onSuccess: () => {
          setContent("");
          setImagePreview(null);
          if (fileInputRef.current) fileInputRef.current.value = "";
          toast({ title: "Post created successfully" });
          queryClient.invalidateQueries({ queryKey: getListPostsQueryKey() });
        },
        onError: () => {
          toast({ title: "Failed to create post", variant: "destructive" });
        },
      },
    );
  };

  const handleLike = (id: number) => {
    toggleLike.mutate({ id }, {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getListPostsQueryKey() }),
    });
  };

  const handleSave = (id: number) => {
    toggleSave.mutate({ id }, {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getListPostsQueryKey() }),
    });
  };

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div className="bg-card border rounded-xl p-5 shadow-sm">
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <MessageSquarePlus className="w-5 h-5 text-primary" />
          Create a Post
        </h2>
        <form onSubmit={handleCreatePost}>
          <Textarea
            placeholder="What's on your mind? Ask a question, share a note, or give a tip..."
            className="min-h-[100px] mb-3 resize-none bg-background focus-visible:ring-primary/50"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            data-testid="input-post-content"
          />

          {imagePreview && (
            <div className="relative mb-3 rounded-lg overflow-hidden border bg-muted/30">
              <img src={imagePreview} alt="Preview" className="max-h-64 w-full object-contain" />
              <button
                type="button"
                className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/70 transition-colors"
                onClick={() => { setImagePreview(null); if (fileInputRef.current) fileInputRef.current.value = ""; }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <RadioGroup
                defaultValue="question"
                className="flex items-center gap-3"
                value={type}
                onValueChange={(val: PostType) => setType(val)}
              >
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="question" id="question" />
                  <Label htmlFor="question" className="cursor-pointer">Question</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="note" id="note" />
                  <Label htmlFor="note" className="cursor-pointer">Note</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="tip" id="tip" />
                  <Label htmlFor="tip" className="cursor-pointer">Tip</Label>
                </div>
              </RadioGroup>
            </div>
            <div className="flex items-center gap-2">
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
                size="sm"
                className="gap-2 text-muted-foreground"
                onClick={() => fileInputRef.current?.click()}
              >
                <ImagePlus className="w-4 h-4" />
                Image
              </Button>
              <Button
                type="submit"
                disabled={(!content.trim() && !imagePreview) || createPost.isPending}
                data-testid="button-submit-post"
              >
                {createPost.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                Post
              </Button>
            </div>
          </div>
        </form>
      </div>

      <div className="space-y-4">
        <h2 className="text-xl font-bold tracking-tight px-1">Community Feed</h2>

        {isLoading ? (
          <div className="flex justify-center p-8">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : data?.posts && data.posts.length > 0 ? (
          <div className="space-y-4">
            {data.posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                onLike={() => handleLike(post.id)}
                onSave={() => handleSave(post.id)}
                onDelete={() => queryClient.invalidateQueries({ queryKey: getListPostsQueryKey() })}
              />
            ))}
          </div>
        ) : (
          <div className="text-center p-12 bg-card border rounded-xl shadow-sm">
            <MessageSquarePlus className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-50" />
            <h3 className="text-lg font-medium text-foreground mb-1">No posts yet</h3>
            <p className="text-muted-foreground">Be the first to share something with the community!</p>
          </div>
        )}
      </div>
    </div>
  );
}
