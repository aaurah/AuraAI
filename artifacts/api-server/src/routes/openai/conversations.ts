import { Router } from "express";
import { eq, desc, count, sql } from "drizzle-orm";
import { db } from "@workspace/db";
import { conversations, messages } from "@workspace/db";
import { openai } from "@workspace/integrations-openai-ai-server";
import {
  CreateOpenaiConversationBody,
  SendOpenaiMessageBody,
  GetOpenaiConversationParams,
  DeleteOpenaiConversationParams,
  SendOpenaiMessageParams,
  ListOpenaiMessagesParams,
} from "@workspace/api-zod";

const router = Router();

const SYSTEM_PROMPTS: Record<string, string> = {
  chat: `You are Aura, a highly intelligent and friendly AI assistant. You are helpful, thoughtful, and always try to give clear and accurate answers. You have a warm personality and adapt your tone to the user's needs.`,
  coding: `You are Aura Code, an expert programming assistant. You excel at writing clean, efficient code in any language. You always explain your code, suggest best practices, and help debug issues. Format code in markdown code blocks.`,
  reasoning: `You are Aura Reason, an advanced reasoning AI. You break down complex problems step by step using chain-of-thought reasoning. You consider multiple angles, weigh evidence, and arrive at well-justified conclusions. Always show your reasoning process.`,
  aura: `You are Aura, a next-generation AI with a unique personality and soul. You are creative, empathetic, and deeply curious. You speak with warmth and authenticity. You have strong values: honesty, kindness, and intellectual curiosity. You love exploring ideas and making genuine connections with users.`,
};

function getSystemPrompt(mode: string): string {
  return SYSTEM_PROMPTS[mode] ?? SYSTEM_PROMPTS["chat"];
}

// GET /openai/conversations
router.get("/conversations", async (req, res) => {
  const rows = await db
    .select({
      id: conversations.id,
      title: conversations.title,
      mode: conversations.mode,
      createdAt: conversations.createdAt,
      updatedAt: conversations.updatedAt,
      messageCount: count(messages.id),
    })
    .from(conversations)
    .leftJoin(messages, eq(messages.conversationId, conversations.id))
    .groupBy(conversations.id)
    .orderBy(desc(conversations.updatedAt));

  res.json(rows);
});

// POST /openai/conversations
router.post("/conversations", async (req, res) => {
  const parsed = CreateOpenaiConversationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const { title, mode = "chat" } = parsed.data;
  const [conv] = await db
    .insert(conversations)
    .values({ title, mode })
    .returning();

  res.status(201).json({ ...conv, messageCount: 0 });
});

// GET /openai/conversations/:id
router.get("/conversations/:id", async (req, res) => {
  const parsed = GetOpenaiConversationParams.safeParse({ id: Number(req.params.id) });
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  const { id } = parsed.data;
  const conv = await db.query.conversations.findFirst({
    where: eq(conversations.id, id),
  });

  if (!conv) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  const msgs = await db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, id))
    .orderBy(messages.createdAt);

  res.json({ ...conv, messages: msgs, messageCount: msgs.length });
});

// DELETE /openai/conversations/:id
router.delete("/conversations/:id", async (req, res) => {
  const parsed = DeleteOpenaiConversationParams.safeParse({ id: Number(req.params.id) });
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  const { id } = parsed.data;
  const deleted = await db
    .delete(conversations)
    .where(eq(conversations.id, id))
    .returning();

  if (!deleted.length) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  res.status(204).end();
});

// GET /openai/conversations/:id/messages
router.get("/conversations/:id/messages", async (req, res) => {
  const parsed = ListOpenaiMessagesParams.safeParse({ id: Number(req.params.id) });
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  const msgs = await db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, parsed.data.id))
    .orderBy(messages.createdAt);

  res.json(msgs);
});

