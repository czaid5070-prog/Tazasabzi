# Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Order Creation Integrity**: Anyone (unauthenticated customer) can create an order only with an unguessable `orderId` (>= 20 chars), `status == 'new'`, `paymentStatus == 'pending'`, empty `riderId`/`riderName`, positive `subtotal`/`total`, non-empty bounded `items` array (1..50), and server-enforced `createdAt == request.time` and `updatedAt == request.time`.
2. **Public Order Isolation**: Public users cannot `list` orders. A customer can `get` a single order only if they possess its unguessable 20+ character `orderId`.
3. **Rider Isolation & Least Privilege**: Riders can `get` and `list` only orders where `riderId == request.auth.uid`, and can `update` only `['status', 'updatedAt']` on non-delivered orders assigned to them, transitioning strictly to `'delivered'`. Riders can never read `dailySummaries`, `suppliers`, `purchases`, `supplierPayments`, `expenses`, `customerCredit`, or `customers`.
4. **Admin Exclusive Privileges**: Only verified admin (`request.auth.token.email == 'zaidtabassum03@gmail.com' && request.auth.token.email_verified == true` or `/admins/{uid}`) can write `products`, `colonies`, `settings`, `riders`, and read/write all accounting, customer, and summary collections.
5. **Public Catalog & Settings**: `products`, `colonies`, and `settings/business` are publicly readable so customers can browse and send WhatsApp orders without logging in.

## 2. The "Dirty Dozen" Attack Payloads (Must Return PERMISSION_DENIED)
1. **Unverified Admin Email Spoof**: User with `email: 'zaidtabassum03@gmail.com'` and `email_verified: false` tries to write `/products/tomato`.
2. **Order Status Bypass on Create**: Customer creates an order with `status: 'delivered'` or `paymentStatus: 'paid'`.
3. **Rider Self-Assignment on Create**: Customer creates an order with `riderId: 'attacker_uid'`.
4. **Shadow Field Injection**: Customer creates an order with an extra ghost field `{ isVerified: true }`.
5. **Client Timestamp Forgery**: Customer creates an order with backdated `createdAt`.
6. **Public Order Scraping**: Unauthenticated user calls `list` on `/orders`.
7. **Short/Guessable Order Enumeration**: Public user tries `get /orders/order1` (< 20 chars).
8. **Rider Cross-Order Access**: Rider A tries to `get` or `update` an order assigned to Rider B.
9. **Rider Price/Customer Tampering**: Rider tries to update `total` or `customerPhone` on an assigned order.
10. **Rider Financial Snooping**: Rider tries to `read` `/dailySummaries/2026-12-04` or `/purchases` or `/expenses`.
11. **Rider Self-Promotion**: Rider tries to write `/admins/{uid}` or `/riders/{uid}` to elevate privileges.
12. **Resource Poisoning (1MB ID / Unbounded Array)**: Attacker creates an order with a 500-char `colonyId` or 100 items in `items`.
