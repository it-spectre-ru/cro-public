// The live service must never start with the preview's in-memory database.
if (!process.env.DATABASE_URL?.trim()) {
  throw new Error("DATABASE_URL is required for stas-live");
}
await import("./runtime.mjs");
