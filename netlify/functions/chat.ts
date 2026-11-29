import {
  ChatServiceError,
  checkChatRateLimit,
  handleCafeChatRequest,
  type ActiveOrderRefInput,
  type CartSummaryItem,
  type ChatHistoryTurn,
} from '../../server/geminiChat.js';
import { CATEGORIES, INITIAL_CONFIG, INITIAL_SAMPLE_MENU } from '../../src/shared/catalog.js';

interface NetlifyFunctionEvent {
  httpMethod: string;
  headers?: Record<string, string | undefined>;
  body: string | null;
  isBase64Encoded?: boolean;
}

const MAX_BODY_BYTES = 16_384;

function jsonResponse(
  statusCode: number,
  payload: unknown,
  extraHeaders?: Record<string, string>,
) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      ...(extraHeaders ?? {}),
    },
    body: JSON.stringify(payload),
  };
}

function getHeaderCaseInsensitive(
  headers: Record<string, string | undefined> | undefined,
  name: string,
): string {
  if (!headers) return '';
  const target = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === target && typeof v === 'string') {
      return v.trim();
    }
  }
  return '';
}

function extractClientIp(headers: Record<string, string | undefined> | undefined): string {
  const nfIp = getHeaderCaseInsensitive(headers, 'x-nf-client-connection-ip');
  if (nfIp) return nfIp;
  const forwarded = getHeaderCaseInsensitive(headers, 'x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]?.trim() || 'unknown';
  const clientIp = getHeaderCaseInsensitive(headers, 'client-ip');
  return clientIp || 'unknown';
}

export async function handler(event: NetlifyFunctionEvent) {
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 204,
      headers: { 'Cache-Control': 'no-store' },
      body: '',
    };
  }

  if (event.httpMethod === 'GET') {
    const key = (process.env.GEMINI_API_KEY ?? '').trim();
    const apiKeyConfigured = Boolean(key && key !== 'MY_GEMINI_API_KEY');
    return jsonResponse(200, {
      ok: true,
      service: 'trishul-cafe-chat',
      apiKeyConfigured,
    });
  }

  if (event.httpMethod !== 'POST') {
    return jsonResponse(405, { error: 'Method not allowed.', code: 'METHOD_NOT_ALLOWED' });
  }

  const clientIp = extractClientIp(event.headers);
  const rate = checkChatRateLimit(clientIp);
  if (!rate.allowed) {
    return jsonResponse(
      429,
      {
        error: `Too many messages sent quickly. Please wait ${rate.retryAfterSeconds} seconds before trying again.`,
        code: 'RATE_LIMITED',
      },
      { 'Retry-After': String(rate.retryAfterSeconds) },
    );
  }

  const rawBodyStr = event.body
    ? event.isBase64Encoded
      ? Buffer.from(event.body, 'base64').toString('utf8')
      : event.body
    : '';

  if (Buffer.byteLength(rawBodyStr, 'utf8') > MAX_BODY_BYTES) {
    return jsonResponse(413, { error: 'Request payload too large.', code: 'PAYLOAD_TOO_LARGE' });
  }

  let body: Record<string, unknown> = {};
  try {
    body = rawBodyStr ? (JSON.parse(rawBodyStr) as Record<string, unknown>) : {};
  } catch {
    return jsonResponse(400, { error: 'Invalid JSON request body.', code: 'INVALID_JSON' });
  }

  const message = typeof body.message === 'string' ? body.message.trim() : '';
  if (!message) {
    return jsonResponse(400, { error: 'Please enter a message.', code: 'EMPTY_MESSAGE' });
  }

  const history: ChatHistoryTurn[] = Array.isArray(body.history)
    ? body.history
        .filter(
          (item): item is ChatHistoryTurn =>
            Boolean(item) &&
            typeof item === 'object' &&
            ((item as ChatHistoryTurn).role === 'user' ||
              (item as ChatHistoryTurn).role === 'assistant') &&
            typeof (item as ChatHistoryTurn).text === 'string',
        )
        .slice(-10)
    : [];

  let cartSummary: { items: CartSummaryItem[]; subtotalInr: number } | undefined;
  if (body.cartSummary && typeof body.cartSummary === 'object') {
    const rawCart = body.cartSummary as { items?: unknown; subtotalInr?: unknown };
    if (Array.isArray(rawCart.items)) {
      const safeItems: CartSummaryItem[] = rawCart.items
        .filter(
          (i): i is CartSummaryItem =>
            Boolean(i) &&
            typeof i === 'object' &&
            typeof (i as CartSummaryItem).itemId === 'string' &&
            typeof (i as CartSummaryItem).name === 'string' &&
            typeof (i as CartSummaryItem).quantity === 'number',
        )
        .slice(0, 30);
      cartSummary = {
        items: safeItems,
        subtotalInr: typeof rawCart.subtotalInr === 'number' ? rawCart.subtotalInr : 0,
      };
    }
  }

  let activeOrderRef: ActiveOrderRefInput | null = null;
  if (body.activeOrderRef && typeof body.activeOrderRef === 'object') {
    const rawRef = body.activeOrderRef as { orderNumber?: unknown; accessCode?: unknown };
    if (typeof rawRef.orderNumber === 'string' && typeof rawRef.accessCode === 'string') {
      const orderNumber = rawRef.orderNumber.trim().slice(0, 24);
      const accessCode = rawRef.accessCode.trim().slice(0, 24);
      if (orderNumber && accessCode) {
        activeOrderRef = { orderNumber, accessCode };
      }
    }
  }

  try {
    const result = await handleCafeChatRequest({
      message,
      history,
      menuItems: INITIAL_SAMPLE_MENU,
      categories: CATEGORIES,
      config: INITIAL_CONFIG,
      cartSummary,
      activeOrderRef,
    });
    return jsonResponse(200, result);
  } catch (err) {
    if (err instanceof ChatServiceError) {
      return jsonResponse(err.statusCode, { error: err.message, code: err.code });
    }
    return jsonResponse(500, {
      error: 'Unable to process your chat request right now.',
      code: 'SERVER_ERROR',
    });
  }
}
