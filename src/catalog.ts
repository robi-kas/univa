import { all, one, run } from './db.ts';

export type L = { en: string; am: string };
/** `full` is for headings: "Women's clothing", not "Women". Sizes are listed in the order shown. */
export type Category = { slug: string; name: L; full: L; icon: string; image: string; optionLabel: L; sizes: string[] };
export type CategoryRow = {
  id: number;
  slug: string;
  name_en: string;
  name_am: string;
  full_en: string;
  full_am: string;
  icon: string;
  image: string;
  option_label_en: string;
  option_label_am: string;
  sizes_csv: string;
  pos: number;
  active: number;
  created_at: number;
};

const l = (en: string, am: string): L => ({ en, am });
const ONE = 'One size';
const WEAR = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '28', '30', '32', '34', '36', '38', '40', '42', '44', ONE];
const FEET = ['35', '36', '37', '38', '39', '40', '41', '42', '43', '44', '45', '46'];
const TECH = ['Standard', '32GB', '64GB', '128GB', '256GB', '512GB', '1TB', ONE];
const JEWEL = [ONE, 'Small', 'Medium', 'Large', '16"', '18"', '20"'];
const BEAUTY = [ONE, '30ml', '50ml', '100ml', '200ml', '500ml'];
const HOME = [ONE, 'Small', 'Medium', 'Large'];

export const CATEGORY_ICONS = ['dress', 'shirt', 'shoe', 'handbag', 'glasses', 'cpu', 'gem', 'sparkles', 'home', 'phone', 'cookie', 'gift', 'tag', 'box', 'store'] as const;

const DEFAULTS: { slug: string; name_en: string; name_am: string; full_en: string; full_am: string; icon: string; sizes: string[]; pos: number }[] = [
  { slug: 'women', name_en: 'Women', name_am: 'ሴቶች', full_en: 'Women’s fashion', full_am: 'የሴቶች ፋሽን', icon: 'dress', sizes: WEAR, pos: 0 },
  { slug: 'men', name_en: 'Men', name_am: 'ወንዶች', full_en: 'Men’s fashion', full_am: 'የወንዶች ፋሽን', icon: 'shirt', sizes: WEAR, pos: 1 },
  { slug: 'shoes', name_en: 'Shoes', name_am: 'ጫማዎች', full_en: 'Shoes', full_am: 'ጫማዎች', icon: 'shoe', sizes: FEET, pos: 2 },
  { slug: 'bags', name_en: 'Bags', name_am: 'ቦርሳዎች', full_en: 'Bags', full_am: 'ቦርሳዎች', icon: 'handbag', sizes: [ONE], pos: 3 },
  { slug: 'accessories', name_en: 'Accessories', name_am: 'መዋቢያዎች', full_en: 'Accessories', full_am: 'መዋቢያዎች', icon: 'glasses', sizes: [ONE, 'S', 'M', 'L'], pos: 4 },
  { slug: 'electronics', name_en: 'Electronics', name_am: 'ኤሌክትሮኒክስ', full_en: 'Electronics & gadgets', full_am: 'ኤሌክትሮኒክስና መሣሪያዎች', icon: 'cpu', sizes: TECH, pos: 5 },
  { slug: 'jewelry', name_en: 'Jewelry', name_am: 'ጌጣጌጥ', full_en: 'Jewelry & watches', full_am: 'ጌጣጌጥና ሰዓቶች', icon: 'gem', sizes: JEWEL, pos: 6 },
  { slug: 'beauty', name_en: 'Beauty', name_am: 'ውበትና ሽቶ', full_en: 'Beauty & personal care', full_am: 'ውበትና የግል እንክብካቤ', icon: 'sparkles', sizes: BEAUTY, pos: 7 },
  { slug: 'home', name_en: 'Home', name_am: 'የቤት ዕቃ', full_en: 'Home & living', full_am: 'የቤት ዕቃዎች', icon: 'home', sizes: HOME, pos: 8 },
];

/** Active marketplace categories, mutated in place on reload so every module stays live without restarts. */
export const CATEGORIES: Category[] = [];
/** All categories including hidden ones, so existing items in hidden categories never break. */
const ALL_MAP = new Map<string, Category>();
export const ALL_SIZES: string[] = [];

const parseSizes = (csv: string): string[] => {
  const list = csv.split(',').map((s) => s.trim()).filter(Boolean);
  return list.length ? [...new Set(list)] : [ONE];
};

const toCat = (r: CategoryRow): Category => ({
  slug: r.slug,
  name: l(r.name_en, r.name_am || r.name_en),
  full: l(r.full_en || r.name_en, r.full_am || r.name_am || r.full_en || r.name_en),
  icon: r.icon || 'box',
  image: r.image || '',
  optionLabel: l(r.option_label_en || 'Size', r.option_label_am || r.option_label_en || 'መጠን'),
  sizes: parseSizes(r.sizes_csv),
});

export async function seedDefaultCategories() {
  // The (inactive) food category is made by the schema for menus; it does not count as "the shop already has categories".
  const cnt = await one<{ n: number }>("SELECT COUNT(*) AS n FROM categories WHERE slug <> 'food'");
  if ((cnt?.n ?? 0) > 0) {
    // Ensure marketplace defaults (electronics, jewelry, beauty, home) are added once if not yet present.
    for (const d of DEFAULTS.slice(5)) {
      await run(
        'INSERT INTO categories (slug, name_en, name_am, full_en, full_am, icon, sizes_csv, pos, active, created_at) VALUES (?,?,?,?,?,?,?,?,1,?) ON CONFLICT (slug) DO NOTHING',
        d.slug, d.name_en, d.name_am, d.full_en, d.full_am, d.icon, d.sizes.join(', '), d.pos, Date.now(),
      );
    }
    return;
  }
  for (const d of DEFAULTS) {
    await run(
      'INSERT INTO categories (slug, name_en, name_am, full_en, full_am, icon, sizes_csv, pos, active, created_at) VALUES (?,?,?,?,?,?,?,?,1,?) ON CONFLICT (slug) DO NOTHING',
      d.slug, d.name_en, d.name_am, d.full_en, d.full_am, d.icon, d.sizes.join(', '), d.pos, Date.now(),
    );
  }
}

export const allCategoryRows = () => all<CategoryRow>('SELECT * FROM categories ORDER BY pos ASC, id ASC');

export async function loadCategories() {
  await seedDefaultCategories();
  const rows = await allCategoryRows();
  CATEGORIES.length = 0;
  ALL_MAP.clear();
  for (const r of rows) {
    const c = toCat(r);
    ALL_MAP.set(c.slug, c);
    if (r.active === 1) CATEGORIES.push(c);
  }
  const sizes = [...new Set([...ALL_MAP.values()].flatMap((c) => c.sizes))];
  ALL_SIZES.length = 0;
  ALL_SIZES.push(...sizes);
}

await loadCategories();

export const CONDITIONS: Record<string, L> = {
  new: l('Brand new', 'አዲስ'), 'like-new': l('Like new', 'እንደ አዲስ'), used: l('Pre-loved', 'ያገለገለ'), vintage: l('Vintage', 'ቪንቴጅ'),
};
export const cat = (slug: string) => ALL_MAP.get(slug);
