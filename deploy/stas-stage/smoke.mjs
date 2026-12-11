import assert from "node:assert/strict";

const base = new URL(process.argv[2]);
const get = (path = "") => fetch(new URL(path, base), { signal: AbortSignal.timeout(5_000) });

for (let attempt = 0; ; attempt++) {
  try {
    const page = await get();
    assert.equal(page.status, 200);
    const html = await page.text();
    const assets = [...html.matchAll(/(?:href|src)="([^"]+\/assets\/[^"]+\.(?:css|js))"/g)].map(
      ([, url]) => url,
    );
    for (const suffix of [".css", ".js"]) {
      assert(
        assets.some((url) => url.endsWith(suffix)),
        `Missing ${suffix} in preview HTML`,
      );
    }
    for (const asset of new Set(assets)) {
      assert(asset.startsWith(base.pathname), `Asset outside preview prefix: ${asset}`);
      const response = await get(asset);
      assert.equal(response.status, 200, asset);
      await response.body?.cancel();
    }
    const manifest = await get("__grok/manifest.webmanifest");
    assert.equal(manifest.status, 200);
    assert.equal((await manifest.json()).start_url, base.pathname);
    const audit = await get("api/v1/audits/00000000-0000-4000-8000-000000000001");
    assert.equal(audit.status, 404);
    assert.equal((await audit.json()).error.code, "REPORT_NOT_FOUND");
    console.log(`Verified ${base}`);
    break;
  } catch (error) {
    if (attempt === 14) throw error;
    await new Promise((resolve) => setTimeout(resolve, 1_000));
  }
}
