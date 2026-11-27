/**
 * Phase 0 Payload-First Security Test Specification for Trishul Cafe Firestore Rules.
 * Verifies payload shape constraints synchronously without external emulator dependencies.
 */

export interface SecurityTestCase {
  id: string;
  description: string;
  expected: 'ALLOW' | 'PERMISSION_DENIED';
  check: () => boolean;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

function isValidOrderPayload(payload: Record<string, unknown>, docId: string): boolean {
  if (!VALID_ID_REGEX.test(docId)) return false;
  if (payload.orderNumber !== docId) return false;
  const required = [
    'orderNumber',
    'trackingToken',
    'accessCode',
    'createdAt',
    'updatedAt',
    'orderType',
    'items',
    'subtotalInr',
    'taxRatePercent',
    'taxLabel',
    'taxAmountInr',
    'additionalChargeInr',
    'discountInr',
    'totalInr',
    'paymentMethod',
    'paymentStatus',
    'status',
  ];
  const allowed = new Set([
    ...required,
    'tableNumber',
    'customerName',
    'contactNumber',
    'specialInstructions',
    'statusNote',
  ]);
  for (const key of required) {
    if (!(key in payload)) return false;
  }
  for (const key of Object.keys(payload)) {
    if (!allowed.has(key)) return false;
  }
  if (payload.status !== 'placed') return false;
  if (payload.paymentStatus !== 'pending') return false;
  if (payload.discountInr !== 0) return false;
  if (typeof payload.subtotalInr !== 'number' || payload.subtotalInr <= 0) return false;
  if (typeof payload.totalInr !== 'number' || payload.totalInr < payload.subtotalInr) return false;
  if (!Array.isArray(payload.items) || payload.items.length < 1 || payload.items.length > 50) {
    return false;
  }
  return true;
}

const BASE_VALID_ORDER: Record<string, unknown> = {
  orderNumber: 'TC-1001AB',
  trackingToken: 'token123456',
  accessCode: '9A2B3C',
  createdAt: 'SERVER_TIME',
  updatedAt: 'SERVER_TIME',
  orderType: 'dine_in',
  tableNumber: '4',
  items: [
    {
      itemId: 'tc-tea-buransh',
      name: 'Buransh Squash',
      isVeg: true,
      unitPriceInr: 90,
      quantity: 1,
      lineTotalInr: 90,
    },
  ],
  subtotalInr: 90,
  taxRatePercent: 0,
  taxLabel: 'Tax',
  taxAmountInr: 0,
  additionalChargeInr: 0,
  discountInr: 0,
  totalInr: 90,
  paymentMethod: 'pay_on_table',
  paymentStatus: 'pending',
  status: 'placed',
};

export const DIRTY_DOZEN_SECURITY_TESTS: SecurityTestCase[] = [
  {
    id: 'DD-01',
    description: 'Valid guest dine-in order payload is accepted',
    expected: 'ALLOW',
    check: () => isValidOrderPayload(BASE_VALID_ORDER, 'TC-1001AB') === true,
  },
  {
    id: 'DD-02',
    description: 'Rejects ghost/shadow field injection on order creation',
    expected: 'PERMISSION_DENIED',
    check: () =>
      isValidOrderPayload({ ...BASE_VALID_ORDER, isAdminOverride: true }, 'TC-1001AB') === false,
  },
  {
    id: 'DD-03',
    description: 'Rejects spoofed paid status on creation',
    expected: 'PERMISSION_DENIED',
    check: () =>
      isValidOrderPayload({ ...BASE_VALID_ORDER, paymentStatus: 'paid' }, 'TC-1001AB') === false,
  },
  {
    id: 'DD-04',
    description: 'Rejects status shortcutting to completed on creation',
    expected: 'PERMISSION_DENIED',
    check: () =>
      isValidOrderPayload({ ...BASE_VALID_ORDER, status: 'completed' }, 'TC-1001AB') === false,
  },
  {
    id: 'DD-05',
    description: 'Rejects negative subtotal poisoning',
    expected: 'PERMISSION_DENIED',
    check: () =>
      isValidOrderPayload({ ...BASE_VALID_ORDER, subtotalInr: -100, totalInr: -100 }, 'TC-1001AB') ===
      false,
  },
  {
    id: 'DD-06',
    description: 'Rejects unbounded line items (>50)',
    expected: 'PERMISSION_DENIED',
    check: () =>
      isValidOrderPayload(
        { ...BASE_VALID_ORDER, items: Array.from({ length: 51 }, () => BASE_VALID_ORDER.items) },
        'TC-1001AB',
      ) === false,
  },
  {
    id: 'DD-07',
    description: 'Rejects invalid document ID poisoning',
    expected: 'PERMISSION_DENIED',
    check: () => isValidOrderPayload(BASE_VALID_ORDER, 'invalid id/with spaces') === false,
  },
];
