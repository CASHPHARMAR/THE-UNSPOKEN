import type { MoodEffect, PoemLayoutStyle } from "../data/poems";

const KILO_CHAT_URL = "https://ai-gateway.kilo.ai/api/v1/chat/completions";

// Verified free zero-auth Kilo AI Gateway models (ordered fastest & cleanest first)
export const KILO_FREE_MODELS = [
  "upstage/solar-mini-4-5-free",
  "z-ai/glm-5.3:free",
  "nvidia/nemotron-3.5-lightning:free",
] as const;

export const KILO_FREE_VISION_MODELS = [
  "nvidia/nemotron-3.5-super-vl:free",
  "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
  "openrouter/free",
] as const;

export interface AiPoemAnalysis {
  title: string;
  theme: string;
  volume: string;
  moodEffect: MoodEffect;
  layoutStyle: PoemLayoutStyle;
  feelings: string[];
  dedication: string;
  excerpt: string;
  marginNote: string;
  stanzas?: string[][];
  modelUsed: string;
}

const VALID_MOODS: MoodEffect[] = ["motes", "rain", "embers", "dawn"];
const VALID_LAYOUTS: PoemLayoutStyle[] = [
  "free-verse",
  "centered",
  "staggered",
  "prose",
];

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const cleaned = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/```json\s*/gi, "")
    .replace(/```/g, "")
    .trim();

  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1)) as Record<
          string,
          unknown
        >;
      } catch {
        return null;
      }
    }
    return null;
  }
}

function normalizeParsedAnalysis(
  parsed: Record<string, unknown>,
  titleSuggestion: string,
  fallbackStanzas: string[][],
  modelUsed: string
): AiPoemAnalysis {
  const rawMood = String(parsed.moodEffect || "").toLowerCase() as MoodEffect;
  const rawLayout = String(
    parsed.layoutStyle || ""
  ).toLowerCase() as PoemLayoutStyle;

  const aiStanzas = Array.isArray(parsed.stanzas)
    ? (parsed.stanzas as unknown[])
        .filter((s) => Array.isArray(s) && s.length > 0)
        .map((s) =>
          (s as unknown[])
            .map((line) => String(line ?? "").trim())
            .filter(Boolean)
        )
        .filter((s) => s.length > 0)
    : [];

  const feelings = Array.isArray(parsed.feelings)
    ? (parsed.feelings as unknown[])
        .map((f) => String(f ?? "").trim())
        .filter(Boolean)
        .slice(0, 4)
    : [];

  const safeTitle = String(parsed.title || "").trim() || titleSuggestion;
  const safeTheme = String(parsed.theme || "").trim() || "Solitude";
  const safeVolume =
    String(parsed.volume || "").trim() || "Volume II · First Light";
  const safeDedication =
    String(parsed.dedication || "").trim() ||
    "For whoever reads in quiet hours";
  const safeExcerpt =
    String(parsed.excerpt || "").trim() ||
    fallbackStanzas[0]?.[0] ||
    safeTitle;
  const safeMarginNote =
    String(parsed.marginNote || "").trim() ||
    `A reflection on ${safeTheme.toLowerCase()}, preserved inside The Unspoken.`;

  const fallbackWordCount = fallbackStanzas.flat().join(" ").split(/\s+/).length;
  const aiWordCount = aiStanzas.flat().join(" ").split(/\s+/).length;
  const finalStanzas =
    aiStanzas.length > 0 &&
    (fallbackWordCount <= 3 || aiWordCount >= fallbackWordCount * 0.65)
      ? aiStanzas
      : fallbackStanzas;

  return {
    title: safeTitle,
    theme: safeTheme,
    volume: safeVolume,
    moodEffect: VALID_MOODS.includes(rawMood) ? rawMood : "motes",
    layoutStyle: VALID_LAYOUTS.includes(rawLayout) ? rawLayout : "free-verse",
    feelings: feelings.length > 0 ? feelings : ["Quiet Hours", safeTheme],
    dedication: safeDedication,
    excerpt: safeExcerpt,
    marginNote: safeMarginNote,
    stanzas: finalStanzas,
    modelUsed,
  };
}

