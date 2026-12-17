import { config } from '../config.js';

async function call(model, action, body) {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:${action}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': config.geminiKey },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Gemini returned ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res.json();
}

export async function generateJson(instructions, input, responseSchema) {
  const data = await call(config.geminiModel, 'generateContent', {
    systemInstruction: { parts: [{ text: instructions }] },
    contents: [{ parts: [{ text: JSON.stringify(input) }] }],
    generationConfig: { responseMimeType: 'application/json', responseSchema },
  });
  return JSON.parse(data.candidates[0].content.parts[0].text);
}

export async function embed(text) {
  const model = config.geminiEmbedModel;
  const data = await call(model, 'embedContent', {
    model: `models/${model}`,
    content: { parts: [{ text }] },
    output_dimensionality: 768,
  });
  const values = data.embedding?.values ?? data.embeddings?.[0]?.values;
  if (!values?.length) throw new Error('Gemini returned no embedding');
  return values;
}
