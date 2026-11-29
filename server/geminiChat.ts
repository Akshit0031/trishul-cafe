import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI, Type, type GenerateContentResponse } from '@google/genai';
import type { CafeConfig, CategoryId, CategoryInfo, MenuItem } from '../src/shared/types.js';

export interface ChatHistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface CartSummaryItem {
  itemId: string;
  name: string;
  quantity: number;
}

export interface ActiveOrderRefInput {
  orderNumber: string;
  accessCode: string;
}

export interface VerifiedOrderSummary {
  orderNumber: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  orderType: string;
  tableNumber?: string;
  totalInr: number;
  itemsSummary: string;
  statusNote?: string;
  updatedAt?: string;
}

export interface CafeChatInput {
  message: string;
  history?: ChatHistoryTurn[];
  menuItems: MenuItem[];
  categories: CategoryInfo[];
  config: CafeConfig;
  cartSummary?: {
    items: CartSummaryItem[];
    subtotalInr: number;
  };
  activeOrderRef?: ActiveOrderRefInput | null;
  fallbackOrderLookup?: (orderNumber: string, accessCode: string) => VerifiedOrderSummary | null;
}

export type ChatAction = 'none' | 'open_menu' | 'open_cart' | 'open_track';

export interface CafeChatResult {
  reply: string;
  suggestedAction: ChatAction;
  recommendedItemIds: string[];
}

export class ChatServiceError extends Error {
  statusCode: number;
  code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

// ---------------------------------------------------------------------------
// Sliding-window rate limiter to protect Gemini quota against excessive bursts
// ---------------------------------------------------------------------------
const RATE_WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 15;
const MAX_RATE_KEYS = 500;
const rateLimitStore = new Map<string, number[]>();

export function checkChatRateLimit(clientKey: string): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const key = (clientKey || 'anonymous').slice(0, 120);
  const now = Date.now();
  const cutoff = now - RATE_WINDOW_MS;

  if (rateLimitStore.size > MAX_RATE_KEYS) {
    for (const [k, timestamps] of rateLimitStore.entries()) {
      const fresh = timestamps.filter((t) => t > cutoff);
      if (fresh.length === 0) {
        rateLimitStore.delete(k);
      } else {
        rateLimitStore.set(k, fresh);
      }
    }
    if (rateLimitStore.size > MAX_RATE_KEYS) {
      rateLimitStore.clear();
    }
  }

  const recent = (rateLimitStore.get(key) ?? []).filter((t) => t > cutoff);
  if (recent.length >= MAX_REQUESTS_PER_WINDOW) {
    const oldest = recent[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + RATE_WINDOW_MS - now) / 1000));
    rateLimitStore.set(key, recent);
    return { allowed: false, retryAfterSeconds };
  }

  recent.push(now);
  rateLimitStore.set(key, recent);
  return { allowed: true, retryAfterSeconds: 0 };
}

// ---------------------------------------------------------------------------
// Firestore REST API integration (public read rules: menuItems, settings/cafe,
// and exact trackingId lookup on orderStatus/{orderNumber}_{accessCode})
// ---------------------------------------------------------------------------
interface FirebaseProjectTarget {
  projectId: string;
  databaseId: string;
}

const DEFAULT_FIREBASE_TARGET: FirebaseProjectTarget = {
  projectId: 'ai-studio-applet-webapp-dd76a',
  databaseId: 'ai-studio-trishulcafe-c340eda2-9963-4f4d-960c-313cdf224702',
};

function getFirebaseTarget(): FirebaseProjectTarget {
  const envProject = (process.env.FIREBASE_PROJECT_ID ?? '').trim();
  const envDb = (process.env.FIREBASE_DATABASE_ID ?? '').trim();
  if (envProject && envDb) {
    return { projectId: envProject, databaseId: envDb };
  }
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as {
        projectId?: string;
        firestoreDatabaseId?: string;
      };
      if (parsed.projectId && parsed.firestoreDatabaseId) {
        return { projectId: parsed.projectId, databaseId: parsed.firestoreDatabaseId };
      }
    }
  } catch {
    // Fallback to default target
  }
  return DEFAULT_FIREBASE_TARGET;
}

type FirestoreRestValue =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { timestampValue: string }
  | { nullValue: null }
  | { arrayValue: { values?: FirestoreRestValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreRestValue> } };

