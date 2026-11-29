import 'dotenv/config';
import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { CATEGORIES, INITIAL_CONFIG, INITIAL_SAMPLE_MENU } from './server/catalog.js';
import {
  ChatServiceError,
  checkChatRateLimit,
  handleCafeChatRequest,
  type ActiveOrderRefInput,
  type CartSummaryItem,
  type ChatHistoryTurn,
} from './server/geminiChat.js';
import type {
  CafeConfig,
  MenuItem,
  OrderLineItem,
  OrderRecord,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from './src/shared/types.js';

const PORT = Number(process.env.PORT) || 3000;
const app = express();
app.use(express.json({ limit: '100kb' }));

// In-memory demonstration store (single-instance preview mode)
const menuItems: MenuItem[] = INITIAL_SAMPLE_MENU.map((item) => ({ ...item }));
const cafeConfig: CafeConfig = { ...INITIAL_CONFIG };
const orders = new Map<string, OrderRecord>();

interface StaffSession {
  token: string;
  expiresAt: number;
}
const staffSessions = new Map<string, StaffSession>();

interface PasscodeHash {
  salt: string;
  hash: string;
}
let claimedPasscodeHash: PasscodeHash | null = null;

function hashPasscode(passcode: string, saltHex?: string): PasscodeHash {
  const salt = saltHex ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function verifyPasscodeMatch(candidate: string, stored: PasscodeHash): boolean {
  const candidateHash = crypto.scryptSync(candidate, stored.salt, 64);
  const storedBuf = Buffer.from(stored.hash, 'hex');
  if (candidateHash.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(candidateHash, storedBuf);
}

function verifyPlaintextConstantTime(candidate: string, expected: string): boolean {
  const candDigest = crypto.createHash('sha256').update(candidate).digest();
  const expDigest = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(candDigest, expDigest);
}

function getEnvPasscode(): string {
  return (process.env.STAFF_PASSCODE ?? '').trim();
}

function sanitizeText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, maxLength);
}

function generateOrderNumber(): string {
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `TC-${rand}`;
}

function computeOrderTotals(lineItems: OrderLineItem[], config: CafeConfig) {
  const subtotalInr = lineItems.reduce((sum, line) => sum + line.lineTotalInr, 0);
  const taxAmountInr = Math.round(((subtotalInr * config.taxRatePercent) / 100) * 100) / 100;
  const additionalChargeInr = Math.max(0, config.packagingChargeInr);
  const discountInr = 0;
  const totalInr = Math.round((subtotalInr + taxAmountInr + additionalChargeInr - discountInr) * 100) / 100;
  return {
    subtotalInr,
    taxRatePercent: config.taxRatePercent,
    taxLabel: config.taxLabel,
    taxAmountInr,
    additionalChargeInr,
    discountInr,
    totalInr,
  };
}

function seedDemoOrders() {
  const now = Date.now();
  const item1 = menuItems.find((m) => m.id === 'tc-tea-buransh');
  const item2 = menuItems.find((m) => m.id === 'tc-snacks-maggi');
  const item3 = menuItems.find((m) => m.id === 'tc-tea-chai');
  if (!item1 || !item2 || !item3) return;

  const sample1Lines: OrderLineItem[] = [
    {
      itemId: item1.id,
      name: item1.name,
      isVeg: item1.isVeg,
      unitPriceInr: item1.priceInr,
      quantity: 2,
      lineTotalInr: item1.priceInr * 2,
    },
    {
      itemId: item2.id,
      name: item2.name,
      isVeg: item2.isVeg,
      unitPriceInr: item2.priceInr,
      quantity: 1,
      lineTotalInr: item2.priceInr,
    },
  ];
  const totals1 = computeOrderTotals(sample1Lines, cafeConfig);
  const token1 = crypto.randomBytes(16).toString('hex');
  orders.set('TC-DEMO01', {
    orderNumber: 'TC-DEMO01',
    trackingToken: token1,
    accessCode: token1.slice(0, 6).toUpperCase(),
    createdAt: new Date(now - 14 * 60 * 1000).toISOString(),
    updatedAt: new Date(now - 9 * 60 * 1000).toISOString(),
    orderType: 'dine_in',
    tableNumber: '4',
    specialInstructions: 'Sample demo order: Less ice in Buransh Squash.',
    items: sample1Lines,
    ...totals1,
    paymentMethod: 'pay_on_table',
    paymentStatus: 'pending',
    status: 'preparing',
    statusNote: 'Sample demonstration order',
  });

  const sample2Lines: OrderLineItem[] = [
    {
      itemId: item3.id,
      name: item3.name,
      isVeg: item3.isVeg,
      unitPriceInr: item3.priceInr,
      quantity: 2,
      lineTotalInr: item3.priceInr * 2,
    },
  ];
  const totals2 = computeOrderTotals(sample2Lines, cafeConfig);
  const token2 = crypto.randomBytes(16).toString('hex');
  orders.set('TC-DEMO02', {
    orderNumber: 'TC-DEMO02',
    trackingToken: token2,
    accessCode: token2.slice(0, 6).toUpperCase(),
    createdAt: new Date(now - 4 * 60 * 1000).toISOString(),
    updatedAt: new Date(now - 4 * 60 * 1000).toISOString(),
    orderType: 'takeaway',
    customerName: 'Demo Guest',
    specialInstructions: 'Sample demo order awaiting staff acceptance.',
    items: sample2Lines,
    ...totals2,
    paymentMethod: 'pay_at_counter',
    paymentStatus: 'pending',
    status: 'placed',
    statusNote: 'Sample demonstration order',
  });
}

seedDemoOrders();

function requireStaffAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Staff authentication required.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const session = staffSessions.get(token);
  if (!session || session.expiresAt < Date.now()) {
    if (session) staffSessions.delete(token);
    res.status(401).json({ error: 'Staff session expired or invalid. Please sign in again.' });
    return;
  }
  next();
}

