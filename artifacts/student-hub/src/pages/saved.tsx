import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListSavedPosts,
  getListSavedPostsQueryKey,
  useTogglePostLike,
  useTogglePostSave,
} from "@workspace/api-client-react";
import { PostCard } from "@/components/post-card";
import { Loader2, Bookmark } from "lucide-react";

export default function Saved() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useListSavedPosts();

  const toggleLike = useTogglePostLike();
  const toggleSave = useTogglePostSave();

  useEffect(() => {
    const timer = setInterval(() => {
      queryClient.invalidateQueries({ queryKey: getListSavedPostsQueryKey() });
    }, 30000);
    return () => clearInterval(timer);
  }, [queryClient]);

  const handleLike = (id: number) => {
    toggleLike.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListSavedPostsQueryKey() });
      }
    });
  };

  const handleSave = (id: number) => {
    toggleSave.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListSavedPostsQueryKey() });
      }
    });
  };

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div className="flex items-center gap-3 pb-2 border-b">
        <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
          <Bookmark className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Saved Posts</h1>
          <p className="text-sm text-muted-foreground">Your personal collection of useful notes and tips</p>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center p-8">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : data && data.length > 0 ? (
        <div className="space-y-4">
          {data.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              onLike={() => handleLike(post.id)}
              onSave={() => handleSave(post.id)}
              onDelete={() => queryClient.invalidateQueries({ queryKey: getListSavedPostsQueryKey() })}
            />
          ))}
        </div>
      ) : (
        <div className="text-center p-12 bg-card border rounded-xl shadow-sm">
          <Bookmark className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-50" />
          <h3 className="text-lg font-medium text-foreground mb-1">No saved posts</h3>
          <p className="text-muted-foreground">When you find something useful, save it to read later.</p>
        </div>
      )}
    </div>
  );
}
