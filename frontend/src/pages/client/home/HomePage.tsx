import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Leaf, ShieldCheck, Sprout, Truck } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { API_URL, productsApi, categoriesApi, promotionsApi } from '../../../services/api'
import { Product } from '../../../types'
import ProductCarousel from '../../../components/products/ProductCarousel'
import { RevealOnScroll } from '../../../components/common/Motion'

const STORE_CATEGORY_ASSETS: Record<string, string> = {
  legumes: '/store-assets/legumes-removebg-preview.png',
  fruits: '/store-assets/fruits-removebg-preview.png',
  'fruits-exotiques': '/store-assets/exotiques-removebg-preview.png',
  herbes: '/store-assets/herbes-removebg-preview.png',
  'paniers-prets': '/store-assets/paniers-removebg-preview.png',
}

const HERO_VIDEO_SRC = encodeURI('/Fresh_vegetables_floating_above_\u2026_e3e61664.mp4')

const HomePage: React.FC = () => {
  const { data: categoriesData } = useQuery({
    queryKey: ['public-categories'],
    queryFn: () => categoriesApi.list().then((r) => r.data),
  })

  const { data: productsData, isLoading: prodsLoading } = useQuery({
    queryKey: ['public-products-all-home'],
    queryFn: () => productsApi.listPublic({ limit: 50 }).then((r) => r.data),
  })

  const { data: activePromos } = useQuery({
    queryKey: ['public-active-promos'],
    queryFn: () => promotionsApi.activePublic().then((r) => r.data),
  })

  const allProducts: Product[] = productsData?.products || []
  const categories = categoriesData || []

  const getProductsByCatSlug = (slug: string) => {
    const cat = categories.find((c: any) => c.slug === slug)
    if (!cat) return []
    return allProducts.filter((p) => p.category_id === cat.id)
  }

  const topPromo = (activePromos || [])[0]
  const promoDiscount = topPromo?.type === 'percentage' ? Number(topPromo.value) : undefined

  return (
    <main className="sf-root dfl-fade-in">
      {/* Full-Screen Cinematic Video Hero */}
      <section
        className="hero-cinematic"
        aria-label="Présentation DFL Fresh"
      >
        <video
          className="hero-cinematic-video"
          src={HERO_VIDEO_SRC}
          poster="/store-assets/seasonal.png"
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
        />

        {/* Dark Emerald Gradient Overlay & Light Effects */}
        <div className="hero-cinematic-overlay" aria-hidden="true" />
        <div className="hero-cinematic-glow" aria-hidden="true" />

        {/* Floating Leaves & Particles with Parallax */}
        <div className="hero-cinematic-particles" aria-hidden="true">
          <span className="hero-particle hero-particle-1" />
          <span className="hero-particle hero-particle-2" />
          <span className="hero-particle hero-particle-3" />
          <span className="hero-particle hero-particle-4" />
          <span className="hero-leaf hero-leaf-1"><Leaf size={26} /></span>
          <span className="hero-leaf hero-leaf-2"><Leaf size={18} /></span>
          <span className="hero-leaf hero-leaf-3"><Leaf size={22} /></span>
        </div>

        <div className="shell hero-cinematic-inner">
          <div className="hero-cinematic-content" style={{ transform: 'translateY(-30px)' }}>
            <p className="hero-cinematic-eyebrow dfl-stagger-1">
              <Leaf size={13} />
              Du marché à votre table
            </p>
            <h1 className="hero-cinematic-title dfl-stagger-2">
              La fraîcheur, <span>cultivée avec amour.</span>
            </h1>
            <p className="hero-cinematic-copy dfl-stagger-3">
              Découvrez des produits frais et de saison, soigneusement sélectionnés pour vous.
            </p>
            <div className="hero-cinematic-actions dfl-stagger-4">
              <Link to="/produits" className="hero-cinematic-cta">
                Faire mon marché <ArrowRight size={16} />
              </Link>
              <Link to="/produits" className="hero-cinematic-cta-secondary">
                Découvrir nos produits
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className="shell">

      {/* Service Strip */}
      <div className="service-strip">
        <div className="service-item">
          <Truck size={20} strokeWidth={1.6} />
          <span>La fraîcheur, livrée chez vous</span>
        </div>
        <div className="service-item">
          <Sprout size={20} strokeWidth={1.6} />
          <span>Des produits soigneusement sélectionnés</span>
        </div>
        <div className="service-item">
          <Leaf size={20} strokeWidth={1.6} />
          <span>Le meilleur de chaque saison</span>
        </div>
        <div className="service-item">
          <ShieldCheck size={20} strokeWidth={1.6} />
          <span>Votre satisfaction, notre priorité</span>
        </div>
      </div>

      {/* Categories Grid with uploaded .webp photos */}
      <section className="sf-section">
        <div className="section-heading">
          <div>
            <h2>À chaque envie, son rayon</h2>
            <p>Le meilleur du frais commence ici.</p>
          </div>
          <Link to="/produits" className="see-all">
            Tous les rayons <ArrowRight size={13} />
          </Link>
        </div>
        <div className="category-grid">
          {categories.map((category: any) => (
            <Link
              to={`/produits?category=${category.slug}`}
              className="category-card"
              key={category.id}
            >
              <div className="category-picture">
                <img
                  src={
                    STORE_CATEGORY_ASSETS[category.slug] ||
                    (category.image_url
                      ? `${API_URL}${category.image_url}`
                      : '/store-assets/frais-removebg-preview.png')
                  }
                  alt={category.name}
                  loading="lazy"
                />
              </div>
              <h3>{category.name}</h3>
            </Link>
          ))}
        </div>
      </section>

      {/* Carousel 1: La sélection du moment */}
      <ProductCarousel
        title="La sélection du moment"
        description="De belles découvertes pour votre panier."
        products={allProducts.slice(0, 12)}
        isLoading={prodsLoading}
        seeAllPath="/produits"
        discountPercent={promoDiscount}
        continuousAutoplay
      />

      {/* Season Band with transparent paniers asset */}
      <RevealOnScroll>
        <section className="season-band">
          <div>
            <p className="eyebrow">La fraîcheur à partager</p>
            <h2>Un panier. Plein d’envies.</h2>
            <p>
              Des fruits et légumes réunis pour le plaisir de cuisiner, de découvrir et de partager.
            </p>
            <Link to="/produits?category=paniers-prets" className="see-all">
              Découvrir nos paniers <ArrowRight size={15} />
            </Link>
          </div>
          <img src="/store-assets/paniers-removebg-preview.png" alt="Panier de fruits et légumes" loading="lazy" />
        </section>
      </RevealOnScroll>

      {/* Carousel 2: Fruits & Légumes */}
      <ProductCarousel
        title="Vos favoris du marché"
        products={[...getProductsByCatSlug('fruits'), ...getProductsByCatSlug('legumes')]}
        isLoading={prodsLoading}
        seeAllPath="/produits?category=fruits"
        continuousAutoplay
      />

      {/* Why DFL Fresh */}
      <RevealOnScroll delayMs={60}>
        <section className="sf-section">
        <div className="section-heading">
          <h2>Le frais, en toute confiance</h2>
        </div>
        <div className="why-grid">
          <div>
            <Sprout size={28} color="#238b32" />
            <h3>Le goût de la saison</h3>
            <p>
              Des produits qui suivent le rythme des saisons, pour retrouver le vrai goût des bonnes choses.
            </p>
          </div>
          <div>
            <Leaf size={28} color="#238b32" />
            <h3>Une sélection soignée</h3>
            <p>
              La qualité et la fraîcheur au cœur de chaque choix, du marché jusqu’à votre table.
            </p>
          </div>
          <div>
            <ShieldCheck size={28} color="#238b32" />
            <h3>Le plaisir, simplement</h3>
            <p>
              Vos essentiels et vos nouvelles envies réunis au même endroit, pour un quotidien plus savoureux.
            </p>
          </div>
        </div>
        </section>
      </RevealOnScroll>
      </div>
    </main>
  )
}

export default HomePage
