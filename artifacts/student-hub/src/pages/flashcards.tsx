import { useState } from "react";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import {
  useListFlashcardDecks,
  getListFlashcardDecksQueryKey,
  useCreateFlashcardDeck,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Layers, Plus, BookOpen } from "lucide-react";

export default function Flashcards() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading } = useListFlashcardDecks({ query: { queryKey: getListFlashcardDecksQueryKey() } });
  const createDeck = useCreateFlashcardDeck();

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    createDeck.mutate({ data: { title, description } }, {
      onSuccess: () => {
        setIsDialogOpen(false);
        setTitle("");
        setDescription("");
        toast({ title: "Flashcard deck created!" });
        queryClient.invalidateQueries({ queryKey: getListFlashcardDecksQueryKey() });
      }
    });
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between pb-2 border-b">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
            <Layers className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Flashcards</h1>
            <p className="text-sm text-muted-foreground">Study with active recall</p>
          </div>
        </div>

        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus className="w-4 h-4" />
              New Deck
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create a Flashcard Deck</DialogTitle>
              <DialogDescription>Organize your study materials into a new deck.</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreate} className="space-y-4 pt-4">
              <div className="space-y-2">
                <Label htmlFor="title">Deck Title</Label>
                <Input
                  id="title"
                  placeholder="e.g. Biology 101 Midterm"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  autoFocus
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Description (Optional)</Label>
                <Textarea
                  id="description"
                  placeholder="What's this deck about?"
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  className="resize-none"
                />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={!title.trim() || createDeck.isPending}>
                  {createDeck.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                  Create
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="flex justify-center p-12">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : data && data.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.map(deck => (
            <Card key={deck.id} className="hover:shadow-md transition-shadow group flex flex-col h-full">
              <CardHeader className="pb-3 flex-1">
                <CardTitle className="line-clamp-2">{deck.title}</CardTitle>
                {deck.description && (
                  <CardDescription className="line-clamp-2 mt-1 text-xs">
                    {deck.description}
                  </CardDescription>
                )}
              </CardHeader>
              <CardContent className="pb-2">
                <div className="text-sm text-muted-foreground flex items-center gap-2">
                  <Layers className="w-4 h-4" />
                  {deck.cardCount} cards
                </div>
              </CardContent>
              <CardFooter className="pt-2 border-t bg-muted/10 mt-auto">
                <div className="w-full flex items-center justify-between text-xs text-muted-foreground">
                  <span>Updated {formatDistanceToNow(new Date(deck.createdAt), { addSuffix: true })}</span>
                  <Link href={`/flashcards/${deck.id}`}>
                    <Button variant="secondary" size="sm" className="gap-2 text-primary font-medium group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                      <BookOpen className="w-4 h-4" />
                      Study
                    </Button>
                  </Link>
                </div>
              </CardFooter>
            </Card>
          ))}
        </div>
      ) : (
        <div className="text-center p-12 bg-card border rounded-xl shadow-sm max-w-lg mx-auto mt-12">
          <div className="w-16 h-16 bg-primary/10 text-primary rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Layers className="w-8 h-8" />
          </div>
          <h3 className="text-xl font-bold text-foreground mb-2">No decks yet</h3>
          <p className="text-muted-foreground mb-6">Create your first flashcard deck to start memorizing key concepts.</p>
          <Button onClick={() => setIsDialogOpen(true)} size="lg" className="rounded-xl">
            Create First Deck
          </Button>
        </div>
      )}
    </div>
  );
}
