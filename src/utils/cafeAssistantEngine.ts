import type {
  CafeConfig,
  CategoryId,
  CategoryInfo,
  CustomerOrderReference,
  MenuItem,
} from '../shared/types';
import type { DetailedCartItem } from '../components/CartDrawer';

export type AssistantAction = 'none' | 'open_menu' | 'open_cart' | 'open_checkout' | 'open_track';

export interface AssistantReply {
  text: string;
  suggestedAction: AssistantAction;
  recommendedItemIds: string[];
  badgeLabel?: string;
}

export interface AssistantContext {
  menuItems: MenuItem[];
  categories: CategoryInfo[];
  config: CafeConfig;
  cartItems: DetailedCartItem[];
  cartCount: number;
  cartSubtotalInr: number;
  latestOrderRef?: CustomerOrderReference | null;
}

type Lang = 'hi' | 'en';

// ---------------------------------------------------------------------------
// Language Detection (Devanagari Hindi OR common Hinglish tokens)
// ---------------------------------------------------------------------------
const HINGLISH_MARKERS = [
  'kya',
  'hai',
  'hain',
  'kitna',
  'kitne',
  'kitni',
  'kaun',
  'kaise',
  'kahan',
  'kaha',
  'batao',
  'bataiye',
  'dikhao',
  'dikhaiye',
  'chahiye',
  'milega',
  'milta',
  'khana',
  'nashta',
  'paise',
  'rupaye',
  'rupees',
  'rupay',
  'andar',
  'sasta',
  'accha',
  'achha',
  'best',
  'mitha',
  'meetha',
  'thanda',
  'garam',
  'namaste',
  'shukriya',
  'dhanyavaad',
  'madad',
  'mera',
  'meri',
  'mere',
  'karna',
  'karein',
  'kare',
  'peena',
  'pine',
  'keemat',
  'daam',
  'se kam',
  'ke andar',
  'tak',
  'aur',
  'ya',
  'nahi',
  'haan',
];

export function detectLanguage(rawText: string): Lang {
  if (/[\u0900-\u097F]/.test(rawText)) return 'hi';
  const lower = ` ${rawText.toLowerCase()} `;
  if (lower.includes('hindi')) return 'hi';
  let hits = 0;
  for (const token of HINGLISH_MARKERS) {
    const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`\\b${escaped}\\b`, 'i').test(lower)) {
      hits += 1;
      if (hits >= 2) return 'hi';
    }
  }
  // Single strong Hindi query word
  if (
    /\b(namaste|shukriya|dhanyavaad|batao|bataiye|dikhao|kitna|kitne|chahiye|milega|kahan|kaise|nashta|madad)\b/i.test(
      lower,
    )
  ) {
    return 'hi';
  }
  return 'en';
}

