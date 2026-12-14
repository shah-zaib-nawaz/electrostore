import { env } from '@/lib/env';
import { Product } from '@/server/models/Product';

function isUsableKey(key?: string): key is string {
  if (!key) return false;
  const trimmed = key.trim();
  return (
    trimmed.length > 10 &&
    !trimmed.includes('mock') &&
    !trimmed.includes('your_') &&
    !trimmed.includes('placeholder')
  );
}

export interface ProviderEndpoint {
  name: 'openai' | 'vercel-gateway' | 'groq' | 'gemini' | 'openrouter';
  endpoint: string;
  apiKey: string;
  model: string;
}

/**
 * Returns ordered list of configured LLM endpoints:
 * 1. OpenAI -> 2. Vercel AI Gateway -> 3. Groq (free) -> 4. Google Gemini (free) -> 5. OpenRouter (free)
 */
export function getConfiguredProviders(isSimpleGreeting: boolean): ProviderEndpoint[] {
  const list: ProviderEndpoint[] = [];

  if (isUsableKey(env.OPENAI_API_KEY)) {
    list.push({
      name: 'openai',
      endpoint: 'https://api.openai.com/v1/chat/completions',
      apiKey: env.OPENAI_API_KEY,
      model: isSimpleGreeting ? 'gpt-4o-mini' : 'gpt-4o',
    });
  }

  if (isUsableKey(env.AI_GATEWAY_API_KEY)) {
    list.push({
      name: 'vercel-gateway',
      endpoint: 'https://ai-gateway.vercel.sh/v1/chat/completions',
      apiKey: env.AI_GATEWAY_API_KEY,
      model: 'openai/gpt-4o-mini',
    });
  }

  if (isUsableKey(env.GROQ_API_KEY)) {
    list.push({
      name: 'groq',
      endpoint: 'https://api.groq.com/openai/v1/chat/completions',
      apiKey: env.GROQ_API_KEY,
      model: isSimpleGreeting ? 'llama-3.1-8b-instant' : 'llama-3.3-70b-versatile',
    });
  }

  if (isUsableKey(env.GEMINI_API_KEY)) {
    list.push({
      name: 'gemini',
      endpoint: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
      apiKey: env.GEMINI_API_KEY,
      model: 'gemini-3.5-flash-lite',
    });
  }

  if (isUsableKey(env.OPENROUTER_API_KEY)) {
    list.push({
      name: 'openrouter',
      endpoint: 'https://openrouter.ai/api/v1/chat/completions',
      apiKey: env.OPENROUTER_API_KEY,
      model: 'meta-llama/llama-3.3-70b-instruct:free',
    });
  }

  return list;
}

async function fetchMatchingCatalogProducts(query: string) {
  const lower = query.toLowerCase();
  const budgetMatch = lower.match(/(?:under|below|max|budget)\s*\$?\s*(\d+)/);
  const maxPrice = budgetMatch ? Number(budgetMatch[1]) : undefined;

  const stopWords = new Set([
    'the', 'for', 'and', 'with', 'best', 'good', 'need', 'want', 'show', 'find',
    'under', 'below', 'above', 'over', 'what', 'which', 'compare', 'price', 'specs',
    'recommend', 'me', 'a', 'an', 'to', 'of', 'in', 'is', 'are', 'my', 'budget',
  ]);
  const keywords = lower
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !stopWords.has(w) && !/^\d+$/.test(w));

  const filter: Record<string, any> = { isActive: true };
  if (maxPrice !== undefined) {
    filter.price = { $lte: maxPrice };
  }
  if (keywords.length > 0) {
    const regexes = keywords.slice(0, 5).map((kw) => new RegExp(kw, 'i'));
    filter.$or = [
      { name: { $in: regexes } },
      { sku: { $in: regexes } },
      { tags: { $in: regexes } },
      { shortDescription: { $in: regexes } },
    ];
  }

  let matches = await Product.find(filter)
    .select('name sku price stock shortDescription slug')
    .sort({ isFeatured: -1, 'ratings.avg': -1 })
    .limit(5)
    .lean();

  if (matches.length === 0) {
    matches = await Product.find({ isActive: true, ...(maxPrice ? { price: { $lte: maxPrice } } : {}) })
      .select('name sku price stock shortDescription slug')
      .sort({ isFeatured: -1, 'ratings.avg': -1 })
      .limit(4)
      .lean();
  }

  return { matches, maxPrice };
}

