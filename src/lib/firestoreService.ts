import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  type QueryConstraint,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { DEFAULT_SETTINGS, SAMPLE_COLONIES, SAMPLE_PRODUCTS } from '../data/seedData';
import type {
  BusinessSettings,
  Colony,
  Customer,
  CustomerCredit,
  DailySummary,
  Expense,
  Order,
  OrderStatus,
  Product,
  Purchase,
  Rider,
  Supplier,
  SupplierPayment,
} from '../types';
import { buildDailySummaryPayload, sanitizePhone } from '../utils/calculations';
import { auth, db, handleFirestoreError, OperationType } from './firebase';

const CACHE_KEYS = {
  PRODUCTS: 'tazasabzi_products_cache_v1',
  COLONIES: 'tazasabzi_colonies_cache_v1',
  SETTINGS: 'tazasabzi_settings_cache_v1',
};

function readCache<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeCache<T>(key: string, val: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // ignore storage quota errors
  }
}

async function ensureFreshTokenForAdmin(): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  if (!user.emailVerified) {
    try {
      await user.reload();
    } catch {
      // ignore
    }
  }
  if (user.emailVerified) {
    try {
      const tokenResult = await user.getIdTokenResult();
      if (!tokenResult.claims.email_verified) {
        await user.getIdToken(true);
      }
    } catch {
      // ignore
    }
  }
}

export function getCachedProducts(): Product[] {
  return readCache<Product[]>(CACHE_KEYS.PRODUCTS) ?? SAMPLE_PRODUCTS;
}

export function getCachedColonies(): Colony[] {
  return readCache<Colony[]>(CACHE_KEYS.COLONIES) ?? SAMPLE_COLONIES;
}

export function getCachedSettings(): BusinessSettings {
  return readCache<BusinessSettings>(CACHE_KEYS.SETTINGS) ?? DEFAULT_SETTINGS;
}

// ---------- PUBLIC CATALOG & SETTINGS ----------

export async function fetchProducts(): Promise<{ products: Product[]; fromFirestore: boolean }> {
  try {
    const q = query(collection(db, 'products'), orderBy('sortOrder', 'asc'), limit(100));
    const snap = await getDocs(q);
    if (snap.empty) {
      return { products: getCachedProducts(), fromFirestore: false };
    }
    const products = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }));
    writeCache(CACHE_KEYS.PRODUCTS, products);
    return { products, fromFirestore: true };
  } catch (err) {
    console.warn('Using cached products:', err);
    return { products: getCachedProducts(), fromFirestore: false };
  }
}

export async function fetchColonies(): Promise<{ colonies: Colony[]; fromFirestore: boolean }> {
  try {
    const q = query(collection(db, 'colonies'), limit(100));
    const snap = await getDocs(q);
    if (snap.empty) {
      return { colonies: getCachedColonies(), fromFirestore: false };
    }
    const colonies = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Colony, 'id'>) }));
    writeCache(CACHE_KEYS.COLONIES, colonies);
    return { colonies, fromFirestore: true };
  } catch (err) {
    console.warn('Using cached colonies:', err);
    return { colonies: getCachedColonies(), fromFirestore: false };
  }
}

export async function fetchBusinessSettings(): Promise<BusinessSettings> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'business'));
    if (!snap.exists()) {
      return getCachedSettings();
    }
    const settings = snap.data() as BusinessSettings;
    writeCache(CACHE_KEYS.SETTINGS, settings);
    return settings;
  } catch {
    return getCachedSettings();
  }
}

// ---------- CUSTOMER ORDERING & TRACKING ----------

