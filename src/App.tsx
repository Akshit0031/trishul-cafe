import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check } from 'lucide-react';
import { CATEGORIES, INITIAL_CONFIG, INITIAL_SAMPLE_MENU } from './shared/catalog';
import { subscribeMenuAndConfig } from './services/firestoreCafe';
import type {
  CafeConfig,
  CartEntry,
  CategoryId,
  CustomerOrderReference,
  MenuItem,
  OrderRecord,
} from './shared/types';
import { LoadingScreen } from './components/LoadingScreen';
import { Navbar, type ActivePage } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { FeaturedCategories } from './components/FeaturedCategories';
import { PopularDishes } from './components/PopularDishes';
import { OurStory } from './components/OurStory';
import { MenuExplorer } from './components/MenuExplorer';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CartDrawer, MobileStickyCartBar, type DetailedCartItem } from './components/CartDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { OrderTrackingView } from './components/OrderTrackingView';
import { StaffDashboard } from './components/StaffDashboard';
import { DatabaseGuideModal } from './components/DatabaseGuideModal';
import { QrCodeModal } from './components/QrCodeModal';
import { ChatbotWidget } from './components/ChatbotWidget';
import { Footer } from './components/Footer';

const CART_STORAGE_KEY = 'trishul_cafe_cart_v1';
const NOTES_STORAGE_KEY = 'trishul_cafe_notes_v1';
const ORDERS_STORAGE_KEY = 'trishul_cafe_my_orders_v1';
const PUBLISHED_WEBSITE_URL = 'https://trishul-cafe.netlify.app';

function getInitialRouteState(): { initialPage: ActivePage; initialTable: string } {
  if (typeof window === 'undefined') {
    return { initialPage: 'home', initialTable: '' };
  }
  const params = new URLSearchParams(window.location.search);
  const tableParam = params.get('table')?.trim().slice(0, 12) ?? '';
  const viewParam = params.get('view')?.trim().toLowerCase() ?? '';
  const hash = window.location.hash.toLowerCase();

  if (tableParam || viewParam === 'menu' || hash === '#menu') {
    return { initialPage: 'menu', initialTable: tableParam };
  }
  if (viewParam === 'track' || hash === '#track') {
    return { initialPage: 'track', initialTable: '' };
  }
  if (viewParam === 'admin' || viewParam === 'staff' || hash === '#admin') {
    return { initialPage: 'staff', initialTable: '' };
  }
  return { initialPage: 'home', initialTable: '' };
}