// Public Menu & Config
app.get('/api/menu', (_req: Request, res: Response) => {
  res.json({
    categories: CATEGORIES,
    items: menuItems,
    config: cafeConfig,
    publicUrl: 'https://trishul-cafe.netlify.app',
  });
});

// Check whether the QR target URL is publicly live (200) or unpublished (404 / auth-gated)
app.get('/api/public-url-status', async (req: Request, res: Response) => {
  const rawUrl = sanitizeText(req.query.url, 300);
  if (!rawUrl) {
    res.status(400).json({ reachable: false, status: 'invalid', message: 'Missing URL' });
    return;
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    res.status(400).json({ reachable: false, status: 'invalid', message: 'Invalid URL format' });
    return;
  }

  const allowedHostSuffixes = ['.netlify.app', '.netlify.live', '.web.app', '.firebaseapp.com'];
  const host = parsed.hostname.toLowerCase();
  const isAllowedHost = allowedHostSuffixes.some(
    (suffix) => host === suffix.replace(/^\./, '') || host.endsWith(suffix),
  );

  if (parsed.protocol !== 'https:' || !isAllowedHost) {
    res.json({ reachable: false, status: 'unverified', statusCode: 0 });
    return;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    const probe = await fetch(parsed.toString(), {
      method: 'GET',
      redirect: 'manual',
      signal: controller.signal,
    });
    if (probe.status >= 200 && probe.status < 300) {
      res.json({ reachable: true, status: 'live', statusCode: probe.status });
      return;
    }
    if (probe.status === 404) {
      res.json({ reachable: false, status: 'not_published', statusCode: 404 });
      return;
    }
    res.json({ reachable: false, status: 'auth_required', statusCode: probe.status });
  } catch {
    res.json({ reachable: false, status: 'unreachable', statusCode: 0 });
  } finally {
    clearTimeout(timeout);
  }
});

// Secure Server-Side Gemini Chatbot Endpoint
app.get('/api/chat', (_req: Request, res: Response) => {
  const key = (process.env.GEMINI_API_KEY ?? '').trim();
  const apiKeyConfigured = Boolean(key && key !== 'MY_GEMINI_API_KEY');
  res.json({
    ok: true,
    service: 'trishul-cafe-chat',
    apiKeyConfigured,
  });
});