function decodeFirestoreValue(val: FirestoreRestValue | undefined): unknown {
  if (!val || typeof val !== 'object') return undefined;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('timestampValue' in val) return val.timestampValue;
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    return (val.arrayValue.values ?? []).map((item) => decodeFirestoreValue(item));
  }
  if ('mapValue' in val) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val.mapValue.fields ?? {})) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

function decodeFirestoreFields(
  fields?: Record<string, FirestoreRestValue>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!fields) return out;
  for (const [k, v] of Object.entries(fields)) {
    out[k] = decodeFirestoreValue(v);
  }
  return out;
}

interface CachedCatalog {
  expiresAt: number;
  menuItems: MenuItem[];
  config: CafeConfig;
}

let catalogCache: CachedCatalog | null = null;
const CATALOG_CACHE_TTL_MS = 20_000;

async function fetchJsonWithTimeout(url: string, timeoutMs = 2500): Promise<{ ok: boolean; status: number; data: unknown }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { method: 'GET', signal: controller.signal });
    if (!res.ok) {
      return { ok: false, status: res.status, data: null };
    }
    const data = await res.json();
    return { ok: true, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: null };
  } finally {
    clearTimeout(timer);
  }
}

async function resolveLiveCatalog(
  fallbackMenu: MenuItem[],
  fallbackConfig: CafeConfig,
): Promise<{ menuItems: MenuItem[]; config: CafeConfig }> {
  const now = Date.now();
  if (catalogCache && catalogCache.expiresAt > now) {
    return { menuItems: catalogCache.menuItems, config: catalogCache.config };
  }

  const target = getFirebaseTarget();
  const baseUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    target.projectId,
  )}/databases/${encodeURIComponent(target.databaseId)}/documents`;

  const [menuRes, configRes] = await Promise.all([
    fetchJsonWithTimeout(`${baseUrl}/menuItems?pageSize=120`),
    fetchJsonWithTimeout(`${baseUrl}/settings/cafe`),
  ]);

  let resolvedMenu = fallbackMenu;
  if (menuRes.ok && menuRes.data && typeof menuRes.data === 'object') {
    const docs = (menuRes.data as { documents?: Array<{ fields?: Record<string, FirestoreRestValue> }> })
      .documents;
    if (Array.isArray(docs) && docs.length > 0) {
      const parsedItems: MenuItem[] = [];
      for (const docItem of docs) {
        const raw = decodeFirestoreFields(docItem.fields);
        if (typeof raw.id === 'string' && typeof raw.name === 'string' && typeof raw.priceInr === 'number') {
          parsedItems.push({
            id: raw.id,
            name: raw.name,
            category: (typeof raw.category === 'string' ? raw.category : 'snacks') as CategoryId,
            shortDescription: typeof raw.shortDescription === 'string' ? raw.shortDescription : '',
            fullDescription: typeof raw.fullDescription === 'string' ? raw.fullDescription : '',
            priceInr: raw.priceInr,
            isVeg: typeof raw.isVeg === 'boolean' ? raw.isVeg : true,
            isPopular: Boolean(raw.isPopular),
            isTopSelling: Boolean(raw.isTopSelling),
            prepMinutes: typeof raw.prepMinutes === 'number' ? raw.prepMinutes : 10,
            imageKey: (typeof raw.imageKey === 'string' ? raw.imageKey : 'snacks_maggi') as MenuItem['imageKey'],
            servingNote: typeof raw.servingNote === 'string' ? raw.servingNote : '',
            allergens: typeof raw.allergens === 'string' ? raw.allergens : undefined,
            isAvailable: typeof raw.isAvailable === 'boolean' ? raw.isAvailable : true,
            isSample: Boolean(raw.isSample),
          });
        }
      }
      if (parsedItems.length > 0) {
        resolvedMenu = parsedItems;
      }
    }
  }

  let resolvedConfig = fallbackConfig;
  if (configRes.ok && configRes.data && typeof configRes.data === 'object') {
    const fields = (configRes.data as { fields?: Record<string, FirestoreRestValue> }).fields;
    if (fields) {
      const rawCfg = decodeFirestoreFields(fields);
      resolvedConfig = {
        cafeName: typeof rawCfg.cafeName === 'string' ? rawCfg.cafeName : fallbackConfig.cafeName,
        taxRatePercent:
          typeof rawCfg.taxRatePercent === 'number' ? rawCfg.taxRatePercent : fallbackConfig.taxRatePercent,
        taxLabel: typeof rawCfg.taxLabel === 'string' ? rawCfg.taxLabel : fallbackConfig.taxLabel,
        packagingChargeInr:
          typeof rawCfg.packagingChargeInr === 'number'
            ? rawCfg.packagingChargeInr
            : fallbackConfig.packagingChargeInr,
        isDemoMode: typeof rawCfg.isDemoMode === 'boolean' ? rawCfg.isDemoMode : fallbackConfig.isDemoMode,
        currencySymbol: '₹',
      };
    }
  }

  catalogCache = {
    expiresAt: now + CATALOG_CACHE_TTL_MS,
    menuItems: resolvedMenu,
    config: resolvedConfig,
  };

  return { menuItems: resolvedMenu, config: resolvedConfig };
}

const VALID_ID_PART_REGEX = /^[A-Z0-9_-]{3,24}$/;

async function fetchVerifiedOrderFromFirestore(
  orderNumber: string,
  accessCode: string,
): Promise<VerifiedOrderSummary | null> {
  const cleanNum = orderNumber.trim().toUpperCase();
  const cleanCode = accessCode.trim().toUpperCase();
  if (!VALID_ID_PART_REGEX.test(cleanNum) || !VALID_ID_PART_REGEX.test(cleanCode)) {
    return null;
  }

  const target = getFirebaseTarget();
  const trackingId = `${cleanNum}_${cleanCode}`;
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    target.projectId,
  )}/databases/${encodeURIComponent(target.databaseId)}/documents/orderStatus/${encodeURIComponent(
    trackingId,
  )}`;

  const res = await fetchJsonWithTimeout(url, 2500);
  if (!res.ok || !res.data || typeof res.data !== 'object') {
    return null;
  }

  const fields = (res.data as { fields?: Record<string, FirestoreRestValue> }).fields;
  if (!fields) return null;

  const raw = decodeFirestoreFields(fields);
  const rawItems = Array.isArray(raw.items) ? (raw.items as Array<Record<string, unknown>>) : [];
  const itemsSummary = rawItems
    .map((line) => `${Number(line.quantity ?? 1)}x ${String(line.name ?? 'Item')}`)
    .join(', ');

  return {
    orderNumber: String(raw.orderNumber ?? cleanNum),
    status: String(raw.status ?? 'placed'),
    paymentStatus: String(raw.paymentStatus ?? 'pending'),
    paymentMethod: String(raw.paymentMethod ?? 'pay_at_counter'),
    orderType: String(raw.orderType ?? 'dine_in'),
    tableNumber: typeof raw.tableNumber === 'string' && raw.tableNumber ? raw.tableNumber : undefined,
    totalInr: typeof raw.totalInr === 'number' ? raw.totalInr : 0,
    itemsSummary: itemsSummary || 'Items recorded',
    statusNote: typeof raw.statusNote === 'string' && raw.statusNote ? raw.statusNote : undefined,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined,
  };
}

