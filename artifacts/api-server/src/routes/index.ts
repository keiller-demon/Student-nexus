import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import postsRouter from "./posts";
import commentsRouter from "./comments";
import usersRouter from "./users";
import chatRouter from "./chat";
import flashcardsRouter from "./flashcards";
import openaiRouter from "./openai";
import notificationsRouter from "./notifications";
import leaderboardRouter from "./leaderboard";
import moderationRouter from "./moderation";
import adminRouter from "./admin";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(postsRouter);
router.use(commentsRouter);
router.use(usersRouter);
router.use(chatRouter);
router.use(flashcardsRouter);
router.use(openaiRouter);
router.use(notificationsRouter);
router.use(leaderboardRouter);
router.use(moderationRouter);
router.use(adminRouter);

export default router;