export async function analyzePoemPdfWithKiloAI(params: {
  rawText: string;
  titleSuggestion: string;
  fallbackStanzas: string[][];
}): Promise<AiPoemAnalysis> {
  const { rawText, titleSuggestion, fallbackStanzas } = params;
  const trimmedText = rawText.trim().slice(0, 12000);

  if (!trimmedText) {
    return {
      title: titleSuggestion,
      theme: "Solitude",
      volume: "Volume II · First Light",
      moodEffect: "motes",
      layoutStyle: "free-verse",
      feelings: ["Quiet Hours", "Solitude"],
      dedication: "For quiet readers in the dark",
      excerpt: titleSuggestion,
      marginNote:
        "Uploaded manuscript preserved in the sanctuary archive.",
      stanzas: fallbackStanzas,
      modelUsed: "local-fallback",
    };
  }

  const systemPrompt =
    "You are the senior literary curator of 'The Unspoken', an intimate 3D poetry sanctuary. " +
    "You read uploaded poem PDFs carefully and return ONLY raw valid JSON (no markdown, no commentary) filling every requested editorial field accurately and poetically based strictly on the uploaded poem text.";

  const userPrompt = `Read this entire uploaded poem manuscript (filename hint: "${titleSuggestion}") and output ONLY valid JSON with these exact keys:
{
  "title": "Exact or cleaned poem title (string, concise)",
  "theme": "1 to 3 word emotional theme like 'Love & Grief', 'Solitude', 'Healing & Rain', 'Midnight Longing', or 'Hope'",
  "volume": "Choose the closest anthology volume: 'Volume I · After Midnight', 'Volume II · First Light', or 'Volume III · Quiet Hours'",
  "moodEffect": "MUST be exactly one of: motes, rain, embers, dawn",
  "layoutStyle": "MUST be exactly one of: free-verse, centered, staggered, prose",
  "feelings": ["2 to 3 short emotional motif tags such as '3 AM', 'Closure', 'Yearning', 'Heavy Rain', 'Letting Go'"],
  "dedication": "A poetic one-line dedication tailored to the poem",
  "excerpt": "A short, evocative 1-sentence literary summary (without spoiling the entire poem)",
  "marginNote": "2 to 3 insightful sentences about the poem's imagery, emotion, and quiet story",
  "stanzas": [["line 1", "line 2"], ["stanza 2 line 1"]]
}

Rules for "stanzas":
- Preserve every original word of the poem cleanly grouped into stanzas and lines so Read Aloud recites the full manuscript accurately.
- Never invent new verses or truncate stanzas.

Full extracted PDF text:
"""
${trimmedText}
"""`;

  for (const model of KILO_FREE_MODELS) {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 14000);

    try {
      const response = await fetch(KILO_CHAT_URL, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
          temperature: 0.25,
          max_tokens: model.startsWith("upstage/") ? 1600 : 2400,
        }),
      });

      if (!response.ok) continue;

      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string | null } }>;
      };
      const content = data?.choices?.[0]?.message?.content;
      if (!content) continue;

      const parsed = extractJsonObject(content);
      if (!parsed) continue;

      return normalizeParsedAnalysis(parsed, titleSuggestion, fallbackStanzas, model);
    } catch {
      // Try next verified free model
    } finally {
      window.clearTimeout(timeoutId);
    }
  }

  return {
    title: titleSuggestion,
    theme: "Solitude",
    volume: "Volume II · First Light",
    moodEffect: "motes",
    layoutStyle: "free-verse",
    feelings: ["Quiet Hours", "Solitude"],
    dedication: "For quiet readers in the dark",
    excerpt: fallbackStanzas[0]?.[0] || titleSuggestion,
    marginNote:
      "Uploaded directly from your PDF manuscript and ready for quiet reading or spoken recitation.",
    stanzas: fallbackStanzas,
    modelUsed: "local-fallback",
  };
}