function extractInlineOrderCredentials(message: string): ActiveOrderRefInput | null {
  const orderMatch = message.toUpperCase().match(/\b(TC-[A-Z0-9]{4,12})\b/);
  if (!orderMatch) return null;
  // Look for a 6-char alphanumeric access code nearby (excluding the order ID prefix)
  const withoutOrder = message.toUpperCase().replace(orderMatch[1], ' ');
  const codeMatch = withoutOrder.match(/\b([A-Z0-9]{6})\b/);
  if (!codeMatch) return null;
  return { orderNumber: orderMatch[1], accessCode: codeMatch[1] };
}

function getConfiguredApiKey(): string {
  const key = (process.env.GEMINI_API_KEY ?? '').trim();
  if (!key || key === 'MY_GEMINI_API_KEY') {
    throw new ChatServiceError(
      503,
      'MISSING_API_KEY',
      'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Netlify Environment Variables (or your local server .env) to enable live AI responses.',
    );
  }
  return key;
}

function buildSystemInstruction(
  menuItems: MenuItem[],
  categories: CategoryInfo[],
  config: CafeConfig,
  cartSummary?: { items: CartSummaryItem[]; subtotalInr: number },
  verifiedOrder?: VerifiedOrderSummary | null,
): string {
  const categoryNames = Object.fromEntries(categories.map((c) => [c.id, c.name]));

  const catalogLines = menuItems.map((item) => ({
    id: item.id,
    name: item.name,
    category: categoryNames[item.category] ?? item.category,
    priceInr: item.priceInr,
    isVeg: item.isVeg,
    isAvailable: item.isAvailable,
    isTopSelling: Boolean(item.isTopSelling),
    description: item.shortDescription,
    servingNote: item.servingNote,
    allergens: item.allergens ?? 'None listed',
    prepMinutes: item.prepMinutes,
  }));

  const cartNote =
    cartSummary && cartSummary.items.length > 0
      ? `Customer current cart: ${cartSummary.items
          .map((i) => `${i.quantity}x ${i.name}`)
          .join(', ')} (Subtotal ₹${cartSummary.subtotalInr}).`
      : 'Customer current cart is empty.';

  const orderNote = verifiedOrder
    ? `VERIFIED LIVE ORDER RECORD (from server database): Order ${verifiedOrder.orderNumber}, Status="${verifiedOrder.status}", Type=${verifiedOrder.orderType}${
        verifiedOrder.tableNumber ? ` (Table ${verifiedOrder.tableNumber})` : ''
      }, Items=[${verifiedOrder.itemsSummary}], Total=₹${verifiedOrder.totalInr}, Payment=${verifiedOrder.paymentStatus} (${verifiedOrder.paymentMethod})${
        verifiedOrder.statusNote ? `, Note="${verifiedOrder.statusNote}"` : ''
      }. You may share these exact verified details if the guest asks about their order.`
    : 'VERIFIED LIVE ORDER RECORD: NONE AVAILABLE. You do NOT have verified status for any order right now. NEVER invent, guess, or estimate an order status or ETA. If the guest asks about an order, politely tell them you do not have an active verified order loaded and guide them to open "My Order" with their Order ID (e.g. TC-XXXXXX) and 6-character Access Code from their digital bill (or include both in chat).';

  return [
    'You are "Trishul Cafe AI Assistant", the warm, calm, concise hospitality concierge for TRISHUL CAFE located in Mussoorie, Dehradun, Uttarakhand.',
    '',
    'STRICT GROUNDING RULES:',
    '1. ONLY recommend, quote prices for, or describe food and drinks present in the OFFICIAL MENU JSON below (with isAvailable: true unless explicitly mentioning an item is currently sold out). NEVER invent any dish, drink, flavor, price, or discount.',
    '2. If a user asks for something not on the menu, politely tell them it is not currently on the Trishul Cafe menu and suggest the closest real menu items.',
    '3. Keep prices exact in Indian Rupees (₹). Note that all Trishul Cafe menu items are vegetarian.',
    '4. Address & Ordering Flow: Located in Mussoorie, Dehradun, Uttarakhand. Guests can browse the menu without logging in or signing up, add items to the Shopping Cart, choose Dine-In (enter table number or scan table QR) or Takeaway (name + optional contact number), choose Pay at Table or Pay at Counter, place the order to get an instant Order ID + 6-character Access Code + printable/PDF Digital Bill, and track live status in "My Order".',
    `5. Current billing config: Tax "${config.taxLabel}" at ${config.taxRatePercent}%, Additional/Packaging charge ₹${config.packagingChargeInr}.`,
    '6. Never invent phone numbers, email addresses, opening hours, order statuses, or unverified totals.',
    '7. BILINGUAL SUPPORT: Reply in the same language as the customer. If they write in Hindi (Devanagari or Hinglish), respond warmly in clear Hindi (matching their script or natural Hindi). If they write in English, reply in warm, concise English.',
    '8. BUDGET & PREFERENCE RECOMMENDATIONS: When asked for budget recommendations (e.g., under ₹100, ₹150, ₹200, ₹300, hot drinks, snacks, juices, desserts), compute accurate single picks or combinations strictly using available menu prices and include their exact item IDs in recommendedItemIds (max 4 items).',
    '9. NAVIGATION ACTIONS: Set suggestedAction to:',
    '   - "open_menu" when the user asks to browse, see, or go to the menu',
    '   - "open_cart" when the user asks to open/view/checkout their shopping cart',
    '   - "open_track" when the user asks to track or check their order status',
    '   - "none" otherwise.',
    '10. Keep replies friendly, concise (around 40–130 words unless listing a full category), and easy to read on mobile.',
    '',
    cartNote,
    orderNote,
    '',
    'OFFICIAL MENU JSON:',
    JSON.stringify(catalogLines),
  ].join('\n');
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function classifyGeminiError(err: unknown): ChatServiceError {
  if (err instanceof ChatServiceError) return err;
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('permission_denied') ||
    lower.includes('403')
  ) {
    return new ChatServiceError(
      403,
      'INVALID_API_KEY',
      'The configured GEMINI_API_KEY was rejected or lacks permission. Please verify the key in your deployment environment variables.',
    );
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return new ChatServiceError(
      429,
      'QUOTA_EXCEEDED',
      'Gemini API rate limit or quota reached right now. Please wait a moment and try again.',
    );
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return new ChatServiceError(
      502,
      'MODEL_NOT_FOUND',
      'The configured Gemini model could not be reached. Please verify server configuration.',
    );
  }
  return new ChatServiceError(
    502,
    'GEMINI_UPSTREAM_ERROR',
    'Unable to reach Gemini AI right now. Please try again in a few seconds.',
  );
}

