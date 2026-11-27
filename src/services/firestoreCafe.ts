import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
  type DocumentData,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, PRIMARY_ADMIN_EMAIL } from '../firebase';
import { INITIAL_CONFIG, INITIAL_SAMPLE_MENU } from '../shared/catalog';
import type {
  CafeConfig,
  MenuItem,
  OrderLineItem,
  OrderRecord,
  OrderStatus,
  OrderType,
  PaymentMethod,
  PaymentStatus,
} from '../shared/types';

function sanitizeText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, maxLength);
}

function randomHex(byteLength: number): string {
  const bytes = new Uint8Array(byteLength);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < byteLength; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

function timestampToIso(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (value && typeof value === 'object' && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

function sortMenuLikeCatalog(items: MenuItem[]): MenuItem[] {
  const orderMap = new Map<string, number>();
  INITIAL_SAMPLE_MENU.forEach((m, idx) => orderMap.set(m.id, idx));
  return [...items].sort((a, b) => {
    const idxA = orderMap.get(a.id) ?? 9999;
    const idxB = orderMap.get(b.id) ?? 9999;
    if (idxA !== idxB) return idxA - idxB;
    return a.name.localeCompare(b.name);
  });
}

function mapDocToOrderRecord(data: DocumentData, fallbackTrackingToken?: string): OrderRecord {
  return {
    orderNumber: String(data.orderNumber ?? ''),
    trackingToken: String(
      data.trackingToken ??
        fallbackTrackingToken ??
        `${String(data.orderNumber ?? '')}_${String(data.accessCode ?? '')}`,
    ),
    accessCode: String(data.accessCode ?? ''),
    createdAt: timestampToIso(data.createdAt),
    updatedAt: timestampToIso(data.updatedAt),
    orderType: data.orderType === 'takeaway' ? 'takeaway' : 'dine_in',
    ...(typeof data.tableNumber === 'string' && data.tableNumber ? { tableNumber: data.tableNumber } : {}),
    ...(typeof data.customerName === 'string' && data.customerName ? { customerName: data.customerName } : {}),
    ...(typeof data.contactNumber === 'string' && data.contactNumber ? { contactNumber: data.contactNumber } : {}),
    ...(typeof data.specialInstructions === 'string' && data.specialInstructions
      ? { specialInstructions: data.specialInstructions }
      : {}),
    items: Array.isArray(data.items) ? (data.items as OrderLineItem[]) : [],
    subtotalInr: Number(data.subtotalInr ?? 0),
    taxRatePercent: Number(data.taxRatePercent ?? 0),
    taxLabel: String(data.taxLabel ?? 'Tax'),
    taxAmountInr: Number(data.taxAmountInr ?? 0),
    additionalChargeInr: Number(data.additionalChargeInr ?? 0),
    discountInr: Number(data.discountInr ?? 0),
    totalInr: Number(data.totalInr ?? 0),
    paymentMethod: data.paymentMethod === 'pay_on_table' ? 'pay_on_table' : 'pay_at_counter',
    paymentStatus:
      data.paymentStatus === 'paid'
        ? 'paid'
        : data.paymentStatus === 'refunded'
          ? 'refunded'
          : 'pending',
    status: (data.status as OrderStatus) ?? 'placed',
    ...(typeof data.statusNote === 'string' && data.statusNote ? { statusNote: data.statusNote } : {}),
  };
}

export function subscribeMenuAndConfig(
  onMenu: (items: MenuItem[]) => void,
  onConfig: (config: CafeConfig) => void,
): Unsubscribe {
  const menuRef = collection(db, 'menuItems');
  const configRef = doc(db, 'settings', 'cafe');

  const unsubMenu = onSnapshot(
    menuRef,
    (snapshot) => {
      if (snapshot.empty) {
        onMenu(INITIAL_SAMPLE_MENU);
        return;
      }
      const list = snapshot.docs.map((d) => d.data() as MenuItem);
      onMenu(sortMenuLikeCatalog(list));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'menuItems');
    },
  );

  const unsubConfig = onSnapshot(
    configRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        onConfig(INITIAL_CONFIG);
        return;
      }
      onConfig(snapshot.data() as CafeConfig);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, 'settings/cafe');
    },
  );

  return () => {
    unsubMenu();
    unsubConfig();
  };
}

