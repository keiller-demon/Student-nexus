import { useState } from "react";
import { useParams, Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetFlashcardDeck,
  getGetFlashcardDeckQueryKey,
  useCreateFlashcard,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Loader2, ArrowLeft, Plus, ChevronLeft, ChevronRight, RefreshCcw } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { motion, AnimatePresence } from "framer-motion";

export default function FlashcardViewer() {
  const { id } = useParams();
  const deckId = Number(id);
  const [isFlipped, setIsFlipped] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: deck, isLoading } = useGetFlashcardDeck(deckId, {
    query: { enabled: !!deckId, queryKey: getGetFlashcardDeckQueryKey(deckId) }
  });

  const createCard = useCreateFlashcard();

  const handleAddCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!front.trim() || !back.trim()) return;

    createCard.mutate({ id: deckId, data: { front, back } }, {
      onSuccess: () => {
        setFront("");
        setBack("");
        setIsAddOpen(false);
        toast({ title: "Card added" });
        queryClient.invalidateQueries({ queryKey: getGetFlashcardDeckQueryKey(deckId) });
      }
    });
  };

  const cards = deck?.cards || [];
  const currentCard = cards[currentIndex];

  const handleNext = () => {
    setIsFlipped(false);
    setTimeout(() => {
      setCurrentIndex(prev => (prev + 1) % cards.length);
    }, 150);
  };

  const handlePrev = () => {
    setIsFlipped(false);
    setTimeout(() => {
      setCurrentIndex(prev => (prev - 1 + cards.length) % cards.length);
    }, 150);
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-[50vh]">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!deck) {
    return (
      <div className="text-center p-12">
        <h3 className="text-lg font-medium mb-2">Deck not found</h3>
        <Link href="/flashcards">
          <Button variant="outline">Back to Decks</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link href="/flashcards">
            <Button variant="ghost" size="sm" className="-ml-3 mb-2 text-muted-foreground">
              <ArrowLeft className="w-4 h-4 mr-2" /> Back
            </Button>
          </Link>
          <h1 className="text-2xl font-bold tracking-tight">{deck.title}</h1>
          {deck.description && <p className="text-muted-foreground">{deck.description}</p>}
        </div>

        <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2 shrink-0">
              <Plus className="w-4 h-4" /> Add Card
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add New Flashcard</DialogTitle>
              <DialogDescription>Create a new card for this deck.</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleAddCard} className="space-y-4 pt-4">
              <div className="space-y-2">
                <Label htmlFor="front">Front (Question / Term)</Label>
                <Textarea 
                  id="front" 
                  value={front} 
                  onChange={e => setFront(e.target.value)} 
                  autoFocus 
                  className="resize-none"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="back">Back (Answer / Definition)</Label>
                <Textarea 
                  id="back" 
                  value={back} 
                  onChange={e => setBack(e.target.value)} 
                  className="resize-none"
                />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={!front.trim() || !back.trim() || createCard.isPending}>
                  {createCard.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                  Save
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {cards.length > 0 ? (
        <div className="flex flex-col items-center mt-12 max-w-2xl mx-auto w-full">
          <div className="text-sm font-medium text-muted-foreground mb-4 bg-muted px-3 py-1 rounded-full">
            Card {currentIndex + 1} of {cards.length}
          </div>

          {/* Flashcard container with perspective for 3D flip effect */}
          <div 
            className="w-full aspect-[3/2] cursor-pointer perspective-[1000px]"
            onClick={() => setIsFlipped(!isFlipped)}
          >
            <motion.div 
              className="w-full h-full relative preserve-3d transition-transform duration-500"
              animate={{ rotateY: isFlipped ? 180 : 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 20 }}
            >
              {/* Front Side */}
              <div className="absolute inset-0 backface-hidden w-full h-full bg-card border-2 shadow-sm rounded-3xl p-8 flex flex-col items-center justify-center text-center">
                <span className="absolute top-4 left-6 text-sm font-bold text-muted-foreground uppercase tracking-widest">Front</span>
                <p className="text-2xl md:text-3xl font-medium leading-tight whitespace-pre-wrap">{currentCard.front}</p>
                <div className="absolute bottom-4 text-xs text-muted-foreground flex items-center gap-1">
                  <RefreshCcw className="w-3 h-3" /> Click to flip
                </div>
              </div>

              {/* Back Side */}
              <div className="absolute inset-0 backface-hidden w-full h-full bg-primary/5 border-2 border-primary/20 shadow-sm rounded-3xl p-8 flex flex-col items-center justify-center text-center rotate-y-180">
                <span className="absolute top-4 left-6 text-sm font-bold text-primary uppercase tracking-widest">Back</span>
                <p className="text-xl md:text-2xl leading-relaxed whitespace-pre-wrap text-foreground">{currentCard.back}</p>
                <div className="absolute bottom-4 text-xs text-primary flex items-center gap-1">
                  <RefreshCcw className="w-3 h-3" /> Click to flip
                </div>
              </div>
            </motion.div>
          </div>

          <div className="flex items-center gap-6 mt-8">
            <Button 
              variant="outline" 
              size="lg" 
              onClick={handlePrev} 
              className="h-14 w-14 rounded-full p-0 shadow-sm"
              disabled={cards.length <= 1}
            >
              <ChevronLeft className="w-6 h-6" />
            </Button>
            <Button 
              variant="outline" 
              size="lg" 
              onClick={handleNext}
              className="h-14 w-14 rounded-full p-0 shadow-sm"
              disabled={cards.length <= 1}
            >
              <ChevronRight className="w-6 h-6" />
            </Button>
          </div>
        </div>
      ) : (
        <div className="text-center p-12 bg-card border rounded-2xl shadow-sm mt-8">
          <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
            <Plus className="w-8 h-8 text-muted-foreground" />
          </div>
          <h3 className="text-lg font-medium mb-2">This deck is empty</h3>
          <p className="text-muted-foreground mb-6">Add some flashcards to start studying!</p>
          <Button onClick={() => setIsAddOpen(true)}>Add First Card</Button>
        </div>
      )}
    </div>
  );
}

// Add these utility classes to global css if not using inline styles
// .perspective-[1000px] { perspective: 1000px; }
// .preserve-3d { transform-style: preserve-3d; }
// .backface-hidden { backface-visibility: hidden; }
// .rotate-y-180 { transform: rotateY(180deg); }