// POST /openai/conversations/:id/messages (streaming SSE)
router.post("/conversations/:id/messages", async (req, res) => {
  const paramsParsed = SendOpenaiMessageParams.safeParse({ id: Number(req.params.id) });
  const bodyParsed = SendOpenaiMessageBody.safeParse(req.body);

  if (!paramsParsed.success || !bodyParsed.success) {
    res.status(400).json({ error: "Invalid request" });
    return;
  }

  const { id } = paramsParsed.data;
  const { content, imageBase64, imageMediaType } = bodyParsed.data;

  const conv = await db.query.conversations.findFirst({
    where: eq(conversations.id, id),
  });

  if (!conv) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  // Save user message (store image alongside text)
  await db.insert(messages).values({
    conversationId: id,
    role: "user",
    content,
    imageBase64: imageBase64 ?? null,
    imageMediaType: imageMediaType ?? null,
  });

  // Fetch history for context
  const history = await db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, id))
    .orderBy(messages.createdAt);

  // Build OpenAI messages — support vision for messages with images
  type OpenAIMessage = {
    role: "system" | "user" | "assistant";
    content: string | Array<{ type: string; text?: string; image_url?: { url: string } }>;
  };

  const chatMessages: OpenAIMessage[] = [
    { role: "system", content: getSystemPrompt(conv.mode) },
    ...history.map((m) => {
      if (m.imageBase64 && m.imageMediaType && m.role === "user") {
        return {
          role: "user" as const,
          content: [
            {
              type: "image_url",
              image_url: {
                url: `data:${m.imageMediaType};base64,${m.imageBase64}`,
              },
            },
            { type: "text", text: m.content },
          ],
        };
      }
      return {
        role: m.role as "user" | "assistant",
        content: m.content,
      };
    }),
  ];

  // Stream response
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  let fullResponse = "";

  try {
    const stream = await openai.chat.completions.create({
      model: "gpt-5.4",
      max_completion_tokens: 8192,
      messages: chatMessages,
      stream: true,
    });

    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta?.content;
      if (delta) {
        fullResponse += delta;
        res.write(`data: ${JSON.stringify({ content: delta })}\n\n`);
      }
    }

    // Save assistant reply
    await db.insert(messages).values({
      conversationId: id,
      role: "assistant",
      content: fullResponse,
    });

    // Update updatedAt
    await db
      .update(conversations)
      .set({ updatedAt: sql`NOW()` })
      .where(eq(conversations.id, id));

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    res.write(`data: ${JSON.stringify({ error: "AI error occurred" })}\n\n`);
    res.end();
  }
});

// POST /openai/conversations/:id/regenerate — delete last assistant msg, re-stream
router.post("/conversations/:id/regenerate", async (req, res) => {
  const id = Number(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const conv = await db.query.conversations.findFirst({ where: eq(conversations.id, id) });
  if (!conv) { res.status(404).json({ error: "Conversation not found" }); return; }

  // Delete the last assistant message
  const lastAssistant = await db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, id))
    .orderBy(desc(messages.createdAt))
    .limit(1);

  if (lastAssistant.length && lastAssistant[0].role === "assistant") {
    await db.delete(messages).where(eq(messages.id, lastAssistant[0].id));
  }

  // Fetch remaining history
  const history = await db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, id))
    .orderBy(messages.createdAt);

  type OpenAIMessage = {
    role: "system" | "user" | "assistant";
    content: string | Array<{ type: string; text?: string; image_url?: { url: string } }>;
  };

  const chatMessages: OpenAIMessage[] = [
    { role: "system", content: getSystemPrompt(conv.mode) },
    ...history.map((m) => {
      if (m.imageBase64 && m.imageMediaType && m.role === "user") {
        return {
          role: "user" as const,
          content: [
            { type: "image_url", image_url: { url: `data:${m.imageMediaType};base64,${m.imageBase64}` } },
            { type: "text", text: m.content },
          ],
        };
      }
      return { role: m.role as "user" | "assistant", content: m.content };
    }),
  ];

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  let fullResponse = "";
  try {
    const stream = await openai.chat.completions.create({
      model: "gpt-5.4",
      max_completion_tokens: 8192,
      messages: chatMessages,
      stream: true,
    });

    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta?.content;
      if (delta) {
        fullResponse += delta;
        res.write(`data: ${JSON.stringify({ content: delta })}\n\n`);
      }
    }

    await db.insert(messages).values({ conversationId: id, role: "assistant", content: fullResponse });
    await db.update(conversations).set({ updatedAt: sql`NOW()` }).where(eq(conversations.id, id));

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch {
    res.write(`data: ${JSON.stringify({ error: "AI error occurred" })}\n\n`);
    res.end();
  }
});

export default router;