// ---------------------------------------------------------------------------
// Text normalization & keyword helpers
// ---------------------------------------------------------------------------
function normalizeQuery(text: string): string {
  return text
    .toLowerCase()
    .replace(/₹/g, ' rs ')
    .replace(/[^\p{L}\p{M}\p{N}\s.-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function hasAny(norm: string, patterns: string[]): boolean {
  return patterns.some((p) => {
    const escaped = p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?:^|\\s)${escaped}(?:$|\\s)`, 'i').test(norm) || norm.includes(p);
  });
}

// ---------------------------------------------------------------------------
// Budget extraction (English & Hindi/Hinglish)
// ---------------------------------------------------------------------------
function extractBudgetInr(raw: string, norm: string): number | null {
  // Explicit patterns: "under 200", "below rs 150", "200 ke andar", "150 tak", "₹180"
  const explicitPatterns = [
    /(?:under|below|within|upto|up to|max|budget|around|less than|for|in)\s*(?:rs\.?|inr)?\s*(\d{2,4})/i,
    /(\d{2,4})\s*(?:rs\.?|inr|rupees?|rupaye?)\s*(?:or less|under|below|ke andar|tak|me|mein|se kam)?/i,
    /(\d{2,4})\s*(?:ke andar|ke niche|se kam|tak|mein|me)/i,
    /₹\s*(\d{2,4})/i,
  ];
  for (const regex of explicitPatterns) {
    const m = raw.match(regex) || norm.match(regex);
    if (m && m[1]) {
      const val = Number(m[1]);
      if (Number.isFinite(val) && val >= 20 && val <= 5000) return val;
    }
  }
  // If user says "budget" / "cheap" / "sasta" without a number
  if (hasAny(norm, ['cheap', 'cheapest', 'affordable', 'pocket friendly', 'sasta', 'kam daam'])) {
    return 100;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Category & Preference Matching
// ---------------------------------------------------------------------------
const CATEGORY_KEYWORDS: Array<{ id: CategoryId; keywords: string[] }> = [
  {
    id: 'tea',
    keywords: [
      'tea',
      'chai',
      'buransh',
      'kahwa',
      'shikanji',
      'nimbu',
      'refreshment',
      'refreshments',
      'चाय',
      'बुरंश',
      'शिकंजी',
      'कहवा',
    ],
  },
  {
    id: 'coffee',
    keywords: [
      'coffee',
      'kaapi',
      'kulhad',
      'cappuccino',
      'mocha',
      'hazelnut',
      'espresso',
      'cold coffee',
      'कॉफी',
      'कुल्हड़',
    ],
  },
  {
    id: 'juices',
    keywords: ['juice', 'juices', 'mango', 'watermelon', 'orange', 'जूस', 'आम', 'तरबूज', 'संतरा'],
  },
  {
    id: 'snacks',
    keywords: [
      'snack',
      'snacks',
      'momo',
      'momos',
      'maggi',
      'noodle',
      'noodles',
      'paneer tikka',
      'samosa',
      'bun maska',
      'wedges',
      'potato',
      'nashta',
      'मोमोज',
      'मैगी',
      'समोसा',
      'पनीर टिक्का',
      'नाश्ता',
    ],
  },
  {
    id: 'sandwiches',
    keywords: ['sandwich', 'sandwiches', 'toastie', 'toast', 'bombay', 'pesto', 'sourdough', 'सैंडविच'],
  },
  {
    id: 'burgers',
    keywords: ['burger', 'burgers', 'tikki', 'brioche', 'बर्गर'],
  },
  {
    id: 'pizza',
    keywords: ['pizza', 'pizzas', 'margherita', 'mushroom', 'पिज्जा', 'पिज़्ज़ा'],
  },
  {
    id: 'desserts',
    keywords: [
      'dessert',
      'desserts',
      'sweet',
      'sweets',
      'ice cream',
      'icecream',
      'gulab jamun',
      'rasmalai',
      'brownie',
      'cake',
      'cheesecake',
      'kesar',
      'rabri',
      'mitha',
      'meetha',
      'मिठाई',
      'आइसक्रीम',
      'गुलाब जामुन',
      'रसमलाई',
      'ब्राउनी',
    ],
  },
];

function detectRequestedCategories(norm: string): CategoryId[] {
  const matched: CategoryId[] = [];
  for (const entry of CATEGORY_KEYWORDS) {
    if (hasAny(norm, entry.keywords)) {
      matched.push(entry.id);
    }
  }
  // Drink umbrella
  if (
    matched.length === 0 &&
    hasAny(norm, ['drink', 'drinks', 'beverage', 'beverages', 'thanda', 'peene', 'पीने', 'ठंडा'])
  ) {
    return ['tea', 'coffee', 'juices'];
  }
  // Hot beverage umbrella
  if (matched.length === 0 && hasAny(norm, ['hot', 'warm', 'garam', 'गर्म'])) {
    return ['tea', 'coffee'];
  }
  return matched;
}

function findMatchingMenuItems(norm: string, menuItems: MenuItem[]): MenuItem[] {
  // Check Hindi / common alias mappings to item IDs or English terms
  const aliasMap: Array<{ terms: string[]; matchIds: string[] }> = [
    { terms: ['buransh', 'rhododendron', 'squash', 'बुरंश'], matchIds: ['tc-tea-buransh'] },
    { terms: ['masala chai', 'adrak', 'tulsi', 'chai', 'चाय'], matchIds: ['tc-tea-chai'] },
    { terms: ['kahwa', 'saffron tea', 'कहवा'], matchIds: ['tc-tea-kahwa'] },
    { terms: ['shikanji', 'nimbu', 'lemonade', 'शिकंजी'], matchIds: ['tc-tea-shikanji'] },
    { terms: ['kulhad', 'kaapi', 'filter coffee', 'कुल्हड़'], matchIds: ['tc-coffee-kulhad'] },
    { terms: ['cold coffee', 'कोल्ड कॉफी'], matchIds: ['tc-coffee-cold'] },
    { terms: ['cappuccino', 'कैपुचीनो'], matchIds: ['tc-coffee-cappuccino'] },
    { terms: ['hazelnut', 'mocha'], matchIds: ['tc-coffee-hazelnut'] },
    { terms: ['mango juice', 'alphonso', 'mango', 'आम'], matchIds: ['tc-juice-mango'] },
    { terms: ['watermelon', 'तरबूज'], matchIds: ['tc-juice-watermelon'] },
    { terms: ['orange juice', 'valencia', 'orange', 'संतरा'], matchIds: ['tc-juice-orange'] },
    { terms: ['momo', 'momos', 'dumpling', 'मोमो', 'मोमोज'], matchIds: ['tc-snacks-momos'] },
    { terms: ['maggi', 'noodle', 'noodles', 'मैगी'], matchIds: ['tc-snacks-maggi'] },
    { terms: ['paneer tikka', 'tikka', 'पनीर टिक्का'], matchIds: ['tc-snacks-paneer'] },
    { terms: ['samosa', 'bun maska', 'bun', 'समोसा', 'बन'], matchIds: ['tc-snacks-bun-samosa'] },
    { terms: ['wedges', 'potato wedges', 'fries'], matchIds: ['tc-snacks-wedges'] },
    { terms: ['bombay', 'masala sandwich', 'toastie'], matchIds: ['tc-sandwich-bombay'] },
    { terms: ['pesto', 'mozzarella', 'sourdough'], matchIds: ['tc-sandwich-pesto'] },
    { terms: ['aloo tikki', 'aloo burger'], matchIds: ['tc-burger-aloo'] },
    { terms: ['makhani burger', 'paneer burger'], matchIds: ['tc-burger-paneer-makhani'] },
    { terms: ['corn spinach', 'corn & spinach'], matchIds: ['tc-burger-corn-spinach'] },
    { terms: ['brioche', 'garden burger'], matchIds: ['tc-burger-garden'] },
    { terms: ['tandoori paneer pizza', 'tandoori pizza'], matchIds: ['tc-pizza-tandoori'] },
    { terms: ['margherita', 'basil pizza'], matchIds: ['tc-pizza-margherita'] },
    { terms: ['mushroom', 'sweet corn pizza'], matchIds: ['tc-pizza-mushroom'] },
    { terms: ['chocolate ice cream', 'fudge ice cream', 'chocolate'], matchIds: ['tc-dessert-icecream-choco'] },
    { terms: ['kesar pista', 'saffron ice cream'], matchIds: ['tc-dessert-icecream-kesar'] },
    { terms: ['ice cream', 'icecream', 'आइसक्रीम'], matchIds: ['tc-dessert-icecream-choco', 'tc-dessert-icecream-kesar'] },
    { terms: ['gulab jamun', 'rabri', 'गुलाब जामुन'], matchIds: ['tc-dessert-gulab'] },
    { terms: ['rasmalai', 'रसमलाई'], matchIds: ['tc-dessert-rasmalai'] },
    { terms: ['brownie', 'walnut', 'ब्राउनी'], matchIds: ['tc-dessert-brownie'] },
    { terms: ['pistachio', 'cardamom cake'], matchIds: ['tc-dessert-pistachio'] },
    { terms: ['cheesecake', 'berry'], matchIds: ['tc-dessert-cheesecake'] },
  ];

  const scored = new Map<string, number>();

  for (const alias of aliasMap) {
    for (const term of alias.terms) {
      if (hasAny(norm, [term])) {
        for (const id of alias.matchIds) {
          scored.set(id, (scored.get(id) ?? 0) + term.split(' ').length * 3);
        }
      }
    }
  }

  // Also score direct word matches against live item names (in case admin renamed/added items)
  const words = norm.split(' ').filter((w) => w.length >= 3);
  for (const item of menuItems) {
    const itemName = item.name.toLowerCase();
    if (norm.includes(itemName)) {
      scored.set(item.id, (scored.get(item.id) ?? 0) + 10);
      continue;
    }
    for (const w of words) {
      if (itemName.includes(w)) {
        scored.set(item.id, (scored.get(item.id) ?? 0) + 1);
      }
    }
  }

  return menuItems
    .filter((m) => (scored.get(m.id) ?? 0) >= 2)
    .sort((a, b) => (scored.get(b.id) ?? 0) - (scored.get(a.id) ?? 0))
    .slice(0, 4);
}

// ---------------------------------------------------------------------------
// Budget Recommendation Engine
// ---------------------------------------------------------------------------
function buildBudgetRecommendation(
  budget: number,
  categoryFilter: CategoryId[],
  availableItems: MenuItem[],
  lang: Lang,
): AssistantReply {
  let pool = availableItems.filter((item) => item.priceInr <= budget);
  if (categoryFilter.length > 0) {
    const filtered = pool.filter((item) => categoryFilter.includes(item.category));
    if (filtered.length > 0) {
      pool = filtered;
    }
  }

  if (pool.length === 0) {
    const cheapest = [...availableItems].sort((a, b) => a.priceInr - b.priceInr).slice(0, 3);
    const listText = cheapest.map((i) => `• ${i.name} — ₹${i.priceInr}`).join('\n');
    return {
      text:
        lang === 'hi'
          ? `हमारे मेनू में ₹${budget} के अंदर कोई आइटम नहीं है। हमारे सबसे किफायती विकल्प ₹${cheapest[0]?.priceInr ?? 60} से शुरू होते हैं:\n${listText}`
          : `We don't have an item priced at or below ₹${budget}. Our most budget-friendly picks start at ₹${cheapest[0]?.priceInr ?? 60}:\n${listText}`,
      suggestedAction: 'open_menu',
      recommendedItemIds: cheapest.map((i) => i.id),
    };
  }

  // Rank single items: prioritize top-selling/popular items that make good use of budget
  const rankedSingle = [...pool].sort((a, b) => {
    const scoreA = (a.isTopSelling ? 40 : 0) + (a.isPopular ? 20 : 0) + a.priceInr * 0.25;
    const scoreB = (b.isTopSelling ? 40 : 0) + (b.isPopular ? 20 : 0) + b.priceInr * 0.25;
    return scoreB - scoreA;
  });

  const topSingle = rankedSingle.slice(0, 3);

  // Also check if a real 2-item snack/main + drink combo fits within budget
  const drinks = availableItems
    .filter((i) => i.category === 'tea' || i.category === 'coffee' || i.category === 'juices')
    .sort((a, b) => (b.isPopular ? 1 : 0) - (a.isPopular ? 1 : 0) || a.priceInr - b.priceInr);
  const eats = availableItems
    .filter((i) => i.category === 'snacks' || i.category === 'sandwiches' || i.category === 'burgers' || i.category === 'desserts')
    .sort((a, b) => (b.isTopSelling ? 2 : b.isPopular ? 1 : 0) - (a.isTopSelling ? 2 : a.isPopular ? 1 : 0));

  let bestCombo: { food: MenuItem; drink: MenuItem; total: number } | null = null;
  if (categoryFilter.length === 0) {
    for (const food of eats) {
      for (const drink of drinks) {
        const total = food.priceInr + drink.priceInr;
        if (total <= budget) {
          if (!bestCombo || total > bestCombo.total) {
            bestCombo = { food, drink, total };
          }
        }
      }
    }
  }

  const singleLines = topSingle.map((i) => `• ${i.name} — ₹${i.priceInr}`).join('\n');
  const comboLine = bestCombo
    ? lang === 'hi'
      ? `\n\nबेस्ट कॉम्बो (₹${bestCombo.total}):\n• ${bestCombo.food.name} (₹${bestCombo.food.priceInr}) + ${bestCombo.drink.name} (₹${bestCombo.drink.priceInr})`
      : `\n\nBest Combo Under ₹${budget} (Total ₹${bestCombo.total}):\n• ${bestCombo.food.name} (₹${bestCombo.food.priceInr}) + ${bestCombo.drink.name} (₹${bestCombo.drink.priceInr})`
    : '';

  const recIds = Array.from(
    new Set([
      ...topSingle.map((i) => i.id),
      ...(bestCombo ? [bestCombo.food.id, bestCombo.drink.id] : []),
    ]),
  ).slice(0, 4);

  return {
    text:
      lang === 'hi'
        ? `₹${budget} के बजट में हमारे लाइव मेनू से बेहतरीन विकल्प:\n${singleLines}${comboLine}\n\nआप नीचे "+ Add" दबाकर सीधे कार्ट में जोड़ सकते हैं।`
        : `Great options from our live menu under ₹${budget}:\n${singleLines}${comboLine}\n\nTap "+ Add" below to put any dish directly in your cart!`,
    suggestedAction: 'open_menu',
    recommendedItemIds: recIds,
  };
}

// ---------------------------------------------------------------------------
// Main Rule-Based Responder
// ---------------------------------------------------------------------------
export function generateRuleBasedReply(rawInput: string, ctx: AssistantContext): AssistantReply {
  const raw = rawInput.trim();
  const lang = detectLanguage(raw);
  const norm = normalizeQuery(raw);

  const availableItems = ctx.menuItems.filter((item) => item.isAvailable);
  const categoryNameMap = Object.fromEntries(ctx.categories.map((c) => [c.id, c.name]));

  // 1. Greeting
  if (
    /^(hi|hii|hello|hey|namaste|good morning|good afternoon|good evening|hola|नमस्ते|हेलो)\b/i.test(
      norm,
    )
  ) {
    return {
      text:
        lang === 'hi'
          ? 'नमस्ते! Trishul Cafe में आपका स्वागत है 🌿\nमैं आपका रूल-बेस्ड कैफे असिस्टेंट हूँ (बिना AI/लॉगिन के काम करता हूँ)। आप मुझसे मेनू, ₹ कीमतें, बजट के अनुसार फूड, कार्ट, चेकआउट या ऑर्डर ट्रैकिंग के बारे में पूछ सकते हैं!'
          : 'Hello! Welcome to Trishul Cafe 🌿\nI am your rule-based Cafe Assistant (fast keyword & menu guide, not a generative AI). Ask me about dishes, ₹ prices, budget recommendations, allergies, cart, checkout, or order tracking!',
      suggestedAction: 'open_menu',
      recommendedItemIds: [],
    };
  }

  // 2. Thanks / Farewell
  if (hasAny(norm, ['thank', 'thanks', 'thank you', 'shukriya', 'dhanyavaad', 'bye', 'goodbye', 'शुक्रिया', 'धन्यवाद'])) {
    return {
      text:
        lang === 'hi'
          ? 'आपका बहुत-बहुत धन्यवाद! 🌿 Trishul Cafe में आपका समय सुखद रहे। कोई और सवाल हो तो ज़रूर पूछें।'
          : 'You are most welcome! 🌿 Enjoy your time at Trishul Cafe. Feel free to ask anytime if you want menu picks or checkout help.',
      suggestedAction: 'none',
      recommendedItemIds: [],
    };
  }

  // 3. Help / Capabilities / How it works (great for viva explanation)
  if (hasAny(norm, ['help', 'what can you do', 'how do you work', 'rule based', 'rule-based', 'madad', 'मदद', 'कैसे काम'])) {
    return {
      text:
        lang === 'hi'
          ? 'मैं Trishul Cafe का रूल-बेस्ड असिस्टेंट हूँ (बिना किसी पेड AI या API Key के)। मैं लाइव मेनू डेटा से काम करता हूँ:\n1. बजट सलाह: जैसे "₹200 के अंदर बेस्ट खाना"\n2. मेनू व कीमतें: किसी भी डिश का नाम या सामग्री पूछें\n3. कार्ट और चेकआउट गाइड: QR ऑर्डर, टेबल नंबर और डिजिटल बिल की जानकारी\n4. हिंदी और English दोनों में मदद!'
          : 'I am Trishul Cafe’s Rule-Based Assistant — built with local pattern matching and live menu data (no external AI, no API key, no login needed).\n\nTry asking me:\n• "What is the best food under ₹200?"\n• "Price of Steamed Veg Momos"\n• "Show me cold drinks or desserts"\n• "How do I place an order / pay?"\n• Ask in हिंदी or English!',
      suggestedAction: 'open_menu',
      recommendedItemIds: [],
    };
  }

  // 4. Checkout / Cart / Payment / Digital Bill / Ordering Process
  if (
    hasAny(norm, [
      'checkout',
      'cart',
      'my cart',
      'bag',
      'pay',
      'payment',
      'bill',
      'receipt',
      'pdf',
      'how to order',
      'place order',
      'qr',
      'table number',
      'takeaway',
      'dine in',
      'कार्ट',
      'चेकआउट',
      'बिल',
      'ऑर्डर कैसे',
      'पेमेंट',
    ])
  ) {
    const cartSummaryLine =
      ctx.cartCount > 0
        ? lang === 'hi'
          ? `आपके कार्ट में अभी ${ctx.cartCount} आइटम हैं (सबटोटल ₹${ctx.cartSubtotalInr})। आप नीचे बटन दबाकर सीधे कार्ट या चेकआउट खोल सकते हैं।`
          : `You currently have ${ctx.cartCount} item(s) in your cart (Subtotal ₹${ctx.cartSubtotalInr}). Use the button below to review your cart or jump straight to Checkout.`
        : lang === 'hi'
          ? 'आपका कार्ट अभी खाली है। पहले मेनू से अपनी पसंदीदा डिश "+ Add" करें।'
          : 'Your cart is currently empty. Add any dish from our Food Menu first to start checkout.';

    const flowText =
      lang === 'hi'
        ? 'ऑर्डर कैसे करें (बिना लॉगिन):\n1. मेनू से आइटम कार्ट में जोड़ें\n2. Cart → Proceed to Checkout खोलें\n3. Dine-In (टेबल नंबर) या Takeaway (नाम) चुनें\n4. Pay at Table या Pay at Counter चुनकर Place Order दबाएँ — आपको तुरंत Order ID, 6-अंक का Access Code और PDF डिजिटल बिल मिलेगा।'
        : 'How ordering works (no login needed):\n1. Add items from the Food Menu to your Cart\n2. Open Cart → Proceed to Checkout\n3. Choose Dine-In (enter Table Number) or Takeaway (enter Name)\n4. Pick Pay at Table or Pay at Counter & place order to get an instant Order ID, 6-char Access Code, and printable/PDF Digital Bill.';

    return {
      text: `${cartSummaryLine}\n\n${flowText}`,
      suggestedAction: ctx.cartCount > 0 ? 'open_checkout' : 'open_cart',
      recommendedItemIds: [],
    };
  }

  // 5. My Order / Tracking status (never invent order status!)
  if (hasAny(norm, ['my order', 'track', 'order status', 'where is my order', 'मेरा ऑर्डर', 'ऑर्डर स्टेटस', 'ट्रैक'])) {
    const saved = ctx.latestOrderRef;
    const savedLine = saved
      ? lang === 'hi'
        ? `इस डिवाइस पर आपका ताज़ा ऑर्डर ${saved.orderNumber} (Access Code: ${saved.accessCode}) सेव है। लाइव स्टेटस देखने के लिए "My Order" खोलें।`
        : `Your latest order on this device is ${saved.orderNumber} (Access Code: ${saved.accessCode}). Open "My Order" below to check its live kitchen status.`
      : lang === 'hi'
        ? 'मेरे पास अभी कोई लाइव ऑर्डर स्टेटस लोड नहीं है (मैं गलत स्टेटस नहीं बताता)। कृपया अपने डिजिटल बिल का Order ID (जैसे TC-...) और 6-अंक का Access Code लेकर "My Order" पेज खोलें।'
        : 'I do not invent or guess order statuses. Open "My Order" below and enter the Order ID (e.g., TC-...) and 6-character Access Code printed on your digital bill to see live status from the cafe counter.';

    return {
      text: savedLine,
      suggestedAction: 'open_track',
      recommendedItemIds: [],
    };
  }

  // 6. Location / Address / Login / Veg / Allergens / Tax / Contact FAQs
  if (hasAny(norm, ['address', 'location', 'where', 'mussoorie', 'dehradun', 'पता', 'कहाँ', 'कहां'])) {
    return {
      text:
        lang === 'hi'
          ? 'Trishul Cafe का पता: मसूरी, देहरादून, उत्तराखंड (Mussoorie, Dehradun, Uttarakhand) 🌿\nआप बिना किसी लॉगिन के यहीं वेबसाइट या QR कोड से मेनू देखकर ऑर्डर कर सकते हैं।'
          : 'Trishul Cafe is located in Mussoorie, Dehradun, Uttarakhand 🌿\nVisitors can browse the menu, chat, scan table QR codes, and place orders here with zero login required.',
      suggestedAction: 'open_menu',
      recommendedItemIds: [],
    };
  }

  if (hasAny(norm, ['login', 'signup', 'sign up', 'account', 'password', 'लॉगिन', 'अकाउंट'])) {
    return {
      text:
        lang === 'hi'
          ? 'ग्राहकों के लिए किसी लॉगिन, साइन-अप या पासवर्ड की ज़रूरत नहीं है! आप सीधे मेनू, कार्ट, डिजिटल बिल और चैटबॉट का उपयोग कर सकते हैं।'
          : 'No login, signup, or account is required for guests! Anyone can browse the menu, use this assistant, place dine-in/takeaway orders, and download digital bills freely.',
      suggestedAction: 'open_menu',
      recommendedItemIds: [],
    };
  }

  const matchedItems = findMatchingMenuItems(norm, ctx.menuItems);

  if (
    hasAny(norm, ['non veg', 'non-veg', 'chicken', 'mutton', 'egg', 'eggless', 'vegetarian', 'pure veg', 'only veg', 'शाकाहारी', 'मांसाहारी']) ||
    (matchedItems.length === 0 && hasAny(norm, ['veg']))
  ) {
    return {
      text:
        lang === 'hi'
          ? 'Trishul Cafe का पूरा मेनू 100% शुद्ध शाकाहारी (Pure Vegetarian) है और हमारे सभी डेज़र्ट व आइसक्रीम Eggless हैं।'
          : 'All food, snacks, pizzas, burgers, and drinks on the Trishul Cafe menu are 100% Vegetarian, and all desserts & ice creams are Eggless.',
      suggestedAction: 'open_menu',
      recommendedItemIds: [],
    };
  }

  if (hasAny(norm, ['tax', 'gst', 'charge', 'packaging', 'extra', 'टैक्स', 'चार्ज'])) {
    return {
      text:
        lang === 'hi'
          ? `वर्तमान बिलिंग सेटिंग्स: ${ctx.config.taxLabel} ${ctx.config.taxRatePercent}% और पैकेजिंग/अतिरिक्त शुल्क ₹${ctx.config.packagingChargeInr} है। पूरा विवरण आपको कार्ट और डिजिटल बिल पर दिखेगा।`
          : `Current billing config: ${ctx.config.taxLabel} is ${ctx.config.taxRatePercent}% and Additional/Packaging charge is ₹${ctx.config.packagingChargeInr}. Exact totals always appear transparently in your Cart and Digital Bill.`,
      suggestedAction: ctx.cartCount > 0 ? 'open_cart' : 'open_menu',
      recommendedItemIds: [],
    };
  }

  if (hasAny(norm, ['nut free', 'nut-free', 'dairy free', 'vegan', 'allergen', 'allergy', 'gluten'])) {
    const nutFree = availableItems
      .filter((i) => !i.allergens?.toLowerCase().includes('nut'))
      .slice(0, 4);
    const dairyFree = availableItems
      .filter((i) => !i.allergens?.toLowerCase().includes('dairy'))
      .slice(0, 4);
    const sample = norm.includes('dairy') || norm.includes('vegan') ? dairyFree : nutFree;
    const label = norm.includes('dairy') || norm.includes('vegan') ? 'dairy-free' : 'nut-free';

    return {
      text:
        lang === 'hi'
          ? `हमारे मेनू में कई ${label} विकल्प उपलब्ध हैं, जैसे:\n${sample
              .map((i) => `• ${i.name} — ₹${i.priceInr}`)
              .join('\n')}\nकिसी भी आइटम पर क्लिक करके आप उसकी पूरी एलर्जी (Allergens) जानकारी देख सकते हैं।`
          : `Here are popular ${label} choices from our live menu:\n${sample
              .map((i) => `• ${i.name} — ₹${i.priceInr}`)
              .join('\n')}\nTap any dish in the menu to see full allergen details.`,
      suggestedAction: 'open_menu',
      recommendedItemIds: sample.map((i) => i.id),
    };
  }

  if (hasAny(norm, ['open', 'timing', 'hours', 'phone', 'contact', 'number', 'call', 'email', 'समय', 'टाइम', 'फ़ोन', 'संपर्क'])) {
    return {
      text:
        lang === 'hi'
          ? 'Trishul Cafe मसूरी, देहरादून, उत्तराखंड में स्थित है। अभी ऑनलाइन ऑर्डरिंग और लाइव मेनू 24x7 डेमो के लिए उपलब्ध हैं (आधिकारिक फ़ोन/समय वेबसाइट के फुटर में अपडेट किए जाएंगे)।'
          : 'Trishul Cafe is located in Mussoorie, Dehradun, Uttarakhand. Exact cafe phone and daily timing details are not finalized on the website yet—please do not hesitate to explore the live menu and digital ordering flow here!',
      suggestedAction: 'open_menu',
      recommendedItemIds: [],
    };
  }

  // 7. Budget recommendation (e.g., "What is the best food under ₹200?" or "₹150 ke andar")
  const budget = extractBudgetInr(raw, norm);
  const requestedCategories = detectRequestedCategories(norm);
  if (budget !== null) {
    return buildBudgetRecommendation(budget, requestedCategories, availableItems, lang);
  }

  // 8. Specific dish lookup (prices, ingredients, prep time)
  if (matchedItems.length > 0) {
    const primary = matchedItems[0];
    const asksPrepTime = hasAny(norm, ['time', 'long', 'minutes', 'fast', 'quick', 'कितना समय', 'देर', 'मिनट']);
    const asksIngredients = hasAny(norm, ['ingredient', 'ingredients', 'made of', 'contain', 'allergen', 'what is in', 'क्या है', 'सामग्री']);

    if (matchedItems.length === 1 || asksPrepTime || asksIngredients) {
      const availNote = primary.isAvailable
        ? lang === 'hi'
          ? 'उपलब्ध (Available)'
          : 'Available now'
        : lang === 'hi'
          ? 'अभी उपलब्ध नहीं (Sold Out)'
          : 'Currently Sold Out';

      const details =
        lang === 'hi'
          ? `${primary.name} — ₹${primary.priceInr} (${availNote})\n• विवरण: ${primary.shortDescription}\n• सर्विंग: ${primary.servingNote}\n• तैयार होने का समय: ~${primary.prepMinutes} मिनट${primary.allergens ? `\n• एलर्जी जानकारी: ${primary.allergens}` : ''}`
          : `${primary.name} — ₹${primary.priceInr} (${availNote})\n• ${primary.shortDescription}\n• Serving: ${primary.servingNote} · Prep ~${primary.prepMinutes} mins${primary.allergens ? `\n• Allergens: ${primary.allergens}` : ''}`;

      return {
        text: details,
        suggestedAction: 'open_menu',
        recommendedItemIds: primary.isAvailable ? [primary.id] : [],
      };
    }

    const lines = matchedItems
      .map((i) => `• ${i.name} — ₹${i.priceInr}${i.isAvailable ? '' : ' (Sold Out)'}`)
      .join('\n');
    return {
      text:
        lang === 'hi'
          ? `आपके सवाल से जुड़े मेनू आइटम:\n${lines}\nआप सीधे नीचे "+ Add" से कार्ट में जोड़ सकते हैं।`
          : `Matching items from our live menu:\n${lines}\nTap "+ Add" below to add any available item to your cart!`,
      suggestedAction: 'open_menu',
      recommendedItemIds: matchedItems.filter((i) => i.isAvailable).map((i) => i.id),
    };
  }

  // 9. Category browse (Tea, Coffee, Juices, Snacks, Sandwiches, Burgers, Pizza, Desserts)
  if (requestedCategories.length > 0) {
    const catItems = availableItems.filter((i) => requestedCategories.includes(i.category));
    const catTitles = requestedCategories.map((id) => categoryNameMap[id] ?? id).join(' & ');
    const shown = catItems.slice(0, 4);
    const fullList = catItems.map((i) => `• ${i.name} — ₹${i.priceInr}`).join('\n');

    return {
      text:
        lang === 'hi'
          ? `${catTitles} में हमारे उपलब्ध विकल्प:\n${fullList}`
          : `Available in ${catTitles}:\n${fullList}`,
      suggestedAction: 'open_menu',
      recommendedItemIds: shown.map((i) => i.id),
    };
  }

  // 10. Popular / Top-Selling / Recommend food
  if (hasAny(norm, ['recommend', 'popular', 'best', 'famous', 'top', 'specialty', 'special', 'suggest', 'खास', 'पसंद', 'बढ़िया', 'मशहूर'])) {
    const picks = availableItems
      .filter((i) => i.isTopSelling || i.isPopular)
      .slice(0, 4);
    const list = picks.map((i) => `• ${i.name} — ₹${i.priceInr}`).join('\n');
    return {
      text:
        lang === 'hi'
          ? `Trishul Cafe के सबसे लोकप्रिय और खास व्यंजन:\n${list}\n\nयदि आपका कोई खास बजट है (जैसे "₹150 के अंदर"), तो बताएं — मैं उसी हिसाब से सुझाव दूँगा!`
          : `Our most popular & signature picks at Trishul Cafe:\n${list}\n\nWant a budget recommendation? Try asking "Best food under ₹150" or "Under ₹200"!`,
      suggestedAction: 'open_menu',
      recommendedItemIds: picks.map((i) => i.id),
    };
  }

  // 11. Full Menu Overview ("menu", "all items", "price list")
  if (hasAny(norm, ['menu', 'price', 'prices', 'list', 'food', 'eat', 'dish', 'dishes', 'मेनू', 'कीमत', 'खाना'])) {
    const minPrice = Math.min(...availableItems.map((i) => i.priceInr));
    const maxPrice = Math.max(...availableItems.map((i) => i.priceInr));
    const summaryLines = ctx.categories
      .map((cat) => {
        const items = availableItems.filter((i) => i.category === cat.id);
        if (items.length === 0) return null;
        const low = Math.min(...items.map((i) => i.priceInr));
        return `• ${cat.name} (${items.length} items, from ₹${low})`;
      })
      .filter(Boolean)
      .join('\n');

    const topPicks = availableItems.filter((i) => i.isTopSelling || i.isPopular).slice(0, 3);

    return {
      text:
        lang === 'hi'
          ? `Trishul Cafe के लाइव मेनू में ${availableItems.length} शुद्ध शाकाहारी आइटम हैं (₹${minPrice} से ₹${maxPrice}):\n${summaryLines}\n\nकिसी भी कैटेगरी या बजट (जैसे "₹200 के अंदर") के बारे में पूछें!`
          : `Our live Trishul Cafe menu has ${availableItems.length} vegetarian items (₹${minPrice} – ₹${maxPrice}):\n${summaryLines}\n\nAsk about any category or budget (e.g. "Under ₹200"), or tap Explore Food Menu below!`,
      suggestedAction: 'open_menu',
      recommendedItemIds: topPicks.map((i) => i.id),
    };
  }

  // 12. Polite Rule-Based Fallback (honest & helpful)
  const fallbackPicks = availableItems.filter((i) => i.isTopSelling || i.isPopular).slice(0, 2);
  return {
    text:
      lang === 'hi'
        ? 'माफ़ कीजिए, मैं एक रूल-बेस्ड कैफे असिस्टेंट हूँ और केवल मेनू, कीमतों, बजट, कार्ट, चेकआउट व ऑर्डर से जुड़े सवालों के जवाब दे सकता हूँ।\n\nआप ये पूछ कर देखें:\n• "₹200 के अंदर बेस्ट खाना"\n• "मोमोज या चाय की कीमत"\n• "ऑर्डर कैसे करें"'
        : 'I am a rule-based Cafe Assistant, so I answer questions matched to our live menu, prices, budgets, cart, checkout, and order tracking.\n\nTry asking:\n• "What is the best food under ₹200?"\n• "Show coffee or pizza prices"\n• "How do I checkout?"\n• Or ask in हिंदी!',
    suggestedAction: 'open_menu',
    recommendedItemIds: fallbackPicks.map((i) => i.id),
  };
}