app.post('/api/chat', async (req: Request, res: Response) => {
  const forwarded = req.headers['x-forwarded-for'];
  const clientIp =
    (typeof forwarded === 'string' ? forwarded.split(',')[0]?.trim() : '') ||
    req.ip ||
    'unknown';
  const rate = checkChatRateLimit(clientIp);
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSeconds));
    res.status(429).json({
      error: `Too many messages sent quickly. Please wait ${rate.retryAfterSeconds} seconds before trying again.`,
      code: 'RATE_LIMITED',
    });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const message = sanitizeText(body.message, 600);
  if (!message) {
    res.status(400).json({ error: 'Please enter a message.', code: 'EMPTY_MESSAGE' });
    return;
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
    const orderNumber = sanitizeText(rawRef.orderNumber, 24).toUpperCase();
    const accessCode = sanitizeText(rawRef.accessCode, 24).toUpperCase();
    if (orderNumber && accessCode) {
      activeOrderRef = { orderNumber, accessCode };
    }
  }

  try {
    const result = await handleCafeChatRequest({
      message,
      history,
      menuItems,
      categories: CATEGORIES,
      config: cafeConfig,
      cartSummary,
      activeOrderRef,
      fallbackOrderLookup: (orderNum, accessCode) => {
        const order = orders.get(orderNum.trim().toUpperCase());
        if (!order) return null;
        const cleanCode = accessCode.trim().toUpperCase();
        if (
          cleanCode.length !== order.accessCode.length ||
          !verifyPlaintextConstantTime(cleanCode, order.accessCode)
        ) {
          return null;
        }
        return {
          orderNumber: order.orderNumber,
          status: order.status,
          paymentStatus: order.paymentStatus,
          paymentMethod: order.paymentMethod,
          orderType: order.orderType,
          tableNumber: order.tableNumber,
          totalInr: order.totalInr,
          itemsSummary: order.items.map((l) => `${l.quantity}x ${l.name}`).join(', '),
          statusNote: order.statusNote,
          updatedAt: order.updatedAt,
        };
      },
    });
    res.json(result);
  } catch (err) {
    if (err instanceof ChatServiceError) {
      res.status(err.statusCode).json({ error: err.message, code: err.code });
      return;
    }
    res.status(500).json({
      error: 'Unable to process your chat request right now.',
      code: 'SERVER_ERROR',
    });
  }
});

// Guest Order Placement (Server-Side Price & Total Calculation)
app.post('/api/orders', (req: Request, res: Response) => {
  const body = req.body as Record<string, unknown>;
  const orderType = body?.orderType;
  if (orderType !== 'dine_in' && orderType !== 'takeaway') {
    res.status(400).json({ error: 'Order type must be dine_in or takeaway.' });
    return;
  }

  let tableNumber: string | undefined;
  let customerName: string | undefined;
  let contactNumber: string | undefined;

  if (orderType === 'dine_in') {
    const cleanedTable = sanitizeText(body.tableNumber, 16);
    if (!cleanedTable) {
      res.status(400).json({ error: 'Please provide your dine-in table number.' });
      return;
    }
    tableNumber = cleanedTable;
  } else {
    const cleanedName = sanitizeText(body.customerName, 60);
    if (!cleanedName || cleanedName.length < 2) {
      res.status(400).json({ error: 'Please provide your name for takeaway pickup.' });
      return;
    }
    customerName = cleanedName;
    const rawPhone = sanitizeText(body.contactNumber, 20);
    if (rawPhone) {
      if (!/^[0-9+\-\s]{7,18}$/.test(rawPhone)) {
        res.status(400).json({ error: 'Contact number format looks invalid.' });
        return;
      }
      contactNumber = rawPhone;
    }
  }

  const paymentMethod: PaymentMethod =
    body.paymentMethod === 'pay_on_table' ? 'pay_on_table' : 'pay_at_counter';
  const specialInstructions = sanitizeText(body.specialInstructions, 280);

  if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 50) {
    res.status(400).json({ error: 'Your cart must contain between 1 and 50 distinct items.' });
    return;
  }

  const verifiedLines: OrderLineItem[] = [];
  for (const entry of body.items) {
    if (!entry || typeof entry !== 'object') {
      res.status(400).json({ error: 'Invalid cart item payload.' });
      return;
    }
    const { itemId, quantity } = entry as { itemId?: unknown; quantity?: unknown };
    if (typeof itemId !== 'string' || typeof quantity !== 'number' || !Number.isInteger(quantity)) {
      res.status(400).json({ error: 'Each item requires a valid ID and integer quantity.' });
      return;
    }
    if (quantity < 1 || quantity > 50) {
      res.status(400).json({ error: 'Quantity per item must be between 1 and 50.' });
      return;
    }
    const catalogItem = menuItems.find((m) => m.id === itemId);
    if (!catalogItem) {
      res.status(400).json({ error: `Unknown menu item: ${itemId}` });
      return;
    }
    if (!catalogItem.isAvailable) {
      res.status(400).json({ error: `${catalogItem.name} is currently unavailable.` });
      return;
    }
    verifiedLines.push({
      itemId: catalogItem.id,
      name: catalogItem.name,
      isVeg: catalogItem.isVeg,
      unitPriceInr: catalogItem.priceInr,
      quantity,
      lineTotalInr: catalogItem.priceInr * quantity,
    });
  }

  let orderNumber = generateOrderNumber();
  while (orders.has(orderNumber)) {
    orderNumber = generateOrderNumber();
  }

  const trackingToken = crypto.randomBytes(16).toString('hex');
  const accessCode = trackingToken.slice(0, 6).toUpperCase();
  const nowIso = new Date().toISOString();
  const totals = computeOrderTotals(verifiedLines, cafeConfig);

  const newOrder: OrderRecord = {
    orderNumber,
    trackingToken,
    accessCode,
    createdAt: nowIso,
    updatedAt: nowIso,
    orderType,
    tableNumber,
    customerName,
    contactNumber,
    specialInstructions: specialInstructions || undefined,
    items: verifiedLines,
    ...totals,
    paymentMethod,
    paymentStatus: 'pending',
    status: 'placed',
  };

  orders.set(orderNumber, newOrder);

  res.status(201).json({ order: newOrder });
});

