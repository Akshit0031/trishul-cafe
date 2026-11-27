# Trishul Cafe Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Guest Order Integrity**: Unauthenticated guests can place new orders (`create` only), but every new order MUST start with `status == 'placed'`, `paymentStatus == 'pending'`, `discountInr == 0`, server timestamps (`createdAt == request.time`, `updatedAt == request.time`), positive bounded totals, and at most 50 line items.
2. **Atomic Mirror Creation**: Every `/orders/{orderId}` creation MUST atomically create `/orderStatus/{orderId}_{accessCode}` in the same Firestore batch (`existsAfter`).
3. **PII Isolation**: Customer phone numbers (`contactNumber`) are stored only in `/orders/{orderId}` (admin-only read) and are strictly omitted from `/orderStatus/{trackingId}`.
4. **No Order Scraping**: `allow list` on `/orders` is strictly restricted to verified admins (`isAdmin()`). `allow list` on `/orderStatus` is unconditionally `false`.
5. **Verified Admin Control**: Only verified Google Sign-In admins (`email_verified == true` matching the bootstrapped primary admin or an existing `/admins/{uid}` record) can list orders, update status/payment, or edit menu prices/settings.

## 2. Dirty Dozen Penetration Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Order Listing**: `getDocs(collection(db, 'orders'))` without admin auth -> `PERMISSION_DENIED`.
2. **Unauthenticated Status Listing**: `getDocs(collection(db, 'orderStatus'))` -> `PERMISSION_DENIED`.
3. **Shadow/Ghost Field on Order Create**: `{ ..., isVerified: true }` -> rejected by `hasOnly(...)`.
4. **Pre-Paid Spoof on Order Create**: `{ ..., paymentStatus: 'paid' }` -> rejected by `paymentStatus == 'pending'`.
5. **Status Shortcut on Order Create**: `{ ..., status: 'completed' }` -> rejected by `status == 'placed'`.
6. **Client Timestamp Spoofing**: `{ ..., createdAt: Timestamp.fromDate(new Date(0)) }` -> rejected by `createdAt == request.time`.
7. **Orphan Order Without Mirror**: Writing `/orders/TC-123` without batched `/orderStatus/TC-123_ABCDEF` -> rejected by `existsAfter(...)`.
8. **Negative Total / Price Poisoning**: `{ ..., subtotalInr: -50, totalInr: -50 }` -> rejected by `subtotalInr > 0 && totalInr >= subtotalInr`.
9. **Unbounded Array / Item Overflow**: `items` array with 51+ elements -> rejected by `items.size() <= 50`.
10. **ID Poisoning**: Document ID > 128 chars or containing spaces/slashes -> rejected by `isValidId(...)`.
11. **Unverified Admin Email Spoof**: Signed-in user with `email_verified: false` -> rejected by `isAdmin()`.
12. **Customer Attempting Status Update**: Unauthenticated user updating `/orderStatus/...` to `'ready'` -> rejected by `isAdmin()`.
