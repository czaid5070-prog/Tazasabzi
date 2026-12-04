import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Clock, Globe, KeyRound, ShoppingBasket, Sprout } from 'lucide-react';
import { AdminPanel } from './components/AdminPanel';
import { CheckoutModal } from './components/CheckoutModal';
import { CustomerStorefront } from './components/CustomerStorefront';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginPage } from './components/LoginPage';
import { OrderConfirmationView } from './components/OrderConfirmationView';
import { OrderHistoryPage } from './components/OrderHistoryPage';
import { OrderStatusPage } from './components/OrderStatusPage';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallBanner';
import { RiderPanel } from './components/RiderPanel';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { CartProvider, useCart } from './contexts/CartContext';
import { LanguageProvider, useLanguage } from './contexts/LanguageContext';
import { DEFAULT_SETTINGS, SAMPLE_COLONIES, SAMPLE_PRODUCTS } from './data/seedData';
import { fetchBusinessSettings, fetchColonies, fetchProducts } from './lib/firestoreService';
import type { BusinessSettings, Colony, LocalOrderRecord, Product } from './types';
import { calculateCartTotals, formatRs } from './utils/calculations';

type RouteView =
  | { name: 'shop'; colonySlug?: string }
  | { name: 'history' }
  | { name: 'order_status'; orderId: string }
  | { name: 'confirmation'; order: LocalOrderRecord }
  | { name: 'login' }
  | { name: 'admin' }
  | { name: 'rider' };

function parseLocationRoute(): RouteView {
  const path = window.location.pathname;
  if (path.startsWith('/c/')) {
    const slug = decodeURIComponent(path.slice(3).split('/')[0] || '');
    return { name: 'shop', colonySlug: slug || undefined };
  }
  if (path.startsWith('/order/')) {
    const orderId = decodeURIComponent(path.slice(7).split('/')[0] || '');
    if (orderId) return { name: 'order_status', orderId };
  }
  if (path === '/history') return { name: 'history' };
  if (path === '/login') return { name: 'login' };
  if (path === '/admin') return { name: 'admin' };
  if (path === '/rider') return { name: 'rider' };
  return { name: 'shop' };
}

