import { useEffect, useState } from "react";
import { Link } from "wouter";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Loader2, Trophy, MessageSquare, FileText } from "lucide-react";

interface LeaderboardEntry {
  rank: number;
  id: string;
  displayName: string;
  profileImageUrl: string | null;
  postCount: number;
  commentCount: number;
  totalScore: number;
}

const rankTag = (rank: number) => {
  if (rank === 1) return { label: "#glob no 1", cls: "bg-yellow-400 text-yellow-900 border-yellow-500" };
  if (rank === 2) return { label: "#glob no 2", cls: "bg-gray-300 text-gray-800 border-gray-400" };
  if (rank === 3) return { label: "#glob no 3", cls: "bg-amber-600 text-white border-amber-700" };
  if (rank <= 10) return { label: `#glob no ${rank}`, cls: "bg-primary/10 text-primary border-primary/30" };
  if (rank <= 25) return { label: `#glob no ${rank}`, cls: "bg-blue-50 text-blue-700 border-blue-200" };
  if (rank <= 50) return { label: `#glob no ${rank}`, cls: "bg-muted text-muted-foreground border-border" };
  return { label: `#glob no ${rank}`, cls: "bg-muted/50 text-muted-foreground border-border" };
};

const medalEmoji = (rank: number) => {
  if (rank === 1) return "🥇";
  if (rank === 2) return "🥈";
  if (rank === 3) return "🥉";
  return null;
};

export default function Leaderboard() {
  const [data, setData] = useState<LeaderboardEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const res = await fetch("/api/leaderboard", { credentials: "include" });
        if (!res.ok) return;
        const next = await res.json();
        if (!cancelled) {
          setData(next);
          setIsLoading(false);
        }
      } catch {
        if (!cancelled) setIsLoading(false);
      }
    };

    load();
    const timer = setInterval(load, 5 * 60 * 1000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-3 pb-2 border-b">
        <div className="w-10 h-10 rounded-lg bg-yellow-100 flex items-center justify-center">
          <Trophy className="w-6 h-6 text-yellow-600" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Leaderboard</h1>
          <p className="text-sm text-muted-foreground">Top 100 students by questions asked & answers given</p>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center p-12">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : data.length === 0 ? (
        <div className="text-center p-12 bg-card border rounded-xl shadow-sm">
          <Trophy className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-50" />
          <h3 className="text-lg font-medium mb-1">No data yet</h3>
          <p className="text-muted-foreground">Start posting and commenting to climb the leaderboard!</p>
        </div>
      ) : (
        <div className="bg-card border rounded-xl shadow-sm overflow-hidden">
          {data.length >= 3 && (
            <div className="grid grid-cols-3 gap-4 p-6 border-b bg-gradient-to-b from-yellow-50/50 to-transparent">
              {[data[1], data[0], data[2]].map((entry, i) => {
                const pos = i === 0 ? 2 : i === 1 ? 1 : 3;
                const heights = ["h-20", "h-28", "h-16"];
                const bgColors = ["bg-gray-100", "bg-yellow-100", "bg-amber-100"];
                return (
                  <Link key={entry.id} href={`/profile/${entry.id}`}>
                    <div className="flex flex-col items-center gap-2 cursor-pointer group">
                      <div className={`${heights[i]} flex items-end pb-2`}>
                        <div className="relative">
                          <Avatar className="h-12 w-12 border-2 border-white shadow-md group-hover:scale-105 transition-transform">
                            <AvatarImage src={entry.profileImageUrl || undefined} />
                            <AvatarFallback className="bg-primary/10 text-primary">
                              {entry.displayName.substring(0, 2).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <span className="absolute -top-1.5 -right-1.5 text-base">{medalEmoji(pos)}</span>
                        </div>
                      </div>
                      <p className="text-xs font-semibold text-center truncate max-w-full group-hover:text-primary transition-colors">
                        {entry.displayName}
                      </p>
                      <p className="text-xs text-muted-foreground">{entry.totalScore} pts</p>
                      <div className={`w-full ${bgColors[i]} rounded-lg py-4 text-center`}>
                        <span className="text-lg font-bold text-foreground">#{pos}</span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}

          <div className="divide-y divide-border/50">
            {data.map((entry) => {
              const tag = rankTag(entry.rank);
              const medal = medalEmoji(entry.rank);
              return (
                <Link key={entry.id} href={`/profile/${entry.id}`}>
                  <div className={`flex items-center gap-4 px-4 py-3 hover:bg-muted/30 cursor-pointer transition-colors ${entry.rank <= 3 ? "bg-yellow-50/30" : ""}`}>
                    <div className="w-8 text-center">
                      {medal ? (
                        <span className="text-lg">{medal}</span>
                      ) : (
                        <span className="text-sm font-medium text-muted-foreground">{entry.rank}</span>
                      )}
                    </div>
                    <Avatar className="h-9 w-9 border border-primary/10">
                      <AvatarImage src={entry.profileImageUrl || undefined} />
                      <AvatarFallback className="bg-primary/10 text-primary text-xs">
                        {entry.displayName.substring(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-sm truncate">{entry.displayName}</span>
                        <Badge variant="outline" className={`text-[10px] px-1.5 py-0 h-4 border font-semibold ${tag.cls}`}>
                          {tag.label}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                        <span className="flex items-center gap-1">
                          <FileText className="w-3 h-3" />{entry.postCount} posts
                        </span>
                        <span className="flex items-center gap-1">
                          <MessageSquare className="w-3 h-3" />{entry.commentCount} answers
                        </span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-bold text-sm text-primary">{entry.totalScore}</p>
                      <p className="text-[10px] text-muted-foreground">pts</p>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