export interface PlaceOrderInput {
  orderType: OrderType;
  tableNumber?: string;
  customerName?: string;
  contactNumber?: string;
  paymentMethod: PaymentMethod;
  specialInstructions?: string;
  cartItems: { itemId: string; quantity: number }[];
  liveMenuItems: MenuItem[];
  config: CafeConfig;
}

export async function placeGuestOrderInFirestore(input: PlaceOrderInput): Promise<OrderRecord> {
  const { orderType, paymentMethod, cartItems, liveMenuItems, config } = input;

  if (orderType !== 'dine_in' && orderType !== 'takeaway') {
    throw new Error('Order type must be Dine-In or Takeaway.');
  }

  let cleanTable: string | undefined;
  let cleanCustomerName: string | undefined;
  let cleanContact: string | undefined;

  if (orderType === 'dine_in') {
    cleanTable = sanitizeText(input.tableNumber, 16);
    if (!cleanTable) {
      throw new Error('Please enter your table number.');
    }
  } else {
    cleanCustomerName = sanitizeText(input.customerName, 60);
    if (cleanCustomerName.length < 2) {
      throw new Error('Please enter your name for takeaway pickup.');
    }
    const rawPhone = sanitizeText(input.contactNumber, 20);
    if (rawPhone) {
      if (!/^[0-9+\-\s]{7,18}$/.test(rawPhone)) {
        throw new Error('Please enter a valid contact number or leave it blank.');
      }
      cleanContact = rawPhone;
    }
  }

  const cleanInstructions = sanitizeText(input.specialInstructions, 280);

  if (!Array.isArray(cartItems) || cartItems.length === 0 || cartItems.length > 50) {
    throw new Error('Your cart must contain between 1 and 50 items.');
  }

  const verifiedLines: OrderLineItem[] = [];
  for (const entry of cartItems) {
    const qty = Math.trunc(entry.quantity);
    if (!entry.itemId || !Number.isInteger(qty) || qty < 1 || qty > 50) {
      throw new Error('Each item must have an integer quantity between 1 and 50.');
    }
    const catalogItem = liveMenuItems.find((m) => m.id === entry.itemId);
    if (!catalogItem) {
      throw new Error(`Menu item ${entry.itemId} could not be found.`);
    }
    if (!catalogItem.isAvailable) {
      throw new Error(`${catalogItem.name} is currently marked sold out.`);
    }
    const unitPrice = Math.round(catalogItem.priceInr * 100) / 100;
    verifiedLines.push({
      itemId: catalogItem.id,
      name: catalogItem.name,
      isVeg: catalogItem.isVeg,
      unitPriceInr: unitPrice,
      quantity: qty,
      lineTotalInr: Math.round(unitPrice * qty * 100) / 100,
    });
  }

  const subtotalInr = Math.round(verifiedLines.reduce((sum, l) => sum + l.lineTotalInr, 0) * 100) / 100;
  const taxRatePercent = Math.max(0, Math.min(28, Number(config.taxRatePercent) || 0));
  const taxLabel = sanitizeText(config.taxLabel, 40) || 'Tax (Configurable)';
  const taxAmountInr = Math.round(((subtotalInr * taxRatePercent) / 100) * 100) / 100;
  const additionalChargeInr = Math.max(0, Math.min(500, Number(config.packagingChargeInr) || 0));
  const discountInr = 0;
  const totalInr = Math.round((subtotalInr + taxAmountInr + additionalChargeInr) * 100) / 100;

  const orderNumber = `TC-${randomHex(3)}`;
  const accessCode = randomHex(3);
  const trackingToken = `${orderNumber}_${accessCode}`;

  const sharedCore = {
    orderNumber,
    accessCode,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    orderType,
    ...(orderType === 'dine_in' && cleanTable ? { tableNumber: cleanTable } : {}),
    ...(orderType === 'takeaway' && cleanCustomerName ? { customerName: cleanCustomerName } : {}),
    ...(cleanInstructions ? { specialInstructions: cleanInstructions } : {}),
    items: verifiedLines,
    subtotalInr,
    taxRatePercent,
    taxLabel,
    taxAmountInr,
    additionalChargeInr,
    discountInr,
    totalInr,
    paymentMethod,
    paymentStatus: 'pending' as const,
    status: 'placed' as const,
  };

  const fullOrderPayload = {
    ...sharedCore,
    trackingToken,
    ...(orderType === 'takeaway' && cleanContact ? { contactNumber: cleanContact } : {}),
  };

  const batch = writeBatch(db);
  const orderRef = doc(db, 'orders', orderNumber);
  const statusRef = doc(db, 'orderStatus', trackingToken);

  batch.set(orderRef, fullOrderPayload);
  batch.set(statusRef, sharedCore);

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `orders/${orderNumber}`);
  }

  const nowIso = new Date().toISOString();
  return {
    orderNumber,
    trackingToken,
    accessCode,
    createdAt: nowIso,
    updatedAt: nowIso,
    orderType,
    ...(cleanTable ? { tableNumber: cleanTable } : {}),
    ...(cleanCustomerName ? { customerName: cleanCustomerName } : {}),
    ...(cleanContact ? { contactNumber: cleanContact } : {}),
    ...(cleanInstructions ? { specialInstructions: cleanInstructions } : {}),
    items: verifiedLines,
    subtotalInr,
    taxRatePercent,
    taxLabel,
    taxAmountInr,
    additionalChargeInr,
    discountInr,
    totalInr,
    paymentMethod,
    paymentStatus: 'pending',
    status: 'placed',
  };
}