// Customer Order Tracking
app.get('/api/orders/:orderNumber', (req: Request, res: Response) => {
  const orderNumber = sanitizeText(req.params.orderNumber, 24).toUpperCase();
  const tokenParam = sanitizeText(req.query.token, 64);
  const codeParam = sanitizeText(req.query.code, 12).toUpperCase();

  const order = orders.get(orderNumber);
  if (!order) {
    res.status(404).json({ error: 'Order not found. Please check your Order ID and access code.' });
    return;
  }

  const tokenMatches =
    tokenParam.length === order.trackingToken.length &&
    verifyPlaintextConstantTime(tokenParam, order.trackingToken);
  const codeMatches =
    codeParam.length === order.accessCode.length &&
    verifyPlaintextConstantTime(codeParam, order.accessCode);

  if (!tokenMatches && !codeMatches) {
    res.status(403).json({
      error: 'Valid order access code required to view this order.',
    });
    return;
  }

  res.json({ order });
});

// Staff Auth Status
app.get('/api/staff/auth-status', (_req: Request, res: Response) => {
  const envPass = getEnvPasscode();
  if (envPass.length > 0) {
    res.json({ configured: true, source: 'env' });
    return;
  }
  if (claimedPasscodeHash !== null) {
    res.json({ configured: true, source: 'claimed' });
    return;
  }
  res.json({ configured: false, source: 'unclaimed' });
});

app.post('/api/staff/bootstrap', (req: Request, res: Response) => {
  if (getEnvPasscode().length > 0 || claimedPasscodeHash !== null) {
    res.status(409).json({ error: 'Staff passcode has already been configured.' });
    return;
  }
  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
  if (passcode.length < 6 || passcode.length > 64) {
    res.status(400).json({ error: 'Passcode must be between 6 and 64 characters.' });
    return;
  }

  claimedPasscodeHash = hashPasscode(passcode);
  const token = crypto.randomBytes(32).toString('hex');
  staffSessions.set(token, {
    token,
    expiresAt: Date.now() + 8 * 60 * 60 * 1000,
  });
  res.status(201).json({ token });
});

app.post('/api/staff/login', (req: Request, res: Response) => {
  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
  if (!passcode) {
    res.status(400).json({ error: 'Passcode is required.' });
    return;
  }

  const envPass = getEnvPasscode();
  let valid = false;
  if (envPass.length > 0) {
    valid = verifyPlaintextConstantTime(passcode, envPass);
  } else if (claimedPasscodeHash !== null) {
    valid = verifyPasscodeMatch(passcode, claimedPasscodeHash);
  } else {
    res.status(409).json({ error: 'Staff passcode is not set yet. Complete first-run setup.' });
    return;
  }

  if (!valid) {
    res.status(401).json({ error: 'Incorrect staff passcode.' });
    return;
  }

  const token = crypto.randomBytes(32).toString('hex');
  staffSessions.set(token, {
    token,
    expiresAt: Date.now() + 8 * 60 * 60 * 1000,
  });

  res.json({ token });
});

