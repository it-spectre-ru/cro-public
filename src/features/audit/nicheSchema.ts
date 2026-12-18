import { z } from "zod";

import { nicheSlugs } from "./nicheSlugs.ts";
const text = z.string().trim().min(1);
const percent = z.number().positive().max(100);
const image = z.string().regex(/^\/images\/audits\/[a-z-]+\.webp$/);
const issue = z.strictObject({
  id: z.int().min(1).max(3),
  element: text,
  problem: text,
  fix: text,
  x: percent,
  y: percent,
});
const niche = z.strictObject({
  code: z.string().regex(/^\d{2}$/),
  slug: z.enum(nicheSlugs),
  name: text,
  icon: text,
  funnelType: z.enum(["ecommerce", "lead_gen", "booking", "subscription", "app_install"]),
  medians: z
    .strictObject({
      crMedianPct: percent,
      crTopQuartilePct: percent,
      targetAction: text,
      sourceNote: text,
      methodologyUrl: z.literal("/methodology"),
    })
    .refine((m) => m.crTopQuartilePct >= m.crMedianPct),
  auditExample: z.strictObject({
    badge: text,
    siteContext: text,
    beforeImage: image,
    afterImage: image,
    imageAspect: z.enum(["16/9", "9/16"]),
    issues: z
      .array(issue)
      .min(2)
      .max(3)
      .refine((rows) => rows.every((row, i) => row.id === i + 1)),
    hypothesis: z.strictObject({ summary: text, expectedMetric: text }),
    ctaText: text,
    tags: z.array(text).min(1),
  }),
});
export const catalogSchema = z.strictObject({
  version: z.literal("2.0"),
  niches: z
    .array(niche)
    .length(nicheSlugs.length)
    .refine((list) =>
      list.every(
        (item, i) => item.slug === nicheSlugs[i] && item.code === String(i + 1).padStart(2, "0"),
      ),
    ),
});
export type Niche = z.infer<typeof niche>;
