import type { PredictEvent, PredictResponse, StepIndex } from "./predict-types";

export async function readPrediction(
  response: Response,
  onStep: (step: StepIndex) => void,
): Promise<PredictResponse> {
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/x-ndjson") || !response.body) {
    const text = await response.text();
    try {
      return JSON.parse(text) as PredictResponse;
    } catch {
      throw new Error(`Invalid prediction response (HTTP ${response.status})`);
    }
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let result: PredictResponse | null = null;
  const consume = (line: string) => {
    if (!line.trim()) return;
    const event = JSON.parse(line) as PredictEvent;
    if (event.type === "step" && [1, 2, 3].includes(event.step)) onStep(event.step);
    if (event.type === "result") result = event.payload;
  };
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) consume(line);
  }
  buffer += decoder.decode();
  if (buffer.trim()) consume(buffer);
  if (!result) {
    throw new Error(`Prediction stream ended before returning a result (HTTP ${response.status}).`);
  }
  return result;
}