export function subscribeOrderStatus(
  orderNumber: string,
  accessCode: string,
  onOrder: (order: OrderRecord) => void,
  onNotFound: () => void,
  onError: (msg: string) => void,
): Unsubscribe {
  const cleanNum = orderNumber.trim().toUpperCase();
  const cleanCode = accessCode.trim().toUpperCase();
  const validIdRegex = /^[a-zA-Z0-9_-]+$/;

  if (!validIdRegex.test(cleanNum) || !validIdRegex.test(cleanCode)) {
    onError('Please enter a valid Order ID (e.g., TC-1A2B3C) and 6-character Access Code.');
    return () => {};
  }

  const trackingId = `${cleanNum}_${cleanCode}`;
  const statusRef = doc(db, 'orderStatus', trackingId);

  return onSnapshot(
    statusRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        onNotFound();
        return;
      }
      onOrder(mapDocToOrderRecord(snapshot.data(), trackingId));
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, `orderStatus/${trackingId}`);
    },
  );
}

export async function checkUserIsAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (user.email === PRIMARY_ADMIN_EMAIL) return true;
  const adminRef = doc(db, 'admins', user.uid);
  try {
    const snap = await getDoc(adminRef);
    return snap.exists();
  } catch {
    return false;
  }
}

export function subscribeAdminOrders(
  onOrders: (orders: OrderRecord[]) => void,
): Unsubscribe {
  const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => mapDocToOrderRecord(d.data()));
      onOrders(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'orders');
    },
  );
}

export async function updateAdminOrderStatus(
  order: OrderRecord,
  status: OrderStatus,
  statusNote?: string,
): Promise<void> {
  const cleanNote = sanitizeText(statusNote, 140);
  const trackingId = `${order.orderNumber}_${order.accessCode}`;
  const patch = {
    status,
    updatedAt: serverTimestamp(),
    ...(cleanNote ? { statusNote: cleanNote } : {}),
  };

  const batch = writeBatch(db);
  batch.update(doc(db, 'orders', order.orderNumber), patch);
  batch.update(doc(db, 'orderStatus', trackingId), patch);

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${order.orderNumber}`);
  }
}

export async function updateAdminOrderPayment(
  order: OrderRecord,
  paymentStatus: PaymentStatus,
): Promise<void> {
  const trackingId = `${order.orderNumber}_${order.accessCode}`;
  const patch = {
    paymentStatus,
    updatedAt: serverTimestamp(),
  };

  const batch = writeBatch(db);
  batch.update(doc(db, 'orders', order.orderNumber), patch);
  batch.update(doc(db, 'orderStatus', trackingId), patch);

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${order.orderNumber}`);
  }
}

