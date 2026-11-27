export type CategoryId =
  | 'tea'
  | 'coffee'
  | 'juices'
  | 'snacks'
  | 'sandwiches'
  | 'burgers'
  | 'pizza'
  | 'desserts';

export type ImageKey =
  | 'hero'
  | 'story'
  | 'tea_buransh'
  | 'tea_chai'
  | 'tea_kahwa'
  | 'tea_shikanji'
  | 'coffee_kulhad'
  | 'coffee_cold'
  | 'coffee_cappuccino'
  | 'coffee_hazelnut'
  | 'juice_mango'
  | 'juice_watermelon'
  | 'juice_orange'
  | 'snacks_momos'
  | 'snacks_maggi'
  | 'snacks_paneer'
  | 'snacks_bun_samosa'
  | 'snacks_wedges'
  | 'sandwich_bombay'
  | 'sandwich_pesto'
  | 'burger_aloo'
  | 'burger_paneer_makhani'
  | 'burger_corn_spinach'
  | 'burger_garden'
  | 'pizza_tandoori'
  | 'pizza_margherita'
  | 'pizza_mushroom'
  | 'dessert_gulab'
  | 'dessert_rasmalai'
  | 'dessert_brownie'
  | 'dessert_pistachio'
  | 'dessert_cheesecake'
  | 'dessert_icecream_choco'
  | 'dessert_icecream_kesar';

export interface CategoryInfo {
  id: CategoryId;
  name: string;
  subtitle: string;
  imageKey: ImageKey;
}

export interface MenuItem {
  id: string;
  name: string;
  category: CategoryId;
  shortDescription: string;
  fullDescription: string;
  priceInr: number;
  isVeg: boolean;
  isPopular: boolean;
  isTopSelling?: boolean;
  prepMinutes: number;
  imageKey: ImageKey;
  servingNote: string;
  allergens?: string;
  isAvailable: boolean;
  isSample: boolean;
}

export interface CafeConfig {
  cafeName: string;
  taxRatePercent: number;
  taxLabel: string;
  packagingChargeInr: number;
  isDemoMode: boolean;
  currencySymbol: '₹';
}

export type OrderType = 'dine_in' | 'takeaway';

export type OrderStatus =
  | 'placed'
  | 'accepted'
  | 'preparing'
  | 'ready'
  | 'completed'
  | 'cancelled';

export type PaymentStatus = 'pending' | 'paid' | 'refunded';

export type PaymentMethod = 'pay_at_counter' | 'pay_on_table';

export interface OrderLineItem {
  itemId: string;
  name: string;
  isVeg: boolean;
  unitPriceInr: number;
  quantity: number;
  lineTotalInr: number;
}

export interface OrderRecord {
  orderNumber: string;
  trackingToken: string;
  accessCode: string;
  createdAt: string;
  updatedAt: string;
  orderType: OrderType;
  tableNumber?: string;
  customerName?: string;
  contactNumber?: string;
  specialInstructions?: string;
  items: OrderLineItem[];
  subtotalInr: number;
  taxRatePercent: number;
  taxLabel: string;
  taxAmountInr: number;
  additionalChargeInr: number;
  discountInr: number;
  totalInr: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  statusNote?: string;
}

export interface CustomerOrderReference {
  orderNumber: string;
  trackingToken: string;
  accessCode: string;
  createdAt: string;
}

export interface CartEntry {
  itemId: string;
  quantity: number;
}
