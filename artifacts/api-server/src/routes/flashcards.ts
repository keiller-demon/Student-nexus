import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { flashcardDecksTable, flashcardsTable } from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";
import { CreateFlashcardDeckBody, CreateFlashcardBody } from "@workspace/api-zod";

const router: IRouter = Router();

// GET /flashcards/decks
router.get("/flashcards/decks", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    const decks = await db
      .select()
      .from(flashcardDecksTable)
      .where(eq(flashcardDecksTable.userId, req.user.id));

    res.json(decks.map((d) => ({ ...d, description: d.description ?? null, createdAt: d.createdAt.toISOString() })));
  } catch (err) {
    req.log.error({ err }, "Error listing flashcard decks");
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /flashcards/decks
router.post("/flashcards/decks", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    const body = CreateFlashcardDeckBody.parse(req.body);
    const [deck] = await db
      .insert(flashcardDecksTable)
      .values({ userId: req.user.id, title: body.title, description: body.description ?? null })
      .returning();

    res.status(201).json({ ...deck, description: deck.description ?? null, createdAt: deck.createdAt.toISOString() });
  } catch (err) {
    req.log.error({ err }, "Error creating flashcard deck");
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /flashcards/decks/:id
router.get("/flashcards/decks/:id", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    const id = parseInt(req.params.id);
    const deck = await db.query.flashcardDecksTable.findFirst({
      where: and(eq(flashcardDecksTable.id, id), eq(flashcardDecksTable.userId, req.user.id)),
    });

    if (!deck) {
      res.status(404).json({ error: "Deck not found" });
      return;
    }

    const cards = await db
      .select()
      .from(flashcardsTable)
      .where(eq(flashcardsTable.deckId, id));

    res.json({
      ...deck,
      description: deck.description ?? null,
      createdAt: deck.createdAt.toISOString(),
      cards: cards.map((c) => ({ ...c, createdAt: c.createdAt.toISOString() })),
    });
  } catch (err) {
    req.log.error({ err }, "Error getting flashcard deck");
    res.status(500).json({ error: "Internal server error" });
  }
});

// DELETE /flashcards/decks/:id
router.delete("/flashcards/decks/:id", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    const id = parseInt(req.params.id);
    await db
      .delete(flashcardDecksTable)
      .where(and(eq(flashcardDecksTable.id, id), eq(flashcardDecksTable.userId, req.user.id)));
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Error deleting flashcard deck");
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /flashcards/decks/:id/cards
router.post("/flashcards/decks/:id/cards", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    const deckId = parseInt(req.params.id);
    const body = CreateFlashcardBody.parse(req.body);

    const owned = await db.query.flashcardDecksTable.findFirst({
      where: and(eq(flashcardDecksTable.id, deckId), eq(flashcardDecksTable.userId, req.user.id)),
    });
    if (!owned) {
      res.status(404).json({ error: "Deck not found" });
      return;
    }

    const [card] = await db
      .insert(flashcardsTable)
      .values({ deckId, front: body.front, back: body.back })
      .returning();

    await db
      .update(flashcardDecksTable)
      .set({ cardCount: sql`${flashcardDecksTable.cardCount} + 1` })
      .where(eq(flashcardDecksTable.id, deckId));

    res.status(201).json({ ...card, createdAt: card.createdAt.toISOString() });
  } catch (err) {
    req.log.error({ err }, "Error creating flashcard");
    res.status(500).json({ error: "Internal server error" });
  }
});

// DELETE /flashcards/cards/:id
router.delete("/flashcards/cards/:id", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    const id = parseInt(req.params.id);
    const card = await db.query.flashcardsTable.findFirst({
      where: eq(flashcardsTable.id, id),
    });
    const owned = card && (await db.query.flashcardDecksTable.findFirst({
      where: and(eq(flashcardDecksTable.id, card.deckId), eq(flashcardDecksTable.userId, req.user.id)),
    }));
    if (card && owned) {
      await db.delete(flashcardsTable).where(eq(flashcardsTable.id, id));
      await db
        .update(flashcardDecksTable)
        .set({ cardCount: sql`${flashcardDecksTable.cardCount} - 1` })
        .where(eq(flashcardDecksTable.id, card.deckId));
    }
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Error deleting flashcard");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