export default function App() {
  const [{ initialPage, initialTable }] = useState(() => getInitialRouteState());
  const [activePage, setActivePage] = useState<ActivePage>(initialPage);
  const [selectedCategory, setSelectedCategory] = useState<CategoryId | 'all'>('all');

  const [categories] = useState(CATEGORIES);
  const [menuItems, setMenuItems] = useState<MenuItem[]>(INITIAL_SAMPLE_MENU);
  const [config, setConfig] = useState<CafeConfig>(INITIAL_CONFIG);

  const [cart, setCart] = useState<CartEntry[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore invalid localStorage payload
    }
    return [];
  });

  const [specialInstructions, setSpecialInstructions] = useState<string>(() => {
    try {
      return localStorage.getItem(NOTES_STORAGE_KEY) ?? '';
    } catch {
      return '';
    }
  });

  const [savedOrders, setSavedOrders] = useState<CustomerOrderReference[]>(() => {
    try {
      const raw = localStorage.getItem(ORDERS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore invalid localStorage payload
    }
    return [];
  });

  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [detailItem, setDetailItem] = useState<MenuItem | null>(null);
  const [trackingInitialOrder, setTrackingInitialOrder] = useState<OrderRecord | null>(null);
  const [dbGuideOpen, setDbGuideOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [publicAppUrl] = useState<string>(PUBLISHED_WEBSITE_URL);
  const [scannedTableNumber, setScannedTableNumber] = useState<string>(initialTable);
  const [toastMessage, setToastMessage] = useState<string | null>(() =>
    initialTable ? `Table ${initialTable} ready for ordering` : null,
  );

  // Subscribe live to Cloud Firestore menu items & tax/charge config
  useEffect(() => {
    const unsubscribe = subscribeMenuAndConfig(
      (liveItems) => setMenuItems(liveItems),
      (liveConfig) => setConfig(liveConfig),
    );
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!initialTable) return;
    const timer = window.setTimeout(() => {
      setToastMessage((prev) =>
        prev === `Table ${initialTable} ready for ordering` ? null : prev,
      );
    }, 3200);
    return () => window.clearTimeout(timer);
  }, [initialTable]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(NOTES_STORAGE_KEY, specialInstructions);
    } catch {
      // Ignore storage quota errors
    }
  }, [specialInstructions]);

  useEffect(() => {
    try {
      localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(savedOrders));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedOrders]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2400);
  }, []);

  const quantitiesMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const entry of cart) {
      map[entry.itemId] = entry.quantity;
    }
    return map;
  }, [cart]);

  const detailedCartItems: DetailedCartItem[] = useMemo(() => {
    const result: DetailedCartItem[] = [];
    for (const entry of cart) {
      const item = menuItems.find((m) => m.id === entry.itemId);
      if (item && entry.quantity > 0) {
        result.push({
          item,
          quantity: entry.quantity,
          lineTotal: item.priceInr * entry.quantity,
        });
      }
    }
    return result;
  }, [cart, menuItems]);

  const totalCartCount = useMemo(
    () => detailedCartItems.reduce((sum, e) => sum + e.quantity, 0),
    [detailedCartItems],
  );

  const cartSubtotalInr = useMemo(
    () => detailedCartItems.reduce((sum, e) => sum + e.lineTotal, 0),
    [detailedCartItems],
  );

  const handleAddQuantity = useCallback(
    (item: MenuItem, qtyToAdd = 1) => {
      if (!item.isAvailable) return;
      setCart((prev) => {
        const existing = prev.find((c) => c.itemId === item.id);
        if (existing) {
          return prev.map((c) =>
            c.itemId === item.id ? { ...c, quantity: Math.min(50, c.quantity + qtyToAdd) } : c,
          );
        }
        return [...prev, { itemId: item.id, quantity: Math.min(50, qtyToAdd) }];
      });
      showToast(`Added ${item.name} to cart`);
    },
    [showToast],
  );

  const handleUpdateQty = useCallback((itemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) =>
          c.itemId === itemId ? { ...c, quantity: Math.min(50, c.quantity + delta) } : c,
        )
        .filter((c) => c.quantity > 0),
    );
  }, []);

  const handleRemoveItem = useCallback((itemId: string) => {
    setCart((prev) => prev.filter((c) => c.itemId !== itemId));
  }, []);

  const handleNavigate = useCallback((page: ActivePage, sectionId?: string) => {
    setActivePage(page);
    if (sectionId) {
      window.setTimeout(() => {
        if (sectionId === 'top') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
        }
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleSelectCategoryFromHome = useCallback(
    (categoryId: CategoryId) => {
      setSelectedCategory(categoryId);
      handleNavigate('menu');
    },
    [handleNavigate],
  );

  const handleOrderConfirmed = useCallback((order: OrderRecord) => {
    setCart([]);
    setSpecialInstructions('');
    setSavedOrders((prev) => [
      {
        orderNumber: order.orderNumber,
        trackingToken: order.trackingToken,
        accessCode: order.accessCode,
        createdAt: order.createdAt,
      },
      ...prev.filter((r) => r.orderNumber !== order.orderNumber),
    ]);
  }, []);

  const handleGoToTracking = useCallback(
    (order: OrderRecord) => {
      setTrackingInitialOrder(order);
      handleNavigate('track');
    },
    [handleNavigate],
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F5EC] text-[#243D30]">
      <LoadingScreen />

      <Navbar
        activePage={activePage}
        cartCount={totalCartCount}
        onNavigate={handleNavigate}
        onOpenCart={() => setCartOpen(true)}
        onOpenQr={() => setQrOpen(true)}
      />

      <main className={qrOpen || checkoutOpen ? 'flex-1 no-print' : 'flex-1'}>
        {activePage === 'home' ? (
          <>
            <HeroSection
              onExploreMenu={() => handleNavigate('menu')}
              onOrderNow={() => {
                if (totalCartCount > 0) {
                  setCartOpen(true);
                } else {
                  handleNavigate('menu');
                }
              }}
            />

            <FeaturedCategories
              categories={categories}
              onSelectCategory={handleSelectCategoryFromHome}
            />
            <PopularDishes
              items={menuItems}
              quantities={quantitiesMap}
              onAdd={(item) => handleAddQuantity(item, 1)}
              onUpdateQty={handleUpdateQty}
              onSelectDish={setDetailItem}
              onViewAllMenu={() => {
                setSelectedCategory('all');
                handleNavigate('menu');
              }}
            />

            <OurStory
              onExploreMenu={() => {
                setSelectedCategory('all');
                handleNavigate('menu');
              }}
            />
          </>
        ) : activePage === 'menu' ? (
          <MenuExplorer
            categories={categories}
            items={menuItems}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            quantities={quantitiesMap}
            onAdd={(item) => handleAddQuantity(item, 1)}
            onUpdateQty={handleUpdateQty}
            onSelectDish={setDetailItem}
          />
        ) : activePage === 'track' ? (
          <OrderTrackingView
            savedOrders={savedOrders}
            initialOrder={trackingInitialOrder}
            onExploreMenu={() => handleNavigate('menu')}
          />
        ) : (
          <StaffDashboard
            menuItems={menuItems}
            config={config}
            onOpenDatabaseGuide={() => setDbGuideOpen(true)}
            onOpenQr={() => setQrOpen(true)}
          />
        )}
      </main>

      <Footer
        onNavigate={handleNavigate}
        onOpenDatabaseGuide={() => setDbGuideOpen(true)}
        onOpenQr={() => setQrOpen(true)}
      />

      {/* Sticky Mobile Cart Summary */}
      {!cartOpen && !checkoutOpen && activePage !== 'staff' && (
        <MobileStickyCartBar
          itemCount={totalCartCount}
          subtotalInr={cartSubtotalInr}
          onOpenCart={() => setCartOpen(true)}
        />
      )}

      {/* Modals & Drawers */}
      <ProductDetailModal
        item={detailItem}
        currentCartQty={detailItem ? quantitiesMap[detailItem.id] ?? 0 : 0}
        onClose={() => setDetailItem(null)}
        onAddQuantity={handleAddQuantity}
      />

      <CartDrawer
        open={cartOpen}
        items={detailedCartItems}
        config={config}
        specialInstructions={specialInstructions}
        onChangeInstructions={setSpecialInstructions}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onClose={() => setCartOpen(false)}
        onExploreMenu={() => handleNavigate('menu')}
        onProceedCheckout={() => {
          setCartOpen(false);
          setCheckoutOpen(true);
        }}
      />

      <CheckoutModal
        open={checkoutOpen}
        items={detailedCartItems}
        config={config}
        specialInstructions={specialInstructions}
        initialTableNumber={scannedTableNumber}
        onClose={() => setCheckoutOpen(false)}
        onOrderConfirmed={handleOrderConfirmed}
        onGoToTracking={handleGoToTracking}
      />

      <DatabaseGuideModal open={dbGuideOpen} onClose={() => setDbGuideOpen(false)} />
      <QrCodeModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        fallbackPublicUrl={publicAppUrl}
        onSimulateQrScan={(tableNum) => {
          if (tableNum) {
            setScannedTableNumber(tableNum);
            showToast(`Table ${tableNum} ready for ordering`);
          }
          handleNavigate('menu');
        }}
      />

      <ChatbotWidget
        menuItems={menuItems}
        categories={categories}
        config={config}
        cartItems={detailedCartItems}
        cartCount={totalCartCount}
        cartSubtotalInr={cartSubtotalInr}
        latestOrderRef={savedOrders[0] ?? null}
        activePage={activePage}
        onNavigate={handleNavigate}
        onOpenCart={() => setCartOpen(true)}
        onOpenCheckout={() => {
          if (totalCartCount > 0) {
            setCartOpen(false);
            setCheckoutOpen(true);
          } else {
            handleNavigate('menu');
          }
        }}
        onAddItem={(item) => handleAddQuantity(item, 1)}
      />

      {/* Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-50 px-4 py-2.5 rounded-xl bg-[#243D30] text-[#F8F5EC] text-sm font-medium shadow-xl border border-[#C4A46B]/35 inline-flex items-center gap-2 no-print"
            role="status"
            aria-live="polite"
          >
            <Check className="w-4 h-4 text-[#C4A46B]" aria-hidden="true" />
            <span>{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
