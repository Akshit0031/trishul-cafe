import type { ImageKey } from '../shared/types';

export interface AssetSpec {
  src: string;
  alt: string;
  objectPosition?: string;
}

export const ASSET_MAP: Record<ImageKey, AssetSpec> = {
  hero: {
    src: '/src/assets/images/hero_indian_garden_cafe_1795805325584.jpg',
    alt: 'Outdoor garden veranda at Trishul Cafe with wooden tables, cane chairs, lush ferns, and blooming bougainvillea',
    objectPosition: 'center center',
  },
  story: {
    src: '/src/assets/images/story_cafe_veranda_1795803375705.jpg',
    alt: 'Sunlit Trishul Cafe timber bar with potted botanical ferns and ceramic pour-over carafe',
    objectPosition: 'center center',
  },
  tea_buransh: {
    src: '/src/assets/images/drink_buransh_squash_1795805325435.jpg',
    alt: 'Chilled Buransh Squash rhododendron cooler with fresh lime and mint',
    objectPosition: 'center center',
  },
  tea_chai: {
    src: '/src/assets/images/food_tea_only_1795804109136.jpg',
    alt: 'Steaming stoneware mug of Adrak Tulsi Masala Chai with whole cinnamon and cardamom',
    objectPosition: 'center center',
  },
  tea_kahwa: {
    src: '/src/assets/images/photo_kashmiri_kahwa_1795806246297.jpg',
    alt: 'Warm golden Kashmiri Kahwa green tea infused with saffron strands and slivered almonds',
    objectPosition: 'center center',
  },
  tea_shikanji: {
    src: '/src/assets/images/photo_nimbu_shikanji_1795806246955.jpg',
    alt: 'Chilled Nimbu Pudina Masala Shikanji in a tall glass with fresh lime wheels and mint',
    objectPosition: 'center center',
  },
  coffee_kulhad: {
    src: '/src/assets/images/drink_kulhad_kaapi_1795805326273.jpg',
    alt: 'Frothy South Indian filter kaapi served in an earthen terracotta kulhad on brass saucer',
    objectPosition: 'center center',
  },
  coffee_cold: {
    src: '/src/assets/images/photo_cold_coffee_glass_1795805997493.jpg',
    alt: 'Tall glass of Indian cafe cold coffee topped with vanilla ice cream and cocoa',
    objectPosition: 'center center',
  },
  coffee_cappuccino: {
    src: '/src/assets/images/dish_artisan_coffee_1795803376210.jpg',
    alt: 'Handcrafted single-estate cappuccino in speckled ceramic cup',
    objectPosition: 'center center',
  },
  coffee_hazelnut: {
    src: '/src/assets/images/photo_hazelnut_latte_1795806246747.jpg',
    alt: 'Warm roasted hazelnut mocha latte in ribbed glass mug with cocoa dust',
    objectPosition: 'center center',
  },
  juice_mango: {
    src: '/src/assets/images/photo_mango_juice_1795807138684.jpg',
    alt: 'Fresh thick Alphonso mango juice in glass tumbler with mint leaf and mango cube',
    objectPosition: 'center center',
  },
  juice_watermelon: {
    src: '/src/assets/images/photo_watermelon_juice_1795807139786.jpg',
    alt: 'Chilled freshly pressed watermelon mint juice in tall glass with fresh watermelon wedge',
    objectPosition: 'center center',
  },
  juice_orange: {
    src: '/src/assets/images/photo_orange_juice_1795807139722.jpg',
    alt: 'Freshly squeezed pulpy orange juice in glass with fresh orange slice',
    objectPosition: 'center center',
  },
  snacks_momos: {
    src: '/src/assets/images/photo_veg_momos_1795805997361.jpg',
    alt: 'Freshly steamed vegetable momos with fiery red chili chutney',
    objectPosition: 'center center',
  },
  snacks_maggi: {
    src: '/src/assets/images/dish_pahadi_maggi_1795805326760.jpg',
    alt: 'Steaming vegetable masala Maggi noodles in rustic ceramic bowl',
    objectPosition: 'center center',
  },
  snacks_paneer: {
    src: '/src/assets/images/dish_paneer_tikka_snacks_1795805327151.jpg',
    alt: 'Char-grilled tandoori paneer tikka skewers with fresh green mint chutney',
    objectPosition: 'center center',
  },
  snacks_bun_samosa: {
    src: '/src/assets/images/photo_bun_maska_samosa_1795806247544.jpg',
    alt: 'Warm buttered bun maska and crisp golden Punjabi samosas with mint and tamarind chutneys',
    objectPosition: 'center center',
  },
  snacks_wedges: {
    src: '/src/assets/images/food_snacks_only_1795804110771.jpg',
    alt: 'Crisp rosemary sea-salt potato wedges with herb dipping sauce',
    objectPosition: 'center center',
  },
  sandwich_bombay: {
    src: '/src/assets/images/photo_bombay_toastie_1795805998797.jpg',
    alt: 'Crispy golden grilled Bombay masala cheese toastie with green chutney',
    objectPosition: 'center center',
  },
  sandwich_pesto: {
    src: '/src/assets/images/food_sandwich_only_1795804110861.jpg',
    alt: 'Toasted sourdough pesto and mozzarella sandwich on stoneware plate',
    objectPosition: 'center center',
  },
  burger_aloo: {
    src: '/src/assets/images/photo_aloo_tikki_burger_1795806247523.jpg',
    alt: 'Crispy masala aloo tikki burger with mint mayo, red onion, and tomato on sesame bun',
    objectPosition: 'center center',
  },
  burger_paneer_makhani: {
    src: '/src/assets/images/photo_paneer_makhani_burger_1795806780463.jpg',
    alt: 'Char-grilled Tandoori Paneer Tikka Burger with creamy makhani sauce on brioche bun',
    objectPosition: 'center center',
  },
  burger_corn_spinach: {
    src: '/src/assets/images/photo_corn_spinach_burger_1795806780982.jpg',
    alt: 'Crispy sweet corn and spinach cheese burger with jalapenos on seeded multigrain bun',
    objectPosition: 'center center',
  },
  burger_garden: {
    src: '/src/assets/images/food_burger_only_1795804110159.jpg',
    alt: 'Gourmet toasted brioche garden herb burger with cheddar and lettuce',
    objectPosition: 'center center',
  },
  pizza_tandoori: {
    src: '/src/assets/images/photo_tandoori_paneer_pizza_1795805997875.jpg',
    alt: 'Tandoori paneer tikka pizza with charred peppers and red onions on wood board',
    objectPosition: 'center center',
  },
  pizza_margherita: {
    src: '/src/assets/images/dish_woodfired_pizza_1795803376737.jpg',
    alt: 'Wood-fired sourdough margherita pizza with fresh basil leaves',
    objectPosition: 'center center',
  },
  pizza_mushroom: {
    src: '/src/assets/images/photo_mushroom_pizza_1795806248427.jpg',
    alt: 'Wood-fired wild mushroom, sweet corn, and red onion sourdough pizza',
    objectPosition: 'center center',
  },
  dessert_gulab: {
    src: '/src/assets/images/photo_gulab_jamun_katori_1795805998375.jpg',
    alt: 'Warm golden gulab jamuns in saffron pistachio rabri inside earthen bowl',
    objectPosition: 'center center',
  },
  dessert_rasmalai: {
    src: '/src/assets/images/photo_kesar_rasmalai_1795806780876.jpg',
    alt: 'Chilled Kesar Pista Rasmalai soaked in saffron milk with green pistachios and rose petal',
    objectPosition: 'center center',
  },
  dessert_brownie: {
    src: '/src/assets/images/dish_walnut_brownie_1795805327609.jpg',
    alt: 'Warm fudgy dark chocolate walnut brownie on stoneware plate',
    objectPosition: 'center center',
  },
  dessert_pistachio: {
    src: '/src/assets/images/food_dessert_only_1795804111275.jpg',
    alt: 'Pistachio cardamom olive oil cake slice with rose petals',
    objectPosition: 'center center',
  },
  dessert_cheesecake: {
    src: '/src/assets/images/photo_berry_cheesecake_1795806781476.jpg',
    alt: 'Creamy baked vanilla cheesecake slice topped with wild berry compote and fresh blueberries',
    objectPosition: 'center center',
  },
  dessert_icecream_choco: {
    src: '/src/assets/images/photo_chocolate_icecream_1795807141254.jpg',
    alt: 'Two scoops of Belgian dark chocolate ice cream drizzled with fudge sauce and toasted almonds',
    objectPosition: 'center center',
  },
  dessert_icecream_kesar: {
    src: '/src/assets/images/photo_kesar_pista_icecream_1795807140005.jpg',
    alt: 'Two creamy scoops of Kesar Pista saffron pistachio ice cream in stoneware bowl',
    objectPosition: 'center center',
  },
};

export function formatInr(amount: number): string {
  return `₹${amount.toLocaleString('en-IN', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
