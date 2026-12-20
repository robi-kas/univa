'use client'

import { useMemo, useState } from 'react'
import useSWR from 'swr'
import { ArrowDownUp, ArrowRight, Check, ChevronDown, Clock3, Heart, MapPin, Menu, Plus, Search, Shirt, X } from 'lucide-react'

type Listing = {
  id: string
  title: string
  price: number
  location: string
  category: string
  imageUrl: string
  size: string
  condition: string
  createdAt: string
}

const categories = ['All clothing', 'Women', 'Men', 'Shoes', 'Bags', 'Accessories']
const fetcher = async (url: string): Promise<Listing[]> => {
  const response = await fetch(url, { cache: 'no-store' })
  if (!response.ok) throw new Error('Could not load listings')
  return response.json()
}
const money = new Intl.NumberFormat('en-ET', { maximumFractionDigits: 0 })

export default function HomePage() {
  const { data: listings = [], error, isLoading, mutate } = useSWR<Listing[]>('/api/listings', fetcher)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All clothing')
  const [sort, setSort] = useState('Most recent')
  const [saved, setSaved] = useState<string[]>([])
  const [isPostOpen, setIsPostOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [posted, setPosted] = useState(false)

  const filtered = useMemo(() => {
    const result = listings.filter((item) => {
      const matchesQuery = `${item.title} ${item.category} ${item.location} ${item.size}`.toLowerCase().includes(query.toLowerCase())
      return matchesQuery && (category === 'All clothing' || item.category === category)
    })
    if (sort === 'Price: low to high') result.sort((a, b) => a.price - b.price)
    if (sort === 'Price: high to low') result.sort((a, b) => b.price - a.price)
    return result
  }, [listings, query, category, sort])

  async function createListing(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    setIsSaving(true)
    setFormError('')
    const formData = new FormData(event.currentTarget)
    const payload = Object.fromEntries(formData.entries())
    try {
      const response = await fetch('/api/listings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not post this item.')
      await mutate((current) => [result, ...(current ?? [])], { revalidate: false })
      setPosted(true)
      form.reset()
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Could not post this item.')
    } finally {
      setIsSaving(false)
    }
  }

  function closePostForm() {
    setIsPostOpen(false)
    setFormError('')
    setPosted(false)
  }

  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="site-header">
        <div className="header-inner">
          <a className="brand" href="#top" aria-label="Medeb clothing home"><span className="brand-mark"><Shirt size={17} /></span><span>medeb<span className="brand-period">.</span></span></a>
          <nav className="main-nav" aria-label="Main navigation"><a className="active" href="#shop">Shop</a><a href="#categories">Categories</a><a href="#about">About</a></nav>
          <div className="header-actions"><button className="language-button" onClick={() => document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth' })}>ETB <ChevronDown size={14} /></button><button className="sell-button" onClick={() => setIsPostOpen(true)}><Plus size={17} /><span>Post an item</span></button><button className="mobile-menu" aria-label="Browse clothing categories" onClick={() => document.getElementById('categories')?.scrollIntoView({ behavior: 'smooth' })}><Menu /></button></div>
        </div>
      </header>

      <section className="hero" id="top">
        <div className="hero-copy"><p className="eyebrow"><span className="eyebrow-dot" /> THOUGHTFULLY FOUND, LOCALLY WORN</p><h1 className="font-serif">Wear your<br /><span>own kind of story.</span></h1><p className="hero-description">A neighborhood wardrobe, made by the people around you.<br className="desktop-break" /> Find a new favorite or give yours another life.</p>
          <form className="search-bar" onSubmit={(event) => { event.preventDefault(); document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth' }) }}><Search size={20} aria-hidden="true" /><input aria-label="Search clothing" placeholder="Try ‘linen shirt’ or ‘size 38’" value={query} onChange={(event) => setQuery(event.target.value)} /><button type="submit">Find a fit</button></form>
          <div className="popular-searches"><span>Browse:</span>{['Women', 'Men', 'Shoes', 'Bags'].map((item) => <button key={item} onClick={() => { setCategory(item); document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth' }) }}>{item}</button>)}</div>
        </div>
        <div className="hero-art" role="img" aria-label="A curated look at contemporary clothing"><div className="art-image fashion-art" /><div className="art-stamp"><span>wear</span><small>PRE-LOVED<br />WITH CARE</small></div><div className="art-caption"><span className="caption-line" /> Good clothes go around</div></div>
      </section>

      <section className="category-section" id="categories"><div className="section-heading"><div><p className="eyebrow muted-eyebrow">A GOOD PLACE TO START</p><h2 className="font-serif">Find your next favorite.</h2></div><a className="text-link" href="#shop">Shop everything <ArrowRight size={16} /></a></div><div className="category-grid fashion-category-grid">{categories.slice(1).map((name) => <button className={`category-tile ${category === name ? 'selected' : ''}`} key={name} onClick={() => { setCategory(category === name ? 'All clothing' : name); document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth' }) }}><span className="category-icon"><Shirt size={20} strokeWidth={1.8} /></span><span className="category-name">{name}</span><span className="category-count">Explore collection</span></button>)}</div></section>

      <section className="listings-section" id="shop"><div className="section-heading listings-heading"><div><p className="eyebrow muted-eyebrow">FRESH FROM YOUR COMMUNITY</p><h2 className="font-serif">{category === 'All clothing' ? 'Pieces with another chapter' : `${category} to love again`}</h2></div><div className="listing-controls"><label className="sort-select"><ArrowDownUp size={15} /><select aria-label="Sort clothing" value={sort} onChange={(event) => setSort(event.target.value)}><option>Most recent</option><option>Price: low to high</option><option>Price: high to low</option></select></label><button className="text-link desktop-link see-all" onClick={() => setCategory('All clothing')}>See all <ArrowRight size={16} /></button></div></div>
        {isLoading ? <div className="empty-state" role="status">Finding good pieces…</div> : error ? <div className="empty-state" role="alert"><h3>Couldn&apos;t load the wardrobe</h3><p>Please refresh and try again.</p></div> : filtered.length ? <div className="listing-grid">{filtered.map((item) => <article className="listing-card" key={item.id}><div className="listing-photo-wrap"><img className="listing-photo" src={item.imageUrl} alt={item.title} /><span className="photo-category">{item.category}</span><button className={`save-button ${saved.includes(item.id) ? 'is-saved' : ''}`} onClick={() => setSaved((current) => current.includes(item.id) ? current.filter((id) => id !== item.id) : [...current, item.id])} aria-label={saved.includes(item.id) ? `Remove ${item.title} from saved items` : `Save ${item.title}`} aria-pressed={saved.includes(item.id)}><Heart size={18} fill={saved.includes(item.id) ? 'currentColor' : 'none'} /></button></div><div className="listing-info"><h3>{item.title}</h3><p className="listing-price">ETB {money.format(item.price)}</p><div className="listing-meta"><span><span className="meta-label">Size</span> {item.size}</span><span><Clock3 size={13} />{new Date(item.createdAt).toLocaleDateString('en', { month: 'short', day: 'numeric' })}</span></div><p className="listing-location"><MapPin size={13} />{item.location} <span>·</span> {item.condition}</p></div></article>)}</div> : <div className="empty-state"><Search size={24} /><h3>No pieces found</h3><p>Try another search or explore all clothing.</p><button onClick={() => { setQuery(''); setCategory('All clothing') }}>Clear filters</button></div>}
      </section>

      <section className="safety-strip" id="about"><div className="safety-icon"><Check size={22} /></div><div><strong>Better finds, better fashion.</strong><p>Buy pre-loved, meet locally, and give great clothes a longer life.</p></div><a href="#shop">Explore the wardrobe <ArrowRight size={15} /></a></section>
      <footer className="footer"><a className="brand footer-brand" href="#top"><span className="brand-mark"><Shirt size={14} /></span><span>medeb<span className="brand-period">.</span></span></a><span>Clothes worth passing on.</span><span className="footer-location">Addis Ababa, Ethiopia</span></footer>

      {isPostOpen && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closePostForm() }}><section className="post-modal" role="dialog" aria-modal="true" aria-labelledby="post-title"><div className="modal-heading"><div><p className="eyebrow muted-eyebrow">GIVE IT ANOTHER CHAPTER</p><h2 id="post-title" className="font-serif">Post a clothing item</h2></div><button className="modal-close" onClick={closePostForm} aria-label="Close form"><X size={19} /></button></div>{posted ? <div className="post-success" role="status"><span className="success-icon"><Check size={20} /></span><h3>Your item is up for grabs.</h3><p>It has been added to the community wardrobe.</p><button className="submit-listing" onClick={closePostForm}>See the wardrobe</button></div> : <form className="post-form" onSubmit={createListing}><label>Item name<input name="title" required minLength={3} maxLength={100} placeholder="e.g. Blue linen shirt" /></label><div className="form-row"><label>Price in ETB<input name="price" type="number" required min="1" max="10000000" step="1" placeholder="1200" /></label><label>Size<input name="size" required maxLength={20} placeholder="M, 38, One size" /></label></div><div className="form-row"><label>Category<select name="category" defaultValue="Women" required>{categories.slice(1).map((item) => <option key={item}>{item}</option>)}</select></label><label>Condition<select name="condition" defaultValue="Pre-loved" required><option>Like new</option><option>Pre-loved</option><option>Vintage</option></select></label></div><label>Your area<input name="location" required minLength={2} maxLength={80} placeholder="Bole, Addis Ababa" /></label><label>Photo URL <span className="field-optional">(optional)</span><input name="imageUrl" type="url" maxLength={500} placeholder="https://…" /></label><label>Description <span className="field-optional">(optional)</span><textarea name="description" maxLength={500} rows={3} placeholder="Share a little about the fit, fabric, or story." /></label>{formError && <p className="form-error" role="alert">{formError}</p>}<button className="submit-listing" type="submit" disabled={isSaving}>{isSaving ? 'Posting…' : 'Post item'}</button><p className="form-note">Please only post clothing you have the right to sell.</p></form>}</section></div>}
    </main>
  )
}