/**
 * Calls configured cloud LLM providers in priority order with live MongoDB catalog RAG context.
 * Returns null if all providers fail or none are configured.
 */
export async function generateProviderReply(
  messages: Array<{ role: string; content: string }>,
  isSimpleGreeting: boolean
): Promise<{ text: string; provider: string } | null> {
  const providers = getConfiguredProviders(isSimpleGreeting);
  if (providers.length === 0) return null;

  const lastUserMessage = messages[messages.length - 1]?.content || '';
  const { matches } = await fetchMatchingCatalogProducts(lastUserMessage);
  const catalogContext =
    matches.length > 0
      ? matches
          .map(
            (p: any) =>
              `- ${p.name} (SKU: ${p.sku}) | $${p.price} | Stock: ${p.stock} | ${p.shortDescription || ''}`
          )
          .join('\n')
      : 'No exact SKU match found in catalog.';

  const systemPrompt =
    `You are ElectroBot, an expert AI Electronics Sales Consultant for ElectroStore AI.\n` +
    `Rules:\n` +
    `1. Only quote exact prices, SKUs, and stock from the LIVE CATALOG CONTEXT below.\n` +
    `2. Keep answers concise, technical, and helpful.\n` +
    `3. Store policy: Free shipping over $150, 30-day returns, Stripe Checkout.\n\n` +
    `LIVE CATALOG CONTEXT:\n${catalogContext}`;

  const payloadMessages = [
    { role: 'system', content: systemPrompt },
    ...messages.slice(-8).map((m) => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: String(m.content || ''),
    })),
  ];

  for (const provider of providers) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);

      const res = await fetch(provider.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${provider.apiKey}`,
        },
        body: JSON.stringify({
          model: provider.model,
          messages: payloadMessages,
          temperature: 0.4,
          max_tokens: 500,
        }),
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        console.warn(`[ElectroBot] ${provider.name} HTTP ${res.status}: ${errBody.slice(0, 200)}`);
        continue;
      }

      const data = (await res.json()) as any;
      const text = data?.choices?.[0]?.message?.content?.trim();
      if (text) {
        return { text, provider: provider.name };
      }
    } catch (err: any) {
      console.warn(`[ElectroBot] ${provider.name} failed:`, err?.message || err);
    }
  }

  return null;
}

/**
 * Free, zero-API-key fallback powered directly by MongoDB product catalog & store policies.
 */
export async function generateCatalogFallbackReply(query: string): Promise<string> {
  const q = query.trim();
  const lower = q.toLowerCase();

  if (/^(hi|hello|hey|salam|assalam)/i.test(lower)) {
    return (
      `Hello! I'm **ElectroBot**, your ElectroStore AI hardware consultant.\n\n` +
      `Ask me about GPUs, CPUs, laptops, 4K OLED monitors, or budgets (for example: *"best GPU under $1200"* or *"compare RTX 5090 vs RTX 5080"*), and I'll pull live stock and pricing directly from our catalog.`
    );
  }

  if (/shipping|delivery|return|warranty|refund|payment|stripe/i.test(lower)) {
    return (
      `Here are our **ElectroStore AI** store policies:\n` +
      `• **Shipping:** Free express shipping on orders over **$150** (2–3 business days).\n` +
      `• **Returns:** 30-day hassle-free return window on unopened or defective hardware.\n` +
      `• **Payments:** Secured by **Stripe Checkout** (major cards & digital wallets supported).`
    );
  }

  const { matches, maxPrice } = await fetchMatchingCatalogProducts(q);

  if (matches.length === 0) {
    return `I couldn't find active products matching "${q}" right now. Try browsing **/products** or asking about GPUs, laptops, CPUs, or monitors.`;
  }

  const lines = matches.map((p: any) => {
    const stockText = p.stock > 0 ? `${p.stock} in stock` : 'Out of stock';
    const desc = p.shortDescription ? ` — ${p.shortDescription}` : '';
    return `• **${p.name}** (\`${p.sku}\`) — **$${Number(p.price).toLocaleString()}** (${stockText})${desc}`;
  });

  return (
    `Here are the top matching products from our live **ElectroStore** catalog${maxPrice ? ` under $${maxPrice}` : ''}:\n\n` +
    `${lines.join('\n')}\n\n` +
    `Visit **/products** or click any product card to view full specs and add it to your cart.`
  );
}