export async function createOrder(
  orderId: string,
  payload: Omit<Order, 'id' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await setDoc(doc(db, 'orders', orderId), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchOrderById(orderId: string): Promise<Order | null> {
  const path = `orders/${orderId}`;
  try {
    const snap = await getDoc(doc(db, 'orders', orderId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<Order, 'id'>) };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

// ---------- ADMIN SEEDING ----------

export async function seedSampleDataIfEmpty(): Promise<boolean> {
  let seeded = false;
  await ensureFreshTokenForAdmin();
  try {
    const colSnap = await getDocs(query(collection(db, 'colonies'), limit(1)));
    if (colSnap.empty && readCache<Colony[]>(CACHE_KEYS.COLONIES) === null) {
      for (const c of SAMPLE_COLONIES) {
        await setDoc(doc(db, 'colonies', c.id), {
          nameEn: c.nameEn,
          nameUr: c.nameUr,
          slug: c.slug,
          city: c.city,
          defaultLat: c.defaultLat,
          defaultLng: c.defaultLng,
          active: c.active,
          createdAt: serverTimestamp(),
        });
      }
      writeCache(CACHE_KEYS.COLONIES, SAMPLE_COLONIES);
      seeded = true;
    }

    const prodSnap = await getDocs(query(collection(db, 'products'), limit(1)));
    if (prodSnap.empty && readCache<Product[]>(CACHE_KEYS.PRODUCTS) === null) {
      for (const p of SAMPLE_PRODUCTS) {
        await setDoc(doc(db, 'products', p.id), {
          nameEn: p.nameEn,
          nameUr: p.nameUr,
          category: p.category,
          pricePerUnit: p.pricePerUnit,
          unit: p.unit,
          inStock: p.inStock,
          imageUrl: p.imageUrl,
          sortOrder: p.sortOrder,
          updatedAt: serverTimestamp(),
        });
      }
      writeCache(CACHE_KEYS.PRODUCTS, SAMPLE_PRODUCTS);
      seeded = true;
    }

    const setSnap = await getDoc(doc(db, 'settings', 'business'));
    if (!setSnap.exists()) {
      await setDoc(doc(db, 'settings', 'business'), {
        ...DEFAULT_SETTINGS,
        updatedAt: serverTimestamp(),
      });
      writeCache(CACHE_KEYS.SETTINGS, DEFAULT_SETTINGS);
      seeded = true;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'seedInitialData');
  }
  return seeded;
}

// ---------- ADMIN PRODUCTS & COLONIES ----------

export async function saveProduct(id: string, data: Omit<Product, 'id' | 'updatedAt'>): Promise<void> {
  const path = `products/${id}`;
  await ensureFreshTokenForAdmin();
  try {
    await setDoc(doc(db, 'products', id), {
      ...data,
      updatedAt: serverTimestamp(),
    });
    const cached = getCachedProducts();
    const idx = cached.findIndex((p) => p.id === id);
    const nextItem: Product = { id, ...data };
    const nextList = idx >= 0 ? cached.map((p) => (p.id === id ? nextItem : p)) : [...cached, nextItem];
    writeCache(CACHE_KEYS.PRODUCTS, nextList);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteProduct(id: string): Promise<void> {
  const path = `products/${id}`;
  await ensureFreshTokenForAdmin();
  try {
    await deleteDoc(doc(db, 'products', id));
    const cached = getCachedProducts().filter((p) => p.id !== id);
    writeCache(CACHE_KEYS.PRODUCTS, cached);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveColony(id: string, data: Omit<Colony, 'id' | 'createdAt'>, isNew: boolean): Promise<void> {
  const path = `colonies/${id}`;
  await ensureFreshTokenForAdmin();
  try {
    let shouldCreate = isNew;
    if (shouldCreate) {
      const existingSnap = await getDoc(doc(db, 'colonies', id));
      if (existingSnap.exists()) {
        shouldCreate = false;
      }
    }
    if (shouldCreate) {
      await setDoc(doc(db, 'colonies', id), {
        ...data,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'colonies', id), {
        nameEn: data.nameEn,
        nameUr: data.nameUr,
        slug: data.slug,
        city: data.city,
        defaultLat: data.defaultLat,
        defaultLng: data.defaultLng,
        active: data.active,
      });
    }
    const cached = getCachedColonies();
    const idx = cached.findIndex((c) => c.id === id);
    const nextItem: Colony = { id, ...data };
    const nextList = idx >= 0 ? cached.map((c) => (c.id === id ? nextItem : c)) : [...cached, nextItem];
    writeCache(CACHE_KEYS.COLONIES, nextList);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteColony(id: string): Promise<void> {
  const path = `colonies/${id}`;
  await ensureFreshTokenForAdmin();
  try {
    await deleteDoc(doc(db, 'colonies', id));
    const cached = getCachedColonies().filter((c) => c.id !== id);
    writeCache(CACHE_KEYS.COLONIES, cached);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveBusinessSettings(settings: Omit<BusinessSettings, 'updatedAt'>): Promise<void> {
  const path = 'settings/business';
  try {
    await setDoc(doc(db, 'settings', 'business'), {
      ...settings,
      updatedAt: serverTimestamp(),
    });
    writeCache(CACHE_KEYS.SETTINGS, settings);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// ---------- ADMIN & RIDER ORDERS ----------

export async function fetchOrdersPage(options: {
  dateKey?: string;
  colonySlug?: string;
  status?: OrderStatus | 'all';
  pageSize?: number;
  cursor?: QueryDocumentSnapshot | null;
}): Promise<{ orders: Order[]; lastDoc: QueryDocumentSnapshot | null; hasMore: boolean }> {
  const path = 'orders';
  try {
    const size = options.pageSize ?? 25;
    const constraints: QueryConstraint[] = [];
    if (options.dateKey) {
      constraints.push(where('dateKey', '==', options.dateKey));
    } else {
      constraints.push(orderBy('createdAt', 'desc'));
    }
    if (options.cursor) {
      constraints.push(startAfter(options.cursor));
    }
    constraints.push(limit(size + 1));

    const snap = await getDocs(query(collection(db, 'orders'), ...constraints));
    const hasMore = snap.docs.length > size;
    const docs = hasMore ? snap.docs.slice(0, size) : snap.docs;
    let orders = docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }));

    if (options.colonySlug && options.colonySlug !== 'all') {
      orders = orders.filter((o) => o.colonySlug === options.colonySlug);
    }
    if (options.status && options.status !== 'all') {
      orders = orders.filter((o) => o.status === options.status);
    }

    orders.sort((a, b) => {
      const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
      const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
      return tb - ta;
    });

    return {
      orders,
      lastDoc: docs.length > 0 ? docs[docs.length - 1] : null,
      hasMore,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchOrdersByDate(dateKey: string): Promise<Order[]> {
  const path = 'orders';
  try {
    const snap = await getDocs(
      query(collection(db, 'orders'), where('dateKey', '==', dateKey), limit(200))
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function adminUpdateOrder(
  orderId: string,
  updates: Partial<Pick<Order, 'status' | 'riderId' | 'riderName' | 'paymentStatus'>>
): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function fetchRiderAssignedOrders(riderUid: string): Promise<Order[]> {
  const path = 'orders';
  try {
    const snap = await getDocs(
      query(collection(db, 'orders'), where('riderId', '==', riderUid), limit(60))
    );
    const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }));
    return list.sort((a, b) => (a.status === 'delivered' ? 1 : 0) - (b.status === 'delivered' ? 1 : 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function riderMarkDelivered(orderId: string): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status: 'delivered',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// ---------- ADMIN RIDERS ----------

export async function fetchRiders(): Promise<Rider[]> {
  try {
    const snap = await getDocs(query(collection(db, 'riders'), limit(50)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Rider, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'riders');
  }
}

export async function createRiderProfile(uid: string, data: Omit<Rider, 'id' | 'createdAt'>): Promise<void> {
  const path = `riders/${uid}`;
  try {
    await setDoc(doc(db, 'riders', uid), {
      ...data,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function toggleRiderActive(uid: string, active: boolean): Promise<void> {
  const path = `riders/${uid}`;
  try {
    await updateDoc(doc(db, 'riders', uid), { active });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteRiderProfile(uid: string): Promise<void> {
  const path = `riders/${uid}`;
  try {
    await deleteDoc(doc(db, 'riders', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------- CUSTOMERS & SUMMARIES (ADMIN ONLY) ----------

export async function fetchCustomers(maxCount = 50): Promise<Customer[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'customers'), orderBy('updatedAt', 'desc'), limit(maxCount))
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Customer, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'customers');
  }
}

export async function syncCustomersFromOrders(orders: Order[]): Promise<void> {
  const byPhone = new Map<string, { name: string; phone: string; houseNo: string; slug: string; lat: number; lng: number; count: number; spent: number }>();
  for (const o of orders) {
    const cleanPhone = sanitizePhone(o.customerPhone) || o.customerPhone.replace(/\W/g, '');
    if (cleanPhone.length < 7) continue;
    const prev = byPhone.get(cleanPhone);
    if (prev) {
      prev.count += 1;
      prev.spent += o.total;
      prev.name = o.customerName;
      prev.houseNo = o.houseNo;
      prev.slug = o.colonySlug;
      prev.lat = o.lat;
      prev.lng = o.lng;
    } else {
      byPhone.set(cleanPhone, {
        name: o.customerName,
        phone: o.customerPhone,
        houseNo: o.houseNo,
        slug: o.colonySlug,
        lat: o.lat,
        lng: o.lng,
        count: 1,
        spent: o.total,
      });
    }
  }
  for (const [phoneId, c] of byPhone.entries()) {
    try {
      await setDoc(doc(db, 'customers', phoneId), {
        name: c.name,
        phone: c.phone,
        lastHouseNo: c.houseNo,
        lastColonySlug: c.slug,
        lastLat: c.lat,
        lastLng: c.lng,
        totalOrders: c.count,
        totalSpent: c.spent,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `customers/${phoneId}`);
    }
  }
}

// ---------- CATEGORY 1: MANDI ACCOUNTS ----------

export async function fetchSuppliers(): Promise<Supplier[]> {
  try {
    const snap = await getDocs(query(collection(db, 'suppliers'), limit(50)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Supplier, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'suppliers');
  }
}

export async function saveSupplier(id: string, data: Omit<Supplier, 'id' | 'updatedAt'>): Promise<void> {
  const path = `suppliers/${id}`;
  try {
    await setDoc(doc(db, 'suppliers', id), {
      ...data,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchPurchasesByDate(dateKey: string): Promise<Purchase[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'purchases'), where('dateKey', '==', dateKey), limit(100))
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Purchase, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'purchases');
  }
}

export async function addPurchaseAndUpdateSupplier(
  purchaseId: string,
  purchase: Omit<Purchase, 'id' | 'createdAt'>,
  supplier: Supplier
): Promise<void> {
  try {
    await setDoc(doc(db, 'purchases', purchaseId), {
      ...purchase,
      createdAt: serverTimestamp(),
    });
    const newBought = supplier.totalBought + purchase.totalAmount;
    const newPaid = supplier.totalPaid + purchase.amountPaidNow;
    await setDoc(doc(db, 'suppliers', supplier.id), {
      name: supplier.name,
      phone: supplier.phone,
      mandiLocation: supplier.mandiLocation,
      totalBought: newBought,
      totalPaid: newPaid,
      balance: newBought - newPaid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `purchases/${purchaseId}`);
  }
}

export async function fetchSupplierPayments(dateKey?: string): Promise<SupplierPayment[]> {
  try {
    const constraints: QueryConstraint[] = dateKey
      ? [where('dateKey', '==', dateKey), limit(100)]
      : [orderBy('createdAt', 'desc'), limit(50)];
    const snap = await getDocs(query(collection(db, 'supplierPayments'), ...constraints));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SupplierPayment, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'supplierPayments');
  }
}

export async function recordSupplierPayment(
  paymentId: string,
  payment: Omit<SupplierPayment, 'id' | 'createdAt'>,
  supplier: Supplier
): Promise<void> {
  try {
    await setDoc(doc(db, 'supplierPayments', paymentId), {
      ...payment,
      createdAt: serverTimestamp(),
    });
    const newPaid = supplier.totalPaid + payment.amount;
    await setDoc(doc(db, 'suppliers', supplier.id), {
      name: supplier.name,
      phone: supplier.phone,
      mandiLocation: supplier.mandiLocation,
      totalBought: supplier.totalBought,
      totalPaid: newPaid,
      balance: supplier.totalBought - newPaid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `supplierPayments/${paymentId}`);
  }
}

// ---------- CATEGORY 2: OTHER EXPENSES, UDHAAR & SUMMARIES ----------

export async function fetchExpenses(dateKey?: string): Promise<Expense[]> {
  try {
    const constraints: QueryConstraint[] = dateKey
      ? [where('dateKey', '==', dateKey), limit(100)]
      : [orderBy('createdAt', 'desc'), limit(50)];
    const snap = await getDocs(query(collection(db, 'expenses'), ...constraints));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Expense, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'expenses');
  }
}

export async function addExpense(expenseId: string, expense: Omit<Expense, 'id' | 'createdAt'>): Promise<void> {
  try {
    await setDoc(doc(db, 'expenses', expenseId), {
      ...expense,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `expenses/${expenseId}`);
  }
}

export async function deleteExpense(expenseId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'expenses', expenseId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `expenses/${expenseId}`);
  }
}

export async function fetchCustomerCredits(): Promise<CustomerCredit[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'customerCredit'), orderBy('updatedAt', 'desc'), limit(60))
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CustomerCredit, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'customerCredit');
  }
}

export async function saveCustomerCredit(
  creditId: string,
  data: Omit<CustomerCredit, 'id' | 'updatedAt'>
): Promise<void> {
  try {
    await setDoc(doc(db, 'customerCredit', creditId), {
      ...data,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `customerCredit/${creditId}`);
  }
}

export async function deleteCustomerCredit(creditId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'customerCredit', creditId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `customerCredit/${creditId}`);
  }
}

export async function fetchDailySummaries(maxDays = 31): Promise<DailySummary[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'dailySummaries'), orderBy('dateKey', 'desc'), limit(maxDays))
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DailySummary, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'dailySummaries');
  }
}

export async function recomputeAndSaveDailySummary(dateKey: string): Promise<DailySummary> {
  try {
    const [orders, purchases, expenses, payments] = await Promise.all([
      fetchOrdersByDate(dateKey),
      fetchPurchasesByDate(dateKey),
      fetchExpenses(dateKey),
      fetchSupplierPayments(dateKey),
    ]);
    const payload = buildDailySummaryPayload(dateKey, orders, purchases, expenses, payments);
    await setDoc(doc(db, 'dailySummaries', dateKey), {
      ...payload,
      updatedAt: serverTimestamp(),
    });
    return { id: dateKey, ...payload };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `dailySummaries/${dateKey}`);
  }
}
