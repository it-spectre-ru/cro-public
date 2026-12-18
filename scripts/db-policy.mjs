/** @param {{DATABASE_URL?: string, ALLOW_PGLITE?: string}} env */
export function requireProductionDatabase(env) {
  if (!env.DATABASE_URL?.trim() && env.ALLOW_PGLITE !== "1") {
    throw new Error(
      "Production requires DATABASE_URL or explicit ALLOW_PGLITE=1 for temporary storage",
    );
  }
}