function AppContent() {
  const { lang, toggleLang, t } = useLanguage();
  const { role, loading: authLoading } = useAuth();
  const { items } = useCart();

  const [route, setRoute] = useState<RouteView>(() => parseLocationRoute());
  const [products, setProducts] = useState<Product[]>(SAMPLE_PRODUCTS);
  const [colonies, setColonies] = useState<Colony[]>(SAMPLE_COLONIES);
  const [settings, setSettings] = useState<BusinessSettings>(DEFAULT_SETTINGS);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [cartOpen, setCartOpen] = useState(false);

  const navigateTo = useCallback((nextPath: string, nextRoute: RouteView) => {
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => setRoute(parseLocationRoute());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const loadPublicCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    try {
      const [prodRes, colRes, setRes] = await Promise.all([
        fetchProducts(),
        fetchColonies(),
        fetchBusinessSettings(),
      ]);
      setProducts(prodRes.products);
      setColonies(colRes.colonies);
      setSettings(setRes);
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  useEffect(() => {
    void loadPublicCatalog();
  }, [loadPublicCatalog]);

  // Automatic role-based redirect when logging in or visiting /admin or /rider
  useEffect(() => {
    if (authLoading) return;
    if (route.name === 'login') {
      if (role === 'admin') navigateTo('/admin', { name: 'admin' });
      else if (role === 'rider') navigateTo('/rider', { name: 'rider' });
    } else if (route.name === 'admin' && role !== 'admin') {
      if (role === 'rider') navigateTo('/rider', { name: 'rider' });
    } else if (route.name === 'rider' && role !== 'rider') {
      if (role === 'admin') navigateTo('/admin', { name: 'admin' });
    }
  }, [authLoading, role, route.name, navigateTo]);

  const selectedColony = useMemo(() => {
    if (route.name === 'shop' && route.colonySlug) {
      const matched = colonies.find((c) => c.slug === route.colonySlug);
      if (matched) return matched;
    }
    return colonies[0] ?? SAMPLE_COLONIES[0];
  }, [route, colonies]);

  const cartTotals = useMemo(
    () => calculateCartTotals(items, settings.deliveryFee, settings.freeDeliveryAbove),
    [items, settings.deliveryFee, settings.freeDeliveryAbove]
  );

  const brandName = lang === 'ur' ? settings.businessNameUr : settings.businessNameEn;
  const isStaffView = route.name === 'admin' || route.name === 'rider' || route.name === 'login';

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#1A201C]">
      <OfflineIndicator />

      {/* 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-stone-200/80 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigateTo('/', { name: 'shop' });
            }}
            className="text-lg sm:text-xl font-extrabold tracking-tight text-[#15803d] whitespace-nowrap shrink-0"
          >
            {brandName}
          </a>

          {/* Zone 2: Concise single-line navigation links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-[#5C665F]">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigateTo('/', { name: 'shop' });
              }}
              className={`hover:text-[#1A201C] transition whitespace-nowrap shrink-0 ${
                route.name === 'shop' ? 'text-[#15803d]' : ''
              }`}
            >
              {t.shop}
            </a>
            <a
              href="/history"
              onClick={(e) => {
                e.preventDefault();
                navigateTo('/history', { name: 'history' });
              }}
              className={`hover:text-[#1A201C] transition whitespace-nowrap shrink-0 ${
                route.name === 'history' ? 'text-[#15803d]' : ''
              }`}
            >
              {t.orderHistory}
            </a>
            <a
              href={role === 'admin' ? '/admin' : role === 'rider' ? '/rider' : '/login'}
              onClick={(e) => {
                e.preventDefault();
                if (role === 'admin') navigateTo('/admin', { name: 'admin' });
                else if (role === 'rider') navigateTo('/rider', { name: 'rider' });
                else navigateTo('/login', { name: 'login' });
              }}
              className={`hover:text-[#1A201C] transition whitespace-nowrap shrink-0 ${
                isStaffView ? 'text-[#15803d]' : ''
              }`}
            >
              {role === 'admin' ? t.adminPanel : role === 'rider' ? t.riderPanel : t.staffLogin}
            </a>
          </nav>

          {/* Zone 3: Language Toggle & Optional PWA Install */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={toggleLang}
              aria-label="Toggle Urdu or English"
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-stone-300 bg-white text-xs font-bold text-[#1A201C] hover:bg-stone-50 flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Globe className="w-3.5 h-3.5 text-[#15803d]" />
              <span>{lang === 'en' ? 'اردو' : 'English'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-4">
        {route.name === 'shop' && (
          <CustomerStorefront
            products={products}
            colonies={colonies}
            selectedColony={selectedColony}
            onSelectColony={(col) => navigateTo(`/c/${col.slug}`, { name: 'shop', colonySlug: col.slug })}
            settings={settings}
            loading={loadingCatalog}
            onOpenCart={() => setCartOpen(true)}
          />
        )}

        {route.name === 'confirmation' && (
          <OrderConfirmationView
            order={route.order}
            settings={settings}
            onTrackOrder={(oid) => navigateTo(`/order/${oid}`, { name: 'order_status', orderId: oid })}
            onBackToShop={() => navigateTo('/', { name: 'shop' })}
          />
        )}

        {route.name === 'order_status' && (
          <OrderStatusPage
            orderId={route.orderId}
            onBack={() => navigateTo('/', { name: 'shop' })}
          />
        )}

        {route.name === 'history' && (
          <OrderHistoryPage
            products={products}
            onRepeatToCart={() => {
              navigateTo('/', { name: 'shop' });
              setCartOpen(true);
            }}
            onTrackOrder={(oid) => navigateTo(`/order/${oid}`, { name: 'order_status', orderId: oid })}
          />
        )}

        {route.name === 'login' && (
          <LoginPage onBackToShop={() => navigateTo('/', { name: 'shop' })} />
        )}

        {route.name === 'admin' && (
          authLoading ? (
            <div className="p-12 text-center text-sm text-[#5C665F]">Checking admin session...</div>
          ) : role === 'admin' ? (
            <AdminPanel
              products={products}
              colonies={colonies}
              settings={settings}
              onRefreshPublic={loadPublicCatalog}
              onSettingsUpdated={setSettings}
            />
          ) : (
            <LoginPage onBackToShop={() => navigateTo('/', { name: 'shop' })} />
          )
        )}

        {route.name === 'rider' && (
          authLoading ? (
            <div className="p-12 text-center text-sm text-[#5C665F]">Checking rider session...</div>
          ) : role === 'rider' ? (
            <RiderPanel />
          ) : (
            <LoginPage onBackToShop={() => navigateTo('/', { name: 'shop' })} />
          )
        )}
      </main>

      {/* Mobile Customer Bottom Navigation Bar (<= 64px so header + bottom nav <= 15% of viewport) */}
      {!isStaffView && (
        <nav
          aria-label="Mobile Navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 backdrop-blur-md border-t border-stone-200 grid grid-cols-4 items-center no-print"
        >
          <button
            type="button"
            onClick={() => navigateTo('/', { name: 'shop' })}
            className={`flex flex-col items-center justify-center h-full gap-0.5 ${
              route.name === 'shop' ? 'text-[#15803d]' : 'text-[#5C665F]'
            }`}
          >
            <Sprout className="w-5 h-5" />
            <span className="text-[11px] font-semibold">{t.shop}</span>
          </button>

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className={`flex flex-col items-center justify-center h-full gap-0.5 ${
              items.length > 0 ? 'text-[#15803d]' : 'text-[#5C665F]'
            }`}
          >
            <ShoppingBasket className="w-5 h-5" />
            <span className="text-[11px] font-semibold tabular-nums">
              {items.length > 0 ? `${items.length} · ${formatRs(cartTotals.total)}` : t.checkout}
            </span>
          </button>

          <button
            type="button"
            onClick={() => navigateTo('/history', { name: 'history' })}
            className={`flex flex-col items-center justify-center h-full gap-0.5 ${
              route.name === 'history' ? 'text-[#15803d]' : 'text-[#5C665F]'
            }`}
          >
            <Clock className="w-5 h-5" />
            <span className="text-[11px] font-semibold">{t.orderHistory}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (role === 'admin') navigateTo('/admin', { name: 'admin' });
              else if (role === 'rider') navigateTo('/rider', { name: 'rider' });
              else navigateTo('/login', { name: 'login' });
            }}
            className="flex flex-col items-center justify-center h-full gap-0.5 text-[#5C665F]"
          >
            <KeyRound className="w-5 h-5" />
            <span className="text-[11px] font-semibold">{t.staffLogin}</span>
          </button>
        </nav>
      )}

      {/* Checkout Drawer/Modal */}
      <CheckoutModal
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        selectedColony={selectedColony}
        settings={settings}
        onOrderSuccess={(ord) => {
          setCartOpen(false);
          setRoute({ name: 'confirmation', order: ord });
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <AuthProvider>
          <CartProvider>
            <AppContent />
          </CartProvider>
        </AuthProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
}
