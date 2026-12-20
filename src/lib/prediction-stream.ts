import type { PredictEvent, PredictResponse, StepIndex } from "./predict-types";

function validatePrediction(payload: PredictResponse | null): PredictResponse {
  const report = payload?.public_report;
  if (payload && !report && typeof payload.error?.code === "string" && payload.error.code.trim()) {
    return payload;
  }
  if (
    !payload ||
    payload.error ||
    !report ||
    typeof payload.input_url !== "string" ||
    typeof report.category_label !== "string" ||
    typeof report.summary !== "string" ||
    !Array.isArray(report.zones) ||
    !report.zones.every(
      (zone) =>
        zone &&
        ["hero", "trust", "cta", "tech"].includes(zone.id) &&
        typeof zone.label === "string" &&
        typeof zone.diagnosis === "string",
    )
  ) {
    throw new Error("Invalid prediction payload");
  }
  return payload;
}

export async function readPrediction(
  response: Response,
  onStep: (step: StepIndex) => void,
): Promise<PredictResponse> {
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/x-ndjson") || !response.body) {
    const text = await response.text();
    try {
      return validatePrediction(JSON.parse(text));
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
  return validatePrediction(result);
}
