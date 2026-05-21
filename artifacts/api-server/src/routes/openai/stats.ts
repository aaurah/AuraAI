import { Router } from "express";
import { count, sql } from "drizzle-orm";
import { db } from "@workspace/db";
import { conversations, messages } from "@workspace/db";

const router = Router();

// GET /openai/stats
router.get("/stats", async (req, res) => {
  const [convStats] = await db
    .select({ total: count(conversations.id) })
    .from(conversations);

  const [msgStats] = await db
    .select({ total: count(messages.id) })
    .from(messages);

  const [todayStats] = await db
    .select({ total: count(messages.id) })
    .from(messages)
    .where(sql`DATE(${messages.createdAt}) = CURRENT_DATE`);

  const modeRows = await db
    .select({ mode: conversations.mode, total: count(conversations.id) })
    .from(conversations)
    .groupBy(conversations.mode);

  const modeBreakdown: Record<string, number> = {};
  for (const row of modeRows) {
    modeBreakdown[row.mode] = row.total;
  }

  res.json({
    totalConversations: convStats?.total ?? 0,
    totalMessages: msgStats?.total ?? 0,
    todayMessages: todayStats?.total ?? 0,
    modeBreakdown,
  });
});

export default router;
