/** Fills an empty shop with clearly marked samples. `node scripts/seed.ts --remove` takes them out again. */
import { readFileSync } from 'node:fs';
import { randomId } from '../src/auth.ts';
import { config } from '../src/config.ts';
import { all, one, run } from '../src/db.ts';
import { addPhoto, dropFiles, storePhoto } from '../src/photos.ts';
import { itemWords, setStock } from '../src/shop.ts';

const old = (await all<{ id: string }>('SELECT p.id FROM photos p JOIN items i ON i.id = p.item_id WHERE i.demo = 1')).map((r) => r.id);
if (config.prod && !process.argv.includes('--remove')) { console.error('Samples are not for the live site.'); process.exit(1); }
await run('DELETE FROM items WHERE demo = 1');
await dropFiles(old);
if (process.argv.includes('--remove')) { console.log('Samples removed.'); process.exit(0); }

const ONE = { 'One size': 1 };
const samples: [string, string, string, number, string, Record<string, number>, string][] = [
  ['women', 'jeans', 'High-waist blue jeans', 1450, 'like-new', { S: 1, M: 2 }, 'Light blue denim with a raw hem. High waist, straight leg.'],
  ['men', 'jacket', 'Denim jacket with fleece collar', 2200, 'used', { L: 1 }, 'Warm jacket for the rainy season. A well-loved staple with plenty of life left.'],
  ['bags', 'bag', 'Red leather handbag', 1800, 'vintage', ONE, 'Structured shape with a top handle and a shoulder strap. Small mark inside, none outside.'],
  ['shoes', 'shoe', 'Red running shoes', 1250, 'like-new', { 38: 1, 39: 1 }, 'Light and clean, worn only a few times.'],
  ['women', 'dress', 'Long red evening dress', 3400, 'like-new', { S: 1, M: 1 }, 'Full skirt that moves well. Sleeveless, fitted at the waist.'],
  ['men', 'bomber', 'Rust bomber jacket', 1950, 'new', { M: 2, L: 3, XL: 1 }, 'Light shell with a ribbed collar and a zip pocket on the sleeve.'],
  ['shoes', 'sneakers', 'Burgundy canvas sneakers', 1600, 'used', { 41: 1, 42: 1 }, 'Suede and canvas with a white sole. Cleaned, new laces.'],
  ['accessories', 'sunglasses', 'Round sunglasses, gold frame', 650, 'new', { 'One size': 4 }, 'Thin metal frame with green lenses.'],
  ['women', 'poncho', 'Cream knitted poncho', 1300, 'vintage', ONE, 'Open knit with a fringe. Sits well over a plain top.'],
  ['men', 'tee', 'Plain white T-shirt', 450, 'new', { S: 3, M: 5, L: 5, XL: 2 }, 'Soft cotton, regular fit.'],
  ['shoes', 'heels', 'Blue floral heels', 1700, 'like-new', { 37: 1 }, 'Pointed toe, high heel. Worn once.'],
  ['bags', 'backpack', 'Navy everyday backpack', 1550, 'new', { 'One size': 3 }, 'Padded back, front pocket, fits a laptop.'],
  ['women', 'trousers', 'Dusty pink wide trousers', 980, 'like-new', { M: 1, L: 1 }, 'Light fabric, elastic at the ankle, side pockets.'],
  ['men', 'leather', 'Black biker jacket', 4200, 'used', { M: 1 }, 'Zip front with wide lapels. Softened with wear.'],
  ['accessories', 'watch', 'Watch with a taupe strap', 2100, 'like-new', ONE, 'Plain white face, rose-gold case, leather strap.'],
  ['men', 'chinos', 'Khaki slim chinos', 890, 'used', { 30: 1, 32: 2, 34: 1 }, 'Cotton with a little stretch. Slim leg.'],
  ['accessories', 'cap', 'White mesh-back cap', 350, 'new', { 'One size': 6 }, 'Adjustable strap at the back.'],
  ['men', 'shirts', 'Cotton dress shirt', 750, 'new', { M: 2, L: 2, XL: 2 }, 'Comes in blue pattern, white or burgundy. Tell us the colour in the note.'],
];
for (const [n, [category, photo, title, price, condition, stock, text]] of samples.entries()) {
  const at = Date.now() - n * 9.3 * 3_600_000 - 1_200_000;
  const { id } = (await one<{ id: number }>('INSERT INTO items (pid, category, title, description, words, price, condition, demo, created_at, updated_at) VALUES (?,?,?,?,array_to_tsvector(?::text[]),?,?,1,?,?) RETURNING id', randomId(), category, title, text, itemWords(title, text), price, condition, Math.round(at), Math.round(at)))!;
  await setStock(id, stock);
  await addPhoto(id, await storePhoto(readFileSync(new URL(`./sample-photos/${photo}.jpg`, import.meta.url)), true), 0);
}
console.log(`${samples.length} samples added.`);
process.exit(0);