export async function seedCatalogIfEmptyAsAdmin(): Promise<boolean> {
  try {
    const existingMenu = await getDocs(collection(db, 'menuItems'));
    const existingConfig = await getDoc(doc(db, 'settings', 'cafe'));

    if (!existingMenu.empty && existingConfig.exists()) {
      return false;
    }

    const batch = writeBatch(db);
    if (existingMenu.empty) {
      for (const item of INITIAL_SAMPLE_MENU) {
        const cleanItem: Record<string, unknown> = {
          id: item.id,
          name: item.name,
          category: item.category,
          shortDescription: item.shortDescription,
          fullDescription: item.fullDescription,
          priceInr: item.priceInr,
          isVeg: item.isVeg,
          isPopular: item.isPopular,
          prepMinutes: item.prepMinutes,
          imageKey: item.imageKey,
          servingNote: item.servingNote,
          isAvailable: item.isAvailable,
          isSample: item.isSample,
        };
        if (item.isTopSelling !== undefined) cleanItem.isTopSelling = item.isTopSelling;
        if (item.allergens) cleanItem.allergens = item.allergens;
        batch.set(doc(db, 'menuItems', item.id), cleanItem);
      }
    }

    if (!existingConfig.exists()) {
      batch.set(doc(db, 'settings', 'cafe'), INITIAL_CONFIG);
    }

    await batch.commit();
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'menuItems');
  }
}

export async function saveAdminCafeConfig(config: CafeConfig): Promise<void> {
  const payload: CafeConfig = {
    cafeName: sanitizeText(config.cafeName, 60) || 'TRISHUL CAFE',
    taxRatePercent: Math.max(0, Math.min(28, Math.round((Number(config.taxRatePercent) || 0) * 100) / 100)),
    taxLabel: sanitizeText(config.taxLabel, 40) || 'Tax',
    packagingChargeInr: Math.max(0, Math.min(500, Math.round(Number(config.packagingChargeInr) || 0))),
    isDemoMode: Boolean(config.isDemoMode),
    currencySymbol: '₹',
  };
  try {
    await setDoc(doc(db, 'settings', 'cafe'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/cafe');
  }
}

export async function updateAdminMenuItem(
  item: MenuItem,
  updates: { priceInr?: number; isAvailable?: boolean },
): Promise<void> {
  const ref = doc(db, 'menuItems', item.id);
  const priceInr =
    typeof updates.priceInr === 'number' && Number.isFinite(updates.priceInr)
      ? Math.max(10, Math.min(10000, Math.round(updates.priceInr)))
      : item.priceInr;
  const isAvailable =
    typeof updates.isAvailable === 'boolean' ? updates.isAvailable : item.isAvailable;

  const fullDoc: Record<string, unknown> = {
    id: item.id,
    name: item.name,
    category: item.category,
    shortDescription: item.shortDescription,
    fullDescription: item.fullDescription,
    priceInr,
    isVeg: item.isVeg,
    isPopular: item.isPopular,
    prepMinutes: item.prepMinutes,
    imageKey: item.imageKey,
    servingNote: item.servingNote,
    isAvailable,
    isSample: item.isSample,
  };
  if (item.isTopSelling !== undefined) fullDoc.isTopSelling = item.isTopSelling;
  if (item.allergens) fullDoc.allergens = item.allergens;

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, { priceInr, isAvailable });
    } else {
      await setDoc(ref, fullDoc);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `menuItems/${item.id}`);
  }
}