app.post('/api/staff/logout', requireStaffAuth, (req: Request, res: Response) => {
  const token = req.headers.authorization!.slice(7).trim();
  staffSessions.delete(token);
  res.json({ ok: true });
});

// Protected Staff Orders Management
app.get('/api/staff/orders', requireStaffAuth, (_req: Request, res: Response) => {
  const list = Array.from(orders.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
  res.json({ orders: list, config: cafeConfig });
});

const VALID_STATUSES: OrderStatus[] = [
  'placed',
  'accepted',
  'preparing',
  'ready',
  'completed',
  'cancelled',
];

app.patch('/api/staff/orders/:orderNumber/status', requireStaffAuth, (req: Request, res: Response) => {
  const orderNumber = sanitizeText(req.params.orderNumber, 24).toUpperCase();
  const order = orders.get(orderNumber);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  const nextStatus = req.body?.status as OrderStatus;
  if (!VALID_STATUSES.includes(nextStatus)) {
    res.status(400).json({ error: 'Invalid order status.' });
    return;
  }
  order.status = nextStatus;
  order.updatedAt = new Date().toISOString();
  if (typeof req.body?.statusNote === 'string') {
    order.statusNote = sanitizeText(req.body.statusNote, 140) || undefined;
  }
  res.json({ order });
});

const VALID_PAYMENT_STATUSES: PaymentStatus[] = ['pending', 'paid', 'refunded'];

app.patch('/api/staff/orders/:orderNumber/payment', requireStaffAuth, (req: Request, res: Response) => {
  const orderNumber = sanitizeText(req.params.orderNumber, 24).toUpperCase();
  const order = orders.get(orderNumber);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  const nextPay = req.body?.paymentStatus as PaymentStatus;
  if (!VALID_PAYMENT_STATUSES.includes(nextPay)) {
    res.status(400).json({ error: 'Invalid payment status.' });
    return;
  }
  order.paymentStatus = nextPay;
  order.updatedAt = new Date().toISOString();
  res.json({ order });
});

app.patch('/api/staff/config', requireStaffAuth, (req: Request, res: Response) => {
  const { taxRatePercent, taxLabel, packagingChargeInr } = req.body ?? {};
  if (typeof taxRatePercent === 'number') {
    if (!Number.isFinite(taxRatePercent) || taxRatePercent < 0 || taxRatePercent > 28) {
      res.status(400).json({ error: 'Tax rate must be between 0% and 28%.' });
      return;
    }
    cafeConfig.taxRatePercent = Math.round(taxRatePercent * 100) / 100;
  }
  if (typeof taxLabel === 'string') {
    const cleaned = sanitizeText(taxLabel, 40);
    if (cleaned) cafeConfig.taxLabel = cleaned;
  }
  if (typeof packagingChargeInr === 'number') {
    if (!Number.isFinite(packagingChargeInr) || packagingChargeInr < 0 || packagingChargeInr > 500) {
      res.status(400).json({ error: 'Additional charge must be between ₹0 and ₹500.' });
      return;
    }
    cafeConfig.packagingChargeInr = Math.round(packagingChargeInr);
  }
  res.json({ config: cafeConfig });
});

app.patch('/api/staff/menu/:id', requireStaffAuth, (req: Request, res: Response) => {
  const id = sanitizeText(req.params.id, 40);
  const item = menuItems.find((m) => m.id === id);
  if (!item) {
    res.status(404).json({ error: 'Menu item not found.' });
    return;
  }
  const { priceInr, shortDescription, isAvailable } = req.body ?? {};
  if (typeof priceInr === 'number') {
    if (!Number.isFinite(priceInr) || priceInr < 10 || priceInr > 10000) {
      res.status(400).json({ error: 'Price must be between ₹10 and ₹10,000.' });
      return;
    }
    item.priceInr = Math.round(priceInr);
  }
  if (typeof shortDescription === 'string') {
    const cleaned = sanitizeText(shortDescription, 180);
    if (cleaned.length >= 8) item.shortDescription = cleaned;
  }
  if (typeof isAvailable === 'boolean') {
    item.isAvailable = isAvailable;
  }
  res.json({ item });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response, next: NextFunction) => {
      if (req.path.startsWith('/api/')) return next();
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Trishul Cafe server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
