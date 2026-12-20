import { randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { NextResponse } from 'next/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type ListingRow = {
  id: string
  title: string
  price: number
  location: string
  category: string
  imageUrl: string
  size: string
  condition: string
  description: string
  createdAt: string
}

const globalForListings = globalThis as typeof globalThis & { medebDb?: DatabaseSync }

function getDatabase() {
  if (globalForListings.medebDb) return globalForListings.medebDb
  const db = new DatabaseSync('/tmp/medeb-clothing.sqlite')
  db.exec('PRAGMA busy_timeout = 5000')
  db.exec(`CREATE TABLE IF NOT EXISTS clothing_listings (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL CHECK(length(title) BETWEEN 3 AND 100),
    price INTEGER NOT NULL CHECK(price > 0 AND price <= 10000000),
    location TEXT NOT NULL CHECK(length(location) BETWEEN 2 AND 80),
    category TEXT NOT NULL CHECK(category IN ('Women', 'Men', 'Shoes', 'Bags', 'Accessories')),
    image_url TEXT NOT NULL,
    size TEXT NOT NULL CHECK(length(size) BETWEEN 1 AND 20),
    condition TEXT NOT NULL CHECK(condition IN ('Like new', 'Pre-loved', 'Vintage')),
    description TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`)
  const count = db.prepare('SELECT COUNT(*) AS count FROM clothing_listings').get() as { count: number }
  if (count.count === 0) {
    const insert = db.prepare('INSERT INTO clothing_listings (id, title, price, location, category, image_url, size, condition, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    db.exec('BEGIN')
    try {
      insert.run('seed-linen-shirt', 'Relaxed linen shirt in soft blue', 1450, 'Bole, Addis Ababa', 'Women', 'https://images.unsplash.com/photo-1598554747436-c9293d6a588f?auto=format&fit=crop&w=900&q=85', 'M', 'Like new', 'Lightweight linen, easy to wear all year.')
      insert.run('seed-denim-jacket', 'Classic denim jacket', 2200, 'Kazanchis, Addis Ababa', 'Men', 'https://images.unsplash.com/photo-1543076447-215ad9ba6923?auto=format&fit=crop&w=900&q=85', 'L', 'Pre-loved', 'A well-loved staple with plenty of life left.')
      insert.run('seed-leather-bag', 'Everyday leather shoulder bag', 1800, 'Piazza, Addis Ababa', 'Bags', 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=900&q=85', 'One size', 'Vintage', 'Structured shape with a comfortable shoulder strap.')
      insert.run('seed-sneakers', 'White low-top sneakers', 1250, 'Megenagna, Addis Ababa', 'Shoes', 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=85', '38', 'Like new', 'Clean pair, worn only a few times.')
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }
  globalForListings.medebDb = db
  return db
}

function getListings(): ListingRow[] {
  return getDatabase().prepare(`SELECT id, title, price, location, category, image_url AS imageUrl, size, condition, description, created_at AS createdAt FROM clothing_listings ORDER BY created_at DESC`).all() as ListingRow[]
}

export async function GET() {
  return NextResponse.json(getListings(), { headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get('content-length') ?? 0)
  if (contentLength > 10000) {
    return NextResponse.json({ error: 'This listing is too large.' }, { status: 413 })
  }
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Please submit valid listing details.' }, { status: 400 })
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ error: 'Please submit valid listing details.' }, { status: 400 })
  }

  const input = body as Record<string, unknown>
  const title = typeof input.title === 'string' ? input.title.trim() : ''
  const location = typeof input.location === 'string' ? input.location.trim() : ''
  const size = typeof input.size === 'string' ? input.size.trim() : ''
  const category = input.category
  const condition = input.condition
  const description = typeof input.description === 'string' ? input.description.trim() : ''
  const price = typeof input.price === 'string' || typeof input.price === 'number' ? Number(input.price) : Number.NaN
  let imageUrl = typeof input.imageUrl === 'string' ? input.imageUrl.trim() : ''

  if (title.length < 3 || title.length > 100 || location.length < 2 || location.length > 80 || size.length < 1 || size.length > 20 || description.length > 500 || imageUrl.length > 500 || !Number.isSafeInteger(price) || price < 1 || price > 10000000) {
    return NextResponse.json({ error: 'Check the item name, price, size, area, and description.' }, { status: 400 })
  }
  if (typeof category !== 'string' || !['Women', 'Men', 'Shoes', 'Bags', 'Accessories'].includes(category) || typeof condition !== 'string' || !['Like new', 'Pre-loved', 'Vintage'].includes(condition)) {
    return NextResponse.json({ error: 'Choose a valid clothing category and condition.' }, { status: 400 })
  }
  if (imageUrl) {
    try {
      const parsed = new URL(imageUrl)
      if (parsed.protocol !== 'https:') throw new Error('Invalid protocol')
      imageUrl = parsed.toString()
    } catch {
      return NextResponse.json({ error: 'Photo links must use HTTPS.' }, { status: 400 })
    }
  } else {
    imageUrl = 'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=900&q=85'
  }

  const id = randomUUID()
  const db = getDatabase()
  db.prepare('INSERT INTO clothing_listings (id, title, price, location, category, image_url, size, condition, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(id, title, price, location, category, imageUrl, size, condition, description)
  const listing = db.prepare('SELECT id, title, price, location, category, image_url AS imageUrl, size, condition, description, created_at AS createdAt FROM clothing_listings WHERE id = ?').get(id) as ListingRow
  return NextResponse.json(listing, { status: 201, headers: { 'Cache-Control': 'no-store' } })
}