export async function ocrScannedPoemImagesWithKiloAI(params: {
  images: string[];
  titleSuggestion: string;
}): Promise<AiPoemAnalysis | null> {
  const { images, titleSuggestion } = params;
  if (images.length === 0) return null;

  const contentParts: Array<
    | { type: "text"; text: string }
    | { type: "image_url"; image_url: { url: string } }
  > = [
    {
      type: "text",
      text: `Transcribe this scanned poem PDF (filename hint: "${titleSuggestion}") word-for-word and return ONLY valid JSON with keys: title, theme, volume ('Volume I · After Midnight' | 'Volume II · First Light' | 'Volume III · Quiet Hours'), moodEffect ('motes' | 'rain' | 'embers' | 'dawn'), layoutStyle ('free-verse' | 'centered' | 'staggered' | 'prose'), feelings (array of 2-3 short mood tags), dedication, excerpt, marginNote, stanzas (array of stanza string arrays).`,
    },
    ...images.slice(0, 2).map((url) => ({
      type: "image_url" as const,
      image_url: { url },
    })),
  ];

  for (const model of KILO_FREE_VISION_MODELS) {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 16000);
    try {
      const response = await fetch(KILO_CHAT_URL, {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          messages: [{ role: "user", content: contentParts }],
          temperature: 0.2,
          max_tokens: 2000,
        }),
      });
      if (!response.ok) continue;
      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string | null } }>;
      };
      const content = data?.choices?.[0]?.message?.content;
      if (!content) continue;
      const parsed = extractJsonObject(content);
      if (!parsed) continue;
      return normalizeParsedAnalysis(
        parsed,
        titleSuggestion,
        [[titleSuggestion]],
        model
      );
    } catch {
      // Try next vision model
    } finally {
      window.clearTimeout(timeoutId);
    }
  }
  return null;
}

export async function translatePoemWithKiloAI(params: {
  title: string;
  stanzas: string[][];
  targetLanguage: string;
}): Promise<{
  translatedTitle: string;
  translatedStanzas: string[][];
  modelUsed: string;
} | null> {
  const { title, stanzas, targetLanguage } = params;
  if (!stanzas.length || !targetLanguage.trim()) return null;

  const prompt = `Translate this poem faithfully into ${targetLanguage.trim()}, preserving poetic rhythm, line breaks, and stanza structure. Return ONLY valid JSON:
{
  "translatedTitle": "string",
  "translatedStanzas": [["line 1", "line 2"]]
}

Title: "${title}"
Stanzas JSON: ${JSON.stringify(stanzas)}`;

  for (const model of KILO_FREE_MODELS) {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 14000);
    try {
      const response = await fetch(KILO_CHAT_URL, {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          messages: [
            {
              role: "system",
              content:
                "You are a literary poetry translator. Output strictly raw JSON with no markdown.",
            },
            { role: "user", content: prompt },
          ],
          temperature: 0.3,
          max_tokens: 1800,
        }),
      });
      if (!response.ok) continue;
      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string | null } }>;
      };
      const content = data?.choices?.[0]?.message?.content;
      if (!content) continue;
      const parsed = extractJsonObject(content);
      if (!parsed || !Array.isArray(parsed.translatedStanzas)) continue;
      const translatedStanzas = (parsed.translatedStanzas as unknown[])
        .filter((s) => Array.isArray(s) && s.length > 0)
        .map((s) =>
          (s as unknown[])
            .map((l) => String(l ?? "").trim())
            .filter(Boolean)
        )
        .filter((s) => s.length > 0);
      if (!translatedStanzas.length) continue;
      return {
        translatedTitle:
          String(parsed.translatedTitle || "").trim() || title,
        translatedStanzas,
        modelUsed: model,
      };
    } catch {
      // try next model
    } finally {
      window.clearTimeout(timeoutId);
    }
  }
  return null;
}
