import { Router } from "express";
import { generateImageBuffer } from "@workspace/integrations-openai-ai-server";
import { GenerateOpenaiImageBody } from "@workspace/api-zod";

const router = Router();

// POST /openai/generate-image
router.post("/generate-image", async (req, res) => {
  const parsed = GenerateOpenaiImageBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const { prompt, size = "1024x1024" } = parsed.data;

  try {
    const validSize = size as "1024x1024" | "1536x1024" | "1024x1536";
    const buffer = await generateImageBuffer(prompt, validSize);
    res.json({ b64_json: buffer.toString("base64") });
  } catch (err) {
    res.status(500).json({ error: "Image generation failed" });
  }
});

export default router;
