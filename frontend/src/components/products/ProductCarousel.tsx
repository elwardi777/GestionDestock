import React, { useRef } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { Skeleton } from '@mui/material'
import { Swiper, SwiperSlide } from 'swiper/react'
import { Autoplay, FreeMode } from 'swiper/modules'
import type { Swiper as SwiperType } from 'swiper'
import 'swiper/css'
import 'swiper/css/free-mode'
import { Product } from '../../types'
import ProductCard from '../cards/ProductCard'

interface Props {
  title: string
  description?: string
  products: Product[]
  seeAllPath?: string
  isLoading?: boolean
  discountPercent?: number
  continuousAutoplay?: boolean
}

const ProductCarousel: React.FC<Props> = ({
  title,
  description,
  products,
  seeAllPath = '/produits',
  isLoading = false,
  discountPercent,
  continuousAutoplay = false,
}) => {
  const ref = useRef<HTMLDivElement>(null)
  const swiperRef = useRef<SwiperType | null>(null)

  if (!isLoading && products.length === 0) return null

  return (
    <section className="sf-section">
      <div className="section-heading">
        <div>
          <h2>{title}</h2>
          {description && <p>{description}</p>}
        </div>
        <div className="section-actions">
          <Link to={seeAllPath} className="see-all">
            Tout voir <ArrowRight size={13} />
          </Link>
        </div>
      </div>

      {continuousAutoplay && !isLoading ? (
        <div
          onMouseEnter={() => swiperRef.current?.autoplay?.stop()}
          onMouseLeave={() => swiperRef.current?.autoplay?.start()}
        >
          <Swiper
            className="sf-product-carousel sf-product-carousel--continuous"
            modules={[Autoplay, FreeMode]}
            slidesPerView="auto"
            spaceBetween={20}
            loop={products.length > 1}
            speed={5000}
            freeMode={{ enabled: true, momentum: true, momentumRatio: 0.65 }}
            autoplay={{
              delay: 0,
              disableOnInteraction: false,
              pauseOnMouseEnter: true,
            }}
            grabCursor={true}
            touchStartPreventDefault={false}
            onSwiper={(swiper) => {
              swiperRef.current = swiper
            }}
          >
            {products.map((product) => (
              <SwiperSlide key={product.id} className="sf-carousel-slide">
                <ProductCard product={product} discountPercent={discountPercent} />
              </SwiperSlide>
            ))}
          </Swiper>
        </div>
      ) : (
        <div className="sf-product-carousel" ref={ref}>
          {isLoading
            ? Array.from({ length: 6 }).map((_, i) => (
                <div key={i}>
                  <Skeleton variant="rounded" height={290} sx={{ borderRadius: 1.5 }} />
                </div>
              ))
            : products.map((product) => (
                <ProductCard key={product.id} product={product} discountPercent={discountPercent} />
              ))}
        </div>
      )}
    </section>
  )
}

export default ProductCarousel
