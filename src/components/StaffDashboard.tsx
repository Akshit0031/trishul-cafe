import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  Check,
  Database,
  LogOut,
  Printer,
  QrCode,
  Radio,
  Search,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';
import { auth, googleProvider, PRIMARY_ADMIN_EMAIL } from '../firebase';
import {
  checkUserIsAdmin,
  saveAdminCafeConfig,
  seedCatalogIfEmptyAsAdmin,
  subscribeAdminOrders,
  updateAdminMenuItem,
  updateAdminOrderPayment,
  updateAdminOrderStatus,
} from '../services/firestoreCafe';
import type {
  CafeConfig,
  MenuItem,
  OrderRecord,
  OrderStatus,
  PaymentStatus,
} from '../shared/types';
import { formatDateTime, formatInr } from '../utils/assets';
import { DigitalBill } from './DigitalBill';

interface StaffDashboardProps {
  menuItems: MenuItem[];
  config: CafeConfig;
  onOpenDatabaseGuide: () => void;
  onOpenQr: () => void;
}

const STATUS_TABS: { id: OrderStatus | 'all'; label: string }[] = [
  { id: 'all', label: 'All Orders' },
  { id: 'placed', label: 'New' },
  { id: 'accepted', label: 'Accepted' },
  { id: 'preparing', label: 'Preparing' },
  { id: 'ready', label: 'Ready' },
  { id: 'completed', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled' },
];

export function StaffDashboard({
  menuItems,
  config,
  onOpenDatabaseGuide,
  onOpenQr,
}: StaffDashboardProps) {
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const [activeTab, setActiveTab] = useState<'orders' | 'settings'>('orders');
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'all'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedOrderForBill, setSelectedOrderForBill] = useState<OrderRecord | null>(null);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');

  // Configurable Tax & Charges form
  const [taxRateInput, setTaxRateInput] = useState(String(config.taxRatePercent));
  const [taxLabelInput, setTaxLabelInput] = useState(config.taxLabel);
  const [packagingInput, setPackagingInput] = useState(String(config.packagingChargeInr));
  const [settingsSavedMsg, setSettingsSavedMsg] = useState('');

  // Editable menu prices state
  const [priceEdits, setPriceEdits] = useState<Record<string, string>>({});

  useEffect(() => {
    setTaxRateInput(String(config.taxRatePercent));
    setTaxLabelInput(config.taxLabel);
    setPackagingInput(String(config.packagingChargeInr));
  }, [config]);

  useEffect(() => {
    const map: Record<string, string> = {};
    for (const item of menuItems) {
      map[item.id] = String(item.priceInr);
    }
    setPriceEdits(map);
  }, [menuItems]);

  // Listen to Firebase Auth state and verify admin access
  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!active) return;
      setAuthUser(user);
      if (!user) {
        setIsAdmin(false);
        setAuthChecked(true);
        return;
      }
      const allowed = await checkUserIsAdmin(user);
      if (!active) return;
      setIsAdmin(allowed);
      setAuthChecked(true);
      if (allowed) {
        seedCatalogIfEmptyAsAdmin().catch(() => {
          // Handled inside firestoreCafe if rules block
        });
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  // Live Firestore listener for ALL incoming orders across devices
  useEffect(() => {
    if (!isAdmin) {
      setOrders([]);
      return;
    }
    const unsubscribe = subscribeAdminOrders((liveOrders) => {
      setOrders(liveOrders);
    });
    return () => unsubscribe();
  }, [isAdmin]);

  const handleGoogleSignIn = async () => {
    setAuthError('');
    setAuthBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in cancelled or failed.';
      setAuthError(msg);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    setOrders([]);
    setIsAdmin(false);
  };

  const handleStatusChange = async (order: OrderRecord, status: OrderStatus) => {
    setActionError('');
    setActionBusyId(order.orderNumber);
    try {
      await updateAdminOrderStatus(order, status);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not update order status.');
    } finally {
      setActionBusyId(null);
    }
  };

  const handlePaymentChange = async (order: OrderRecord, paymentStatus: PaymentStatus) => {
    setActionError('');
    setActionBusyId(order.orderNumber);
    try {
      await updateAdminOrderPayment(order, paymentStatus);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not update payment status.');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleSaveTaxConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsSavedMsg('');
    await saveAdminCafeConfig({
      ...config,
      taxRatePercent: Number(taxRateInput) || 0,
      taxLabel: taxLabelInput.trim() || 'Tax',
      packagingChargeInr: Number(packagingInput) || 0,
    });
    setSettingsSavedMsg('Tax & charge settings synced to all devices.');
  };

  const handleUpdateMenuItem = async (item: MenuItem, toggleAvailability?: boolean) => {
    const newPrice = Number(priceEdits[item.id] ?? item.priceInr);
    await updateAdminMenuItem(item, {
      priceInr: Number.isFinite(newPrice) ? newPrice : item.priceInr,
      isAvailable: toggleAvailability !== undefined ? toggleAvailability : item.isAvailable,
    });
    setSettingsSavedMsg(`Updated ${item.name} across all phones.`);
  };

  const handleSyncDefaultCatalog = async () => {
    const seeded = await seedCatalogIfEmptyAsAdmin();
    setSettingsSavedMsg(
      seeded
        ? 'Default menu catalog synced to Cloud Firestore.'
        : 'Cloud catalog is already populated.',
    );
  };

  const filteredOrders = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== 'all' && order.status !== statusFilter) return false;
      if (!q) return true;
      return (
        order.orderNumber.toLowerCase().includes(q) ||
        (order.tableNumber ?? '').toLowerCase().includes(q) ||
        (order.customerName ?? '').toLowerCase().includes(q) ||
        order.items.some((i) => i.name.toLowerCase().includes(q))
      );
    });
  }, [orders, statusFilter, searchTerm]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { all: orders.length };
    for (const o of orders) {
      counts[o.status] = (counts[o.status] ?? 0) + 1;
    }
    return counts;
  }, [orders]);

  // Auth Gate
  if (!authChecked || !isAdmin) {
    return (
      <section className="pt-28 pb-20 min-h-screen bg-[#F8F5EC] nature-grain px-4">
        <div className="max-w-md mx-auto rounded-2xl bg-white border border-[#243D30]/15 p-7 shadow-sm">
          <div className="w-11 h-11 rounded-xl bg-[#243D30] text-[#C4A46B] flex items-center justify-center mb-4">
            <ShieldCheck className="w-5 h-5" />
          </div>

          {!authChecked ? (
            <p className="text-sm text-[#765C48]">Checking admin session...</p>
          ) : authUser && !isAdmin ? (
            <>
              <h1 className="font-display text-3xl font-semibold text-[#243D30]">
                Admin Access Restricted
              </h1>
              <p className="mt-2 text-sm text-[#765C48]">
                Signed in as <strong className="text-[#243D30]">{authUser.email}</strong>, which is
                not authorized for the Trishul Cafe Admin Dashboard.
              </p>
              <p className="mt-2 text-xs text-[#765C48]">
                Sign in with the cafe admin Google account ({PRIMARY_ADMIN_EMAIL}) to manage live
                orders.
              </p>
              <div className="mt-5 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={authBusy}
                  className="w-full py-3 rounded-lg bg-[#243D30] text-[#F8F5EC] text-sm font-semibold hover:bg-[#182A21] cursor-pointer"
                >
                  {authBusy ? 'Switching Account...' : 'Sign In with Another Google Account'}
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full py-2.5 rounded-lg border border-[#243D30]/20 text-xs font-semibold text-[#765C48] hover:text-[#243D30] cursor-pointer"
                >
                  Sign Out
                </button>
              </div>
            </>
          ) : (
            <>
              <h1 className="font-display text-3xl font-semibold text-[#243D30]">
                Admin Order Dashboard
              </h1>
              <p className="mt-2 text-sm text-[#765C48]">
                Sign in with the authorized Google account to view live incoming orders from
                customers&apos; phones, accept dishes, and update preparation status.
              </p>

              {authError && (
                <div className="mt-4 p-3 rounded-lg bg-[#8C3B2B]/10 text-xs text-[#8C3B2B]">
                  {authError}
                </div>
              )}

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={authBusy}
                className="mt-6 w-full py-3 px-4 rounded-lg bg-[#243D30] text-[#F8F5EC] text-sm font-semibold hover:bg-[#182A21] transition-colors cursor-pointer"
              >
                {authBusy ? 'Signing in...' : 'Sign In with Google'}
              </button>

              <p className="mt-3 text-[11px] text-[#765C48] text-center">
                Customers never need to log in—QR menu ordering is completely guest-accessible.
              </p>
            </>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="pt-24 pb-20 min-h-screen bg-[#F8F5EC] nature-grain">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Live Cloud Sync Banner */}
        <div className="mb-6 p-3.5 rounded-xl bg-[#E9DFC9] border border-[#243D30]/15 flex flex-wrap items-center justify-between gap-3 text-xs no-print">
          <div className="flex items-center gap-2 text-[#243D30]">
            <Radio className="w-4 h-4 text-[#2D6A4F] shrink-0" />
            <span>
              <strong>Live Cross-Device Sync Active:</strong> Orders placed via QR on customer
              phones appear here instantly ({authUser?.email}).
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenDatabaseGuide}
            className="inline-flex items-center gap-1 font-semibold underline text-[#243D30] hover:text-[#765C48] cursor-pointer whitespace-nowrap"
          >
            <Database className="w-3.5 h-3.5" />
            <span>System Architecture</span>
          </button>
        </div>

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#243D30]/12 no-print">
          <div>
            <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#765C48] mb-1">
              Trishul Cafe Operations
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#243D30]">
              Admin Order Dashboard
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setActiveTab('orders')}
              className={`px-4 py-2 rounded-lg text-sm font-medium cursor-pointer ${
                activeTab === 'orders'
                  ? 'bg-[#243D30] text-[#F8F5EC]'
                  : 'bg-[#E9DFC9]/70 text-[#243D30]'
              }`}
            >
              Live Orders ({orders.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium cursor-pointer ${
                activeTab === 'settings'
                  ? 'bg-[#243D30] text-[#F8F5EC]'
                  : 'bg-[#E9DFC9]/70 text-[#243D30]'
              }`}
            >
              <Settings className="w-4 h-4" />
              <span>Tax &amp; Menu</span>
            </button>
            <button
              type="button"
              onClick={onOpenQr}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#E9DFC9]/70 text-[#243D30] hover:bg-[#E9DFC9] text-sm font-medium cursor-pointer"
            >
              <QrCode className="w-4 h-4" />
              <span>Menu &amp; Table QR</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#243D30]/20 text-sm text-[#765C48] hover:text-[#243D30] cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {actionError && (
          <div className="mt-4 p-3 rounded-xl bg-[#8C3B2B]/10 border border-[#8C3B2B]/25 text-xs text-[#8C3B2B] no-print">
            {actionError}
          </div>
        )}

        {activeTab === 'orders' ? (
          <div className="mt-6 space-y-5 no-print">
            {/* Search & Live Indicator */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-[#765C48] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search Order ID, Table #, Guest name, or item..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-white border border-[#243D30]/15 text-sm focus:outline-none focus:border-[#243D30]"
                />
              </div>

              <div className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#2D6A4F]/10 border border-[#2D6A4F]/25 text-xs font-semibold text-[#2D6A4F]">
                <Radio className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Real-Time Firestore Stream</span>
              </div>
            </div>

            {/* Status Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {STATUS_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    statusFilter === tab.id
                      ? 'bg-[#243D30] text-[#F8F5EC]'
                      : 'bg-white border border-[#243D30]/12 text-[#243D30] hover:bg-[#E9DFC9]/60'
                  }`}
                >
                  {tab.label} ({statusCounts[tab.id] ?? 0})
                </button>
              ))}
            </div>

            {/* Orders Grid */}
            {filteredOrders.length === 0 ? (
              <div className="p-12 rounded-2xl bg-white/80 border border-[#243D30]/10 text-center">
                <p className="font-display text-2xl font-semibold text-[#243D30]">
                  No orders in this queue
                </p>
                <p className="mt-1 text-sm text-[#765C48]">
                  Scan the Menu QR on a phone and place an order—it will appear here immediately.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {filteredOrders.map((order) => {
                  const busy = actionBusyId === order.orderNumber;
                  return (
                    <article
                      key={order.orderNumber}
                      className="rounded-xl bg-white border border-[#243D30]/12 p-5 flex flex-col justify-between gap-4 shadow-xs"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#243D30]/10">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-base font-semibold text-[#243D30]">
                                {order.orderNumber}
                              </span>
                              <span className="text-xs text-[#765C48]">
                                · {formatDateTime(order.createdAt)}
                              </span>
                            </div>
                            <div className="mt-1 text-sm font-medium text-[#765C48]">
                              {order.orderType === 'dine_in'
                                ? `Dine-In · Table ${order.tableNumber}`
                                : `Takeaway · ${order.customerName}${
                                    order.contactNumber ? ` (${order.contactNumber})` : ''
                                  }`}
                            </div>
                          </div>

                          <div className="text-right">
                            <div className="font-mono text-lg font-semibold text-[#243D30] tabular-nums">
                              {formatInr(order.totalInr)}
                            </div>
                            <div className="text-xs font-medium text-[#765C48] capitalize">
                              Status: {order.status} · Payment: {order.paymentStatus}
                            </div>
                          </div>
                        </div>

                        <ul className="mt-3 space-y-1.5 text-sm">
                          {order.items.map((line) => (
                            <li key={line.itemId} className="flex justify-between">
                              <span>
                                <strong className="tabular-nums">{line.quantity} ×</strong>{' '}
                                {line.name}
                              </span>
                              <span className="tabular-nums font-mono text-[#765C48]">
                                {formatInr(line.lineTotalInr)}
                              </span>
                            </li>
                          ))}
                        </ul>

                        {order.specialInstructions && (
                          <div className="mt-3 p-2.5 rounded-lg bg-[#E9DFC9]/55 text-xs text-[#765C48]">
                            <strong>Kitchen Note:</strong> {order.specialInstructions}
                          </div>
                        )}
                      </div>

                      {/* Controls */}
                      <div className="pt-3 border-t border-[#243D30]/10 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap gap-2">
                          {order.status === 'placed' && (
                            <>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleStatusChange(order, 'accepted')}
                                className="px-3 py-1.5 rounded-lg bg-[#243D30] text-[#F8F5EC] text-xs font-semibold hover:bg-[#182A21] disabled:opacity-50 cursor-pointer inline-flex items-center gap-1"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Accept</span>
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleStatusChange(order, 'cancelled')}
                                className="px-3 py-1.5 rounded-lg border border-[#8C3B2B]/40 text-[#8C3B2B] text-xs font-semibold hover:bg-[#8C3B2B]/10 disabled:opacity-50 cursor-pointer inline-flex items-center gap-1"
                              >
                                <X className="w-3.5 h-3.5" />
                                <span>Reject</span>
                              </button>
                            </>
                          )}
                          {order.status === 'accepted' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleStatusChange(order, 'preparing')}
                              className="px-3 py-1.5 rounded-lg bg-[#243D30] text-[#F8F5EC] text-xs font-semibold hover:bg-[#182A21] disabled:opacity-50 cursor-pointer"
                            >
                              Start Preparing
                            </button>
                          )}
                          {order.status === 'preparing' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleStatusChange(order, 'ready')}
                              className="px-3 py-1.5 rounded-lg bg-[#C4A46B] text-[#182A21] text-xs font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
                            >
                              Mark Ready
                            </button>
                          )}
                          {order.status === 'ready' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleStatusChange(order, 'completed')}
                              className="px-3 py-1.5 rounded-lg bg-[#2D6A4F] text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
                            >
                              Complete Order
                            </button>
                          )}
                          {order.paymentStatus === 'pending' && order.status !== 'cancelled' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handlePaymentChange(order, 'paid')}
                              className="px-3 py-1.5 rounded-lg border border-[#2D6A4F]/40 text-[#2D6A4F] text-xs font-semibold hover:bg-[#2D6A4F]/10 disabled:opacity-50 cursor-pointer"
                            >
                              Mark Paid
                            </button>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => setSelectedOrderForBill(order)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#243D30]/20 text-xs font-semibold text-[#243D30] hover:bg-[#E9DFC9]/60 cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>Bill / Print</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          /* Settings & Menu Tab */
          <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8 no-print">
            <div className="lg:col-span-5 space-y-5">
              <form
                onSubmit={handleSaveTaxConfig}
                className="p-6 rounded-2xl bg-white border border-[#243D30]/12 space-y-4"
              >
                <h2 className="font-display text-2xl font-semibold text-[#243D30]">
                  Configurable Tax &amp; Charges
                </h2>
                <p className="text-xs text-[#765C48]">
                  Set GST or tax to 0% when not applicable, or adjust rates dynamically across all
                  connected phones.
                </p>

                {settingsSavedMsg && (
                  <div className="p-2.5 rounded-lg bg-[#2D6A4F]/10 text-xs text-[#2D6A4F] font-medium">
                    {settingsSavedMsg}
                  </div>
                )}

                <div>
                  <label htmlFor="cfg-tax-label" className="block text-xs font-semibold mb-1">
                    Tax Label
                  </label>
                  <input
                    id="cfg-tax-label"
                    type="text"
                    value={taxLabelInput}
                    onChange={(e) => setTaxLabelInput(e.target.value)}
                    className="w-full rounded-lg border border-[#243D30]/20 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="cfg-tax-rate" className="block text-xs font-semibold mb-1">
                    Tax Rate (%)
                  </label>
                  <input
                    id="cfg-tax-rate"
                    type="number"
                    min={0}
                    max={28}
                    step={0.5}
                    value={taxRateInput}
                    onChange={(e) => setTaxRateInput(e.target.value)}
                    className="w-full rounded-lg border border-[#243D30]/20 px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="cfg-pkg" className="block text-xs font-semibold mb-1">
                    Packaging / Additional Charge (₹)
                  </label>
                  <input
                    id="cfg-pkg"
                    type="number"
                    min={0}
                    max={500}
                    value={packagingInput}
                    onChange={(e) => setPackagingInput(e.target.value)}
                    className="w-full rounded-lg border border-[#243D30]/20 px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-lg bg-[#243D30] text-[#F8F5EC] text-sm font-semibold hover:bg-[#182A21] cursor-pointer"
                >
                  Save Tax &amp; Charge Settings
                </button>
              </form>

              <div className="p-5 rounded-2xl bg-white border border-[#243D30]/12 space-y-3">
                <h3 className="font-display text-xl font-semibold text-[#243D30]">
                  Cloud Catalog Sync
                </h3>
                <p className="text-xs text-[#765C48]">
                  Ensure all default menu items and settings exist in Cloud Firestore.
                </p>
                <button
                  type="button"
                  onClick={handleSyncDefaultCatalog}
                  className="w-full py-2 px-3 rounded-lg border border-[#243D30]/20 text-xs font-semibold text-[#243D30] hover:bg-[#E9DFC9]/60 cursor-pointer"
                >
                  Sync Default Catalog to Cloud
                </button>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="p-6 rounded-2xl bg-white border border-[#243D30]/12">
                <h2 className="font-display text-2xl font-semibold text-[#243D30]">
                  Customize Sample Menu Prices
                </h2>
                <p className="text-xs text-[#765C48] mt-1 mb-4">
                  Adjust demonstration prices (₹) or toggle item availability live across all devices.
                </p>

                <div className="divide-y divide-[#243D30]/10 max-h-[520px] overflow-y-auto pr-1">
                  {menuItems.map((item) => (
                    <div
                      key={item.id}
                      className="py-3 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold text-[#243D30] truncate">
                          {item.name}
                        </div>
                        <div className="text-xs text-[#765C48]">
                          {item.isAvailable ? 'Available' : 'Marked Sold Out'}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={10}
                          max={10000}
                          aria-label={`Price in rupees for ${item.name}`}
                          value={priceEdits[item.id] ?? String(item.priceInr)}
                          onChange={(e) =>
                            setPriceEdits((prev) => ({ ...prev, [item.id]: e.target.value }))
                          }
                          className="w-24 rounded-lg border border-[#243D30]/20 px-2.5 py-1.5 text-sm font-mono tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() => handleUpdateMenuItem(item)}
                          className="px-3 py-1.5 rounded-lg bg-[#243D30] text-[#F8F5EC] text-xs font-semibold cursor-pointer"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUpdateMenuItem(item, !item.isAvailable)}
                          className="px-3 py-1.5 rounded-lg border border-[#243D30]/20 text-xs font-medium cursor-pointer"
                        >
                          {item.isAvailable ? 'Mark Out' : 'Enable'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Staff Bill Modal */}
      {selectedOrderForBill && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#182A21]/70 overflow-y-auto"
          onClick={() => setSelectedOrderForBill(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl my-auto space-y-3"
          >
            <div className="flex justify-end no-print">
              <button
                type="button"
                onClick={() => setSelectedOrderForBill(null)}
                className="px-3 py-1.5 rounded-lg bg-[#F8F5EC] text-[#243D30] text-xs font-semibold cursor-pointer"
              >
                Close Bill
              </button>
            </div>
            <DigitalBill order={selectedOrderForBill} />
          </div>
        </div>
      )}
    </section>
  );
}