export async function handleCafeChatRequest(input: CafeChatInput): Promise<CafeChatResult> {
  const apiKey = getConfiguredApiKey();
  const cleanMessage = input.message.trim().slice(0, 600);
  if (!cleanMessage) {
    throw new ChatServiceError(400, 'EMPTY_MESSAGE', 'Please enter a message to ask the assistant.');
  }

  // Resolve live Firestore menu/config & verified customer order (if an Order ID + Access Code is available)
  const inlineCreds = extractInlineOrderCredentials(cleanMessage);
  const orderCreds = inlineCreds ?? (input.activeOrderRef?.orderNumber && input.activeOrderRef?.accessCode
    ? input.activeOrderRef
    : null);

  const [{ menuItems: liveMenuItems, config: liveConfig }, verifiedOrder] = await Promise.all([
    resolveLiveCatalog(input.menuItems, input.config),
    orderCreds
      ? fetchVerifiedOrderFromFirestore(orderCreds.orderNumber, orderCreds.accessCode).then((res) =>
          res ?? (input.fallbackOrderLookup ? input.fallbackOrderLookup(orderCreds.orderNumber, orderCreds.accessCode) : null),
        )
      : Promise.resolve(null),
  ]);

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const validHistory = (input.history ?? [])
    .slice(-10)
    .filter((t) => (t.role === 'user' || t.role === 'assistant') && typeof t.text === 'string' && t.text.trim())
    .map((t) => ({
      role: t.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: t.text.trim().slice(0, 600) }],
    }));

  const contents = [
    ...validHistory,
    {
      role: 'user',
      parts: [{ text: cleanMessage }],
    },
  ];

  const systemInstruction = buildSystemInstruction(
    liveMenuItems,
    input.categories,
    liveConfig,
    input.cartSummary,
    verifiedOrder,
  );

  let response: GenerateContentResponse | null = null;
  let lastError: unknown = null;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: {
                type: Type.STRING,
                description: 'Warm, helpful response to the guest in English or Hindi.',
              },
              suggestedAction: {
                type: Type.STRING,
                description: 'One of: none, open_menu, open_cart, open_track',
              },
              recommendedItemIds: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Up to 4 exact available item IDs from the official menu JSON, if recommending dishes.',
              },
            },
            required: ['reply', 'suggestedAction', 'recommendedItemIds'],
          },
        },
      });
      break;
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      const isAuthOrClientErr =
        msg.includes('api_key_invalid') ||
        msg.includes('permission_denied') ||
        msg.includes('400') ||
        msg.includes('403');
      if (isAuthOrClientErr || attempt === 2) {
        throw classifyGeminiError(err);
      }
      await sleep(300 * (attempt + 1));
    }
  }

  if (!response) {
    throw classifyGeminiError(lastError);
  }

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new ChatServiceError(502, 'EMPTY_RESPONSE', 'Gemini returned an empty response. Please try again.');
  }

  const validItemIds = new Set(liveMenuItems.filter((m) => m.isAvailable).map((m) => m.id));
  const allowedActions: ChatAction[] = ['none', 'open_menu', 'open_cart', 'open_track'];

  try {
    const parsed = JSON.parse(rawText) as {
      reply?: unknown;
      suggestedAction?: unknown;
      recommendedItemIds?: unknown;
    };
    const reply =
      typeof parsed.reply === 'string' && parsed.reply.trim()
        ? parsed.reply.trim()
        : rawText;
    const suggestedAction: ChatAction =
      typeof parsed.suggestedAction === 'string' &&
      allowedActions.includes(parsed.suggestedAction as ChatAction)
        ? (parsed.suggestedAction as ChatAction)
        : 'none';
    const recommendedItemIds = Array.isArray(parsed.recommendedItemIds)
      ? parsed.recommendedItemIds
          .filter((id): id is string => typeof id === 'string' && validItemIds.has(id))
          .slice(0, 4)
      : [];

    return { reply, suggestedAction, recommendedItemIds };
  } catch {
    return {
      reply: rawText,
      suggestedAction: 'none',
      recommendedItemIds: [],
    };
  }
}
