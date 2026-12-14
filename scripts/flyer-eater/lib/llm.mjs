/*
  Optional local-model assist. Only used for fields the caption parser could not
  fill. Talks to an OpenAI-compatible endpoint (LM Studio, Ollama, llama.cpp).
  There is no cloud fallback; failures are warnings, never blockers.
*/

export const DEFAULT_ENDPOINTS = {
  lmstudio: "http://127.0.0.1:1234/v1/chat/completions",
  ollama: "http://127.0.0.1:11434/v1/chat/completions"
};

const FIELDS = ["title", "date", "venue", "time", "suggestedPrice", "performers"];

function promptFor(caption, missing) {
  return [
    "Extract event fields from a venue flyer caption.",
    "Return JSON only, using only fields listed. Omit unknown fields.",
    `Fields: ${missing.join(", ")}.`,
    'date must be YYYY-MM-DD. venue must be "farewell" or "howdy".',
    "performers is an array of strings. suggestedPrice keeps PWYC wording.",
    "",
    "Caption:",
    caption
  ].join("\n");
}

export async function fillMissingWithLocalModel({
  endpoint,
  model,
  caption,
  missing,
  fetchImpl = globalThis.fetch,
  timeoutMs = 20000
} = {}) {
  const wanted = (missing || []).filter((field) => FIELDS.includes(field));
  if (!endpoint || !model || !caption || wanted.length === 0) return { fields: {}, warnings: [] };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        temperature: 0,
        max_tokens: 200,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: "You extract structured event data. Reply with a JSON object." },
          { role: "user", content: promptFor(caption, wanted) }
        ]
      }),
      signal: controller.signal
    });

    if (!response.ok) {
      return { fields: {}, warnings: [`local model HTTP ${response.status}`] };
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    if (!content) return { fields: {}, warnings: ["local model returned no content"] };

    const parsed = JSON.parse(String(content).replace(/^```(?:json)?\s*|\s*```$/g, ""));
    const fields = {};
    for (const field of wanted) {
      const value = parsed[field];
      if (value !== undefined && value !== null && value !== "") fields[field] = value;
    }
    return { fields, warnings: [] };
  } catch (error) {
    return { fields: {}, warnings: [`local model failed: ${error.message}`] };
  } finally {
    clearTimeout(timer);
  }
}
