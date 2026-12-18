import type { MoodEffect, PoemLayoutStyle } from "../data/poems";

const KILO_CHAT_URL = "https://ai-gateway.kilo.ai/api/v1/chat/completions";

// Verified free zero-auth Kilo AI Gateway models (ordered fastest & cleanest first)
export const KILO_FREE_MODELS = [
  "upstage/solar-mini-4-5-free",
  "z-ai/glm-5.3:free",
  "nvidia/nemotron-3.5-lightning:free",
] as const;

export interface AiPoemAnalysis {
  title: string;
  theme: string;
  volume: string;
  moodEffect: MoodEffect;
  layoutStyle: PoemLayoutStyle;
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

      // Keep PDF-extracted stanzas if AI dropped too much text
      const fallbackWordCount = fallbackStanzas.flat().join(" ").split(/\s+/).length;
      const aiWordCount = aiStanzas.flat().join(" ").split(/\s+/).length;
      const finalStanzas =
        aiStanzas.length > 0 && aiWordCount >= fallbackWordCount * 0.65
          ? aiStanzas
          : fallbackStanzas;

      return {
        title: safeTitle,
        theme: safeTheme,
        volume: safeVolume,
        moodEffect: VALID_MOODS.includes(rawMood) ? rawMood : "motes",
        layoutStyle: VALID_LAYOUTS.includes(rawLayout)
          ? rawLayout
          : "free-verse",
        dedication: safeDedication,
        excerpt: safeExcerpt,
        marginNote: safeMarginNote,
        stanzas: finalStanzas,
        modelUsed: model,
      };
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
    dedication: "For quiet readers in the dark",
    excerpt: fallbackStanzas[0]?.[0] || titleSuggestion,
    marginNote:
      "Uploaded directly from your PDF manuscript and ready for quiet reading or spoken recitation.",
    stanzas: fallbackStanzas,
    modelUsed: "local-fallback",
  };
}
