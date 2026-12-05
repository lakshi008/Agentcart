import type { Product, ScoredProduct, StructuredIntent } from "@/types";
import { searchCatalog, getProductsByIds } from "@/lib/catalog";

/**
 * Ranking is ONLY performed after hard retrieval constraints have been applied.
 * A product that is not the requested type, category, budget, or in stock is
 * never scored as a "near miss". This is the key guardrail that prevents a
 * request such as "running shoes under ₹3,000" from selecting a polo shirt.
 */
export function rankProducts(intent: StructuredIntent): ScoredProduct[] {
  const candidates = searchCatalog(intent);

  const scored = candidates.map((product) => scoreProduct(product, intent));
  return scored.sort((a, b) => b.score - a.score);
}

// Category, product type, budget and stock are hard filters in searchCatalog(),
// so every candidate already passes them. Scoring them again would give every
// product the same points. The score below only uses signals that actually
// differ between candidates.
//
//   Relevance        35  how well the product name matches what was asked for
//   Trusted Rating   25  star rating, adjusted for how many reviews back it up
//   Preference Match 20  comfort / durable / budget / premium etc.
//   Popularity       10  number of reviews (log scale)
//   Value            10  discount off the listed MRP

const RATING_PRIOR_MEAN = 4.0; // typical rating in the catalog
const RATING_PRIOR_WEIGHT = 50; // reviews needed before a rating is fully trusted

function norm(value: unknown): string {
  return String(value ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x));
}

function scoreProduct(product: Product, intent: StructuredIntent): ScoredProduct {
  const ratingCount = Number(product.attributes.ratingCount ?? 0) || 0;
  const discountPercent = Number(product.attributes.discountPercent ?? 0) || 0;

  const breakdown: ScoredProduct["breakdown"] = [
    { label: "Relevance", points: Math.round(scoreRelevance(product, intent) * 35), max: 35 },
    { label: "Trusted Rating", points: Math.round(scoreTrustedRating(product.rating, ratingCount) * 25), max: 25 },
    { label: "Preference Match", points: scorePreferences(product, intent.preferences), max: 20 },
    { label: "Popularity", points: Math.round(clamp01(Math.log10(ratingCount + 1) / 4) * 10), max: 10 },
    { label: "Value", points: Math.round(clamp01(discountPercent / 70) * 10), max: 10 },
  ];

  const total = breakdown.reduce((sum, b) => sum + b.points, 0);
  const max = breakdown.reduce((sum, b) => sum + b.max, 0);
  const score = Math.round((total / max) * 100);
  return { product, score, breakdown };
}

/**
 * Fraction of the shopper's key words found in the product. A word in the
 * product name counts fully; a word only in the description/category counts
 * half, because titles are the most reliable signal in this dataset.
 */
function scoreRelevance(product: Product, intent: StructuredIntent): number {
  const terms = new Set(
    norm([intent.productType, intent.product, ...intent.requiredTerms].filter(Boolean).join(" "))
      .split(/\s+/)
      .filter((t) => t.length >= 3),
  );
  if (terms.size === 0) return 0.5;

  const name = norm(product.name);
  const rest = norm([product.description, product.category, product.attributes.productType, product.attributes.keywords].join(" "));

  let hits = 0;
  for (const t of terms) {
    if (name.includes(t)) hits += 1;
    else if (rest.includes(t)) hits += 0.5;
  }
  return hits / terms.size;
}

/**
 * Bayesian average: a 5.0★ product with 3 reviews is pulled toward the
 * catalog average, while a 4.4★ product with 20,000 reviews keeps its rating.
 * Mapped so 3.0★ → 0 and 5.0★ → 1.
 */
function scoreTrustedRating(rating: number, ratingCount: number): number {
  const trusted = (RATING_PRIOR_WEIGHT * RATING_PRIOR_MEAN + ratingCount * rating) / (RATING_PRIOR_WEIGHT + ratingCount);
  return clamp01((trusted - 3) / 2);
}

function scorePreferences(product: Product, preferences: string[]): number {
  if (preferences.length === 0) return 10; // neutral: no preference stated

  const quality = Number(product.attributes.quality ?? product.attributes.comfort ?? product.rating * 2);
  const durability = Number(product.attributes.durability ?? quality);
  const text = `${product.name} ${product.description} ${product.category} ${Object.entries(product.attributes).map(([k, v]) => `${k} ${v}`).join(" ")}`.toLowerCase();

  let hits = 0;
  for (const pref of preferences) {
    const p = pref.toLowerCase();
    if ((p.includes("comfort") || p.includes("support") || p.includes("quality")) && quality >= 7) hits++;
    else if (p.includes("durab") && durability >= 7) hits++;
    else if ((p.includes("light") || p.includes("portable")) && quality >= 6) hits++;
    else if (p.includes("run") && text.includes("run")) hits++;
    else if ((p.includes("cheap") || p.includes("afford") || p.includes("budget")) && product.price <= 2000) hits++;
    else if ((p.includes("premium") || p.includes("expensive") || p.includes("high quality")) && product.price >= 3000) hits++;
    else if (text.includes(p)) hits++;
  }

  return Math.round((hits / preferences.length) * 20);
}

export function explainSelection(best: ScoredProduct, intent: StructuredIntent): string {
  const reasons: string[] = [];
  const topFactor = [...best.breakdown].sort((a, b) => b.points / b.max - a.points / a.max)[0];

  if (topFactor.label === "Preference Match" && intent.preferences.length) {
    reasons.push(`matches your ${intent.preferences.join(", ")} preference`);
  }
  const ratingCount = Number(best.product.attributes.ratingCount ?? 0) || 0;
  reasons.push(
    ratingCount > 0
      ? `is rated ${best.product.rating}★ across ${ratingCount.toLocaleString("en-IN")} reviews`
      : `has a ${best.product.rating}★ rating`,
  );
  const discount = Number(best.product.attributes.discountPercent ?? 0) || 0;
  if (discount >= 20) reasons.push(`is ${discount}% off its listed price`);

  let explanation = `I selected ${best.product.name} because it ${reasons.slice(0, 3).join(", ")}.`;
  if (intent.budget != null) {
    explanation += ` It is within your ₹${intent.budget.toLocaleString("en-IN")} budget.`;
  }
  return explanation;
}

export function findUpsell(primary: Product, intent: StructuredIntent): { product: Product; reason: string } | null {
  const related = getProductsByIds(primary.relatedProducts).filter((p) => p.stock > 0);
  if (related.length === 0) return null;
  const remainingBudget = intent.budget != null ? Math.max(0, intent.budget - primary.price) : Infinity;
  const affordable = related.filter((p) => p.price <= remainingBudget || intent.budget == null);
  // Never add an upsell that makes the proposed cart exceed the shopper's
  // stated budget. Budget is a hard shopping constraint, not a score.
  if (affordable.length === 0) return null;
  const ranked = [...affordable].sort((a, b) => (b.rating * 20 - b.price / 100) - (a.rating * 20 - a.price / 100));
  const pick = ranked[0];
  return { product: pick, reason: buildUpsellReason(primary, pick) };
}

function buildUpsellReason(primary: Product, upsell: Product): string {
  if (upsell.category === primary.category) return `Another relevant pick in ${primary.category.toLowerCase()}.`;
  if (String(upsell.attributes.brand ?? "") === String(primary.attributes.brand ?? "") && primary.attributes.brand) {
    return `Same brand as ${primary.name}.`;
  }
  return `Relevant alongside ${primary.name}.`;
}
