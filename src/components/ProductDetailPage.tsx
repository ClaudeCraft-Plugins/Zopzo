import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Flag, ShoppingBag } from 'lucide-react';
import { Brand, OrderConfirmation, Product } from '../types';
import { formatINR } from '../data/mockData.js';
import {
  CrossBrandResult,
  fetchCrossBrandDiscovery,
  fetchProductById,
} from '../services/marketplaceService';
import { AtelierPlate } from './AtelierPlate';
import { BrandMark } from './BrandMark';
import { OrderRequestModal } from './OrderRequestModal';
import { ProductCard } from './ProductCard';
import { ReportListingModal } from './ReportListingModal';
import {
  BrandCardsSkeleton,
  ProductDetailSkeleton,
  ProductGridSkeleton,
} from './Skeletons';

interface ProductDetailPageProps {
  productId: string;
  initialProduct?: Product | null;
  onBackToDiscover: () => void;
  onSelectCategory: (category: string) => void;
  onOpenBrand: (brandSlug: string) => void;
  onSelectProduct: (product: Product) => void;
  onAddToBag: (product: Product, size: string, color: string) => void;
  onCatalogRefresh?: () => void;
}

export const ProductDetailPage: React.FC<ProductDetailPageProps> = ({
  productId,
  initialProduct = null,
  onBackToDiscover,
  onSelectCategory,
  onOpenBrand,
  onSelectProduct,
  onAddToBag,
  onCatalogRefresh,
}) => {
  const [product, setProduct] = useState<Product | null>(initialProduct);
  const [loadingProduct, setLoadingProduct] = useState<boolean>(!initialProduct);
  const [productError, setProductError] = useState<string | null>(null);

  const [crossBrand, setCrossBrand] = useState<CrossBrandResult>({
    similarOtherBrands: [],
    moreFromBrand: [],
    otherBrands: [],
  });
  const [loadingCrossBrand, setLoadingCrossBrand] = useState<boolean>(true);
  const [crossBrandError, setCrossBrandError] = useState<string | null>(null);

  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState(
    initialProduct?.sizes[0] ?? 'One Size'
  );
  const [selectedColor, setSelectedColor] = useState(
    initialProduct?.colors[0]?.name ?? ''
  );
  const [imgError, setImgError] = useState(false);
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [addedToBagFeedback, setAddedToBagFeedback] = useState(false);

  const loadDetailAndCrossBrand = async () => {
    setProductError(null);
    setCrossBrandError(null);
    setLoadingCrossBrand(true);

    try {
      let resolved = initialProduct;
      if (!resolved || resolved.id !== productId) {
        setLoadingProduct(true);
        resolved = await fetchProductById(productId);
        setProduct(resolved);
        setLoadingProduct(false);
      } else {
        setProduct(resolved);
        setLoadingProduct(false);
      }

      if (resolved) {
        setSelectedSize(resolved.sizes[0] ?? 'One Size');
        setSelectedColor(resolved.colors[0]?.name ?? '');
        setActiveSlideIdx(0);
        setImgError(false);
        setOrderModalOpen(false);

        const cross = await fetchCrossBrandDiscovery(resolved);
        setCrossBrand(cross);
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to load product details.';
      setProductError(message);
      setCrossBrandError(message);
      setLoadingProduct(false);
    } finally {
      setLoadingCrossBrand(false);
    }
  };

  useEffect(() => {
    void loadDetailAndCrossBrand();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId]);

  if (loadingProduct) {
    return (
      <div className="bg-[#FAF9F6]">
        <div className="border-b border-[#E5E2DC]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-3.5">
            <button
              type="button"
              onClick={onBackToDiscover}
              className="min-h-[40px] inline-flex items-center gap-2 text-[13px] font-medium text-[#5C5852] hover:text-[#1A1A1A]"
            >
              <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
              <span>Back to All Products</span>
            </button>
          </div>
        </div>
        <ProductDetailSkeleton />
      </div>
    );
  }

  if (productError || !product) {
    return (
      <section className="py-16 px-4 sm:px-6 lg:px-10 max-w-3xl mx-auto text-center">
        <h1 className="font-serif text-3xl text-[#1A1A1A] mb-3">
          {productError ? 'Unable to load garment' : 'Garment not found'}
        </h1>
        <p className="text-sm text-[#5C5852] mb-6">
          {productError ??
            'This piece may be unpublished or no longer available.'}
        </p>
        <div className="flex items-center justify-center gap-3">
          {productError && (
            <button
              type="button"
              onClick={() => void loadDetailAndCrossBrand()}
              className="min-h-[44px] px-6 py-2.5 bg-[#1A1A1A] text-[#FAF9F6] text-[13px] font-medium"
            >
              Retry
            </button>
          )}
          <button
            type="button"
            onClick={onBackToDiscover}
            className="min-h-[44px] px-6 py-2.5 border border-[#1A1A1A] text-[#1A1A1A] text-[13px] font-medium"
          >
            Browse All Products
          </button>
        </div>
      </section>
    );
  }

  const isOutOfStock = product.stockCount === 0;
  const activeSlide = product.gallery[activeSlideIdx] ?? product.gallery[0];
  const activeColorObj =
    product.colors.find((c) => c.name === selectedColor) ?? product.colors[0];

  const minSimilarPrice = product.price * 0.65;
  const maxSimilarPrice = product.price * 1.35;

  const handleRequestOrder = () => {
    if (isOutOfStock) return;
    setOrderModalOpen(true);
  };

  const handleOrderConfirmed = (confirmation: OrderConfirmation) => {
    setProduct((prev) =>
      prev ? { ...prev, stockCount: confirmation.remaining_stock } : prev
    );
    onCatalogRefresh?.();
  };

  const handleSaveToBag = () => {
    if (isOutOfStock) return;
    onAddToBag(product, selectedSize, selectedColor);
    setAddedToBagFeedback(true);
    setTimeout(() => setAddedToBagFeedback(false), 1800);
  };

  const renderSlideVisual = (
    slide: Product['gallery'][number] | undefined,
    isThumbnail = false
  ) => {
    if (!slide) {
      return (
        <AtelierPlate
          variant={product.plateVariant}
          colorHex={activeColorObj?.hex}
          sku={product.sku}
          title={product.name}
        />
      );
    }

    if (slide.type === 'photo' && slide.src && !imgError) {
      return (
        <img
          src={slide.src}
          alt={`${product.name} — ${slide.label}`}
          loading={isThumbnail ? 'lazy' : undefined}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className={`w-full h-full ${slide.cropClass ?? 'object-cover object-center'} ${
            isOutOfStock ? 'opacity-70 grayscale-[20%]' : ''
          }`}
        />
      );
    }

    if (slide.type === 'detail') {
      return (
        <div
          className={`w-full h-full bg-[#F3F0EA] flex flex-col justify-between ${
            isThumbnail ? 'p-2.5' : 'p-8 sm:p-10'
          }`}
        >
          <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.12em] text-[#5C5852]">
            <span>{isThumbnail ? 'Spec' : 'Textile & Dye Specification'}</span>
            {!isThumbnail && <span className="tabular-nums">{product.sku}</span>}
          </div>

          {!isThumbnail ? (
            <div className="space-y-5 my-auto">
              <div>
                <span className="block text-[11px] uppercase tracking-[0.12em] text-[#5C5852] mb-1">
                  Composition
                </span>
                <p className="font-serif text-xl text-[#1A1A1A] leading-snug">
                  {product.fabric}
                </p>
              </div>
              <div>
                <span className="block text-[11px] uppercase tracking-[0.12em] text-[#5C5852] mb-1">
                  Provenance
                </span>
                <p className="text-[14px] text-[#5C5852] leading-relaxed">
                  {product.fabricOrigin}
                </p>
              </div>
              <div>
                <span className="block text-[11px] uppercase tracking-[0.12em] text-[#5C5852] mb-2">
                  Atelier Swatches
                </span>
                <div className="flex flex-wrap items-center gap-3">
                  {product.colors.map((c) => (
                    <div key={c.name} className="flex items-center gap-2">
                      <span
                        className="w-5 h-5 border border-[#1A1A1A]/30 inline-block"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span className="text-[12px] text-[#1A1A1A]">{c.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="my-auto flex flex-col items-center gap-1.5">
              <div
                className="w-6 h-6 border border-[#1A1A1A]/30"
                style={{ backgroundColor: activeColorObj?.hex ?? '#EDE8DC' }}
              />
              <span className="text-[10px] text-[#5C5852] text-center">Weave</span>
            </div>
          )}

          {!isThumbnail && (
            <div className="pt-4 border-t border-[#E5E2DC] text-[12px] text-[#5C5852]">
              {product.brandName} · Small-Batch Archive
            </div>
          )}
        </div>
      );
    }

    return (
      <AtelierPlate
        variant={product.plateVariant}
        colorHex={activeColorObj?.hex}
        sku={product.sku}
        title={product.name}
      />
    );
  };

  return (
    <div className="bg-[#FAF9F6]">
      {/* Breadcrumb Bar */}
      <div className="border-b border-[#E5E2DC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToDiscover}
            className="min-h-[40px] inline-flex items-center gap-2 text-[13px] font-medium text-[#5C5852] hover:text-[#1A1A1A] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
            <span>Back to All Products</span>
          </button>

          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[12px] text-[#5C5852]">
            <button
              type="button"
              onClick={() => onOpenBrand(product.brandSlug)}
              className="hover:text-[#1A1A1A] hover:underline underline-offset-4"
            >
              {product.brandName}
            </button>
            <span aria-hidden="true">/</span>
            <button
              type="button"
              onClick={() => onSelectCategory(product.category)}
              className="hover:text-[#1A1A1A] hover:underline underline-offset-4"
            >
              {product.category}
            </button>
          </nav>
        </div>
      </div>

      {/* Main Product Section */}
      <section className="border-b border-[#E5E2DC] py-8 sm:py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-start">
            {/* Multi-Image 4:5 Portrait Gallery */}
            <div className="lg:col-span-6 space-y-3">
              <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#F3F0EA] border border-[#E5E2DC]">
                {renderSlideVisual(activeSlide, false)}
                {isOutOfStock && (
                  <div className="absolute top-4 left-4 bg-[#FAF9F6]/95 border border-[#E5E2DC] px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.1em] text-[#1A1A1A]">
                    Out of Stock
                  </div>
                )}
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                {product.gallery.map((slide, idx) => {
                  const isActive = idx === activeSlideIdx;
                  return (
                    <button
                      key={slide.id}
                      type="button"
                      onClick={() => setActiveSlideIdx(idx)}
                      aria-label={`View ${slide.label}`}
                      aria-pressed={isActive}
                      className={`text-left transition-all ${
                        isActive
                          ? 'ring-2 ring-[#1A1A1A] ring-offset-2 ring-offset-[#FAF9F6]'
                          : 'opacity-75 hover:opacity-100'
                      }`}
                    >
                      <div className="aspect-[4/5] w-full overflow-hidden bg-[#F3F0EA] border border-[#E5E2DC]">
                        {renderSlideVisual(slide, true)}
                      </div>
                      <span className="mt-1.5 block text-[11px] text-[#5C5852] truncate">
                        {slide.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Contiguous Purchase & Specification Module */}
            <div className="lg:col-span-6 lg:sticky lg:top-20">
              <div className="pb-6 border-b border-[#E5E2DC]">
                <div className="flex items-center justify-between gap-4 mb-3">
                  <button
                    type="button"
                    onClick={() => onOpenBrand(product.brandSlug)}
                    className="text-[12px] font-medium uppercase tracking-[0.14em] text-[#5C5852] hover:text-[#1A1A1A] underline decoration-[#E5E2DC] hover:decoration-[#1A1A1A] underline-offset-4 transition-colors"
                  >
                    {product.brandName}
                  </button>
                  <span className="text-[12px] text-[#5C5852] tabular-nums">
                    SKU {product.sku}
                  </span>
                </div>

                <h1
                  className="font-serif text-3xl sm:text-4xl font-normal text-[#1A1A1A] leading-tight mb-4"
                  style={{ textWrap: 'balance' }}
                >
                  {product.name}
                </h1>

                <div className="flex flex-wrap items-center gap-4">
                  <span className="text-2xl font-medium text-[#1A1A1A] tabular-nums">
                    {formatINR(product.price)}
                  </span>
                  <span aria-hidden="true" className="text-[#E5E2DC]">|</span>
                  {isOutOfStock ? (
                    <span className="text-[13px] font-medium text-[#8C6239]">
                      Out of Stock
                    </span>
                  ) : (
                    <span className="text-[13px] font-medium text-[#1A1A1A] tabular-nums">
                      In Stock ({product.stockCount} left)
                    </span>
                  )}
                </div>
              </div>

              {/* Selectors */}
              <div className="py-6 border-b border-[#E5E2DC] space-y-6">
                <div>
                  <span className="block text-[12px] uppercase tracking-[0.12em] text-[#5C5852] mb-2.5">
                    Color: <strong className="font-medium text-[#1A1A1A]">{selectedColor}</strong>
                  </span>
                  <div className="flex flex-wrap items-center gap-2.5">
                    {product.colors.map((c) => {
                      const active = selectedColor === c.name;
                      return (
                        <button
                          key={c.name}
                          type="button"
                          onClick={() => setSelectedColor(c.name)}
                          aria-label={`Color ${c.name}`}
                          aria-pressed={active}
                          className={`min-h-[40px] px-3 py-1.5 border inline-flex items-center gap-2 text-[12px] transition-colors ${
                            active
                              ? 'border-[#1A1A1A] bg-[#F3F0EA] text-[#1A1A1A] font-medium'
                              : 'border-[#E5E2DC] bg-[#FAF9F6] text-[#5C5852] hover:border-[#1A1A1A]'
                          }`}
                        >
                          <span
                            className="w-4 h-4 border border-[#1A1A1A]/25 shrink-0"
                            style={{ backgroundColor: c.hex }}
                          />
                          <span>{c.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="block text-[12px] uppercase tracking-[0.12em] text-[#5C5852] mb-2.5">
                    Select Size
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {product.sizes.map((size) => {
                      const active = selectedSize === size;
                      return (
                        <button
                          key={size}
                          type="button"
                          disabled={isOutOfStock}
                          onClick={() => setSelectedSize(size)}
                          aria-pressed={active}
                          className={`min-w-[48px] min-h-[44px] px-4 text-[13px] font-medium border transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                            active
                              ? 'bg-[#1A1A1A] text-[#FAF9F6] border-[#1A1A1A]'
                              : 'bg-[#FAF9F6] text-[#1A1A1A] border-[#E5E2DC] hover:border-[#1A1A1A]'
                          }`}
                        >
                          {size}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-3 pt-1">
                  <div className="flex flex-col sm:flex-row gap-3">
                    <button
                      type="button"
                      disabled={isOutOfStock}
                      onClick={handleRequestOrder}
                      className="flex-1 min-h-[48px] px-6 py-3.5 bg-[#1A1A1A] text-[#FAF9F6] text-[13px] font-medium tracking-[0.04em] hover:bg-[#333333] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {isOutOfStock ? 'Currently Out of Stock' : 'Request Order / Enquire'}
                    </button>

                    <button
                      type="button"
                      disabled={isOutOfStock}
                      onClick={handleSaveToBag}
                      className="min-h-[48px] px-5 py-3.5 border border-[#1A1A1A] text-[#1A1A1A] text-[13px] font-medium hover:bg-[#F3F0EA] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {addedToBagFeedback ? (
                        <>
                          <Check className="w-4 h-4" strokeWidth={1.75} />
                          <span>Saved to Bag</span>
                        </>
                      ) : (
                        <>
                          <ShoppingBag className="w-4 h-4" strokeWidth={1.5} />
                          <span>Save to Bag</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Detailed Description */}
              <div className="pt-6 space-y-5">
                <div>
                  <h2 className="text-[12px] uppercase tracking-[0.12em] text-[#5C5852] mb-2">
                    Overview
                  </h2>
                  <p className="text-[15px] leading-relaxed text-[#1A1A1A]">
                    {product.description}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 pt-4 border-t border-[#E5E2DC]">
                  <div>
                    <h3 className="text-[12px] uppercase tracking-[0.12em] text-[#5C5852] mb-1 font-sans font-medium">
                      Fabric &amp; Provenance
                    </h3>
                    <p className="text-[14px] text-[#1A1A1A] leading-relaxed">
                      {product.fabric} — {product.fabricOrigin}
                    </p>
                  </div>

                  <div>
                    <h3 className="text-[12px] uppercase tracking-[0.12em] text-[#5C5852] mb-1 font-sans font-medium">
                      Fit &amp; Proportion
                    </h3>
                    <p className="text-[14px] text-[#5C5852] leading-relaxed">
                      {product.fit}
                    </p>
                  </div>

                  <div>
                    <h3 className="text-[12px] uppercase tracking-[0.12em] text-[#5C5852] mb-1 font-sans font-medium">
                      Garment Care
                    </h3>
                    <p className="text-[14px] text-[#5C5852] leading-relaxed">
                      {product.care}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CORE FEATURE: Live Cross-Brand Discovery Section (brand_id != current_brand_id) */}
      <section className="border-b border-[#E5E2DC] py-12 sm:py-16 bg-[#F3F0EA]/45">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 space-y-14">
          {crossBrandError && (
            <div className="border border-[#E5E2DC] bg-[#FAF9F6] p-5 flex items-center justify-between gap-4">
              <p className="text-sm text-[#5C5852]">{crossBrandError}</p>
              <button
                type="button"
                onClick={() => void loadDetailAndCrossBrand()}
                className="min-h-[40px] px-4 py-2 bg-[#1A1A1A] text-[#FAF9F6] text-xs font-medium shrink-0"
              >
                Retry
              </button>
            </div>
          )}

          {/* 1. Similar Products from Other Independent Brands */}
          <div>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-7">
              <div>
                <p className="text-[12px] tracking-[0.14em] uppercase text-[#5C5852] mb-1.5">
                  Cross-Brand Discovery · {product.category}
                </p>
                <h2 className="font-serif text-2xl sm:text-3xl font-normal text-[#1A1A1A]">
                  Similar Products from Other Independent Brands
                </h2>
              </div>
              <span className="text-[12px] text-[#5C5852] tabular-nums">
                Within ±35% ({formatINR(Math.round(minSimilarPrice))}–
                {formatINR(Math.round(maxSimilarPrice))})
              </span>
            </div>

            {loadingCrossBrand ? (
              <ProductGridSkeleton count={4} columns={4} />
            ) : crossBrand.similarOtherBrands.length > 0 ? (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-8 sm:gap-x-6">
                {crossBrand.similarOtherBrands.map((item) => (
                  <ProductCard
                    key={item.id}
                    product={item}
                    onSelect={onSelectProduct}
                  />
                ))}
              </div>
            ) : (
              <div className="border border-[#E5E2DC] bg-[#FAF9F6] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <p className="text-[14px] text-[#5C5852]">
                  No other studios currently list a {product.category.toLowerCase()} piece
                  within ±35% of this price point.
                </p>
                <button
                  type="button"
                  onClick={() => onSelectCategory(product.category)}
                  className="min-h-[40px] px-4 py-2 border border-[#1A1A1A] text-[12px] font-medium text-[#1A1A1A] hover:bg-[#1A1A1A] hover:text-[#FAF9F6] transition-colors whitespace-nowrap shrink-0"
                >
                  Browse All {product.category}
                </button>
              </div>
            )}
          </div>

          {/* 2. More from Current Brand */}
          <div className="pt-10 border-t border-[#E5E2DC]">
            <div className="flex items-end justify-between gap-4 mb-7">
              <div>
                <p className="text-[12px] tracking-[0.14em] uppercase text-[#5C5852] mb-1.5">
                  Studio Archive
                </p>
                <h2 className="font-serif text-2xl sm:text-3xl font-normal text-[#1A1A1A]">
                  More from {product.brandName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onOpenBrand(product.brandSlug)}
                className="min-h-[44px] inline-flex items-center gap-1.5 text-[13px] font-medium text-[#1A1A1A] hover:text-[#5C5852] whitespace-nowrap shrink-0"
              >
                <span>Visit Storefront</span>
                <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
              </button>
            </div>

            {loadingCrossBrand ? (
              <ProductGridSkeleton count={4} columns={4} />
            ) : crossBrand.moreFromBrand.length > 0 ? (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-8 sm:gap-x-6">
                {crossBrand.moreFromBrand.map((item) => (
                  <ProductCard
                    key={item.id}
                    product={item}
                    onSelect={onSelectProduct}
                  />
                ))}
              </div>
            ) : (
              <p className="text-sm text-[#5C5852]">
                No additional pieces published by {product.brandName} yet.
              </p>
            )}
          </div>

          {/* 3. Discover Other Independent Brands */}
          <div className="pt-10 border-t border-[#E5E2DC]">
            <div className="mb-7">
              <p className="text-[12px] tracking-[0.14em] uppercase text-[#5C5852] mb-1.5">
                Regional Ateliers
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl font-normal text-[#1A1A1A]">
                Discover Other Independent Brands
              </h2>
            </div>

            {loadingCrossBrand ? (
              <BrandCardsSkeleton count={3} />
            ) : crossBrand.otherBrands.length > 0 ? (
              <div className="flex md:grid md:grid-cols-3 gap-4 sm:gap-6 overflow-x-auto md:overflow-visible snap-x snap-mandatory no-scrollbar pb-2 md:pb-0">
                {crossBrand.otherBrands.map((brand: Brand) => (
                  <article
                    key={brand.id}
                    className="min-w-[260px] md:min-w-0 snap-start border border-[#E5E2DC] bg-[#FAF9F6] p-6 flex flex-col justify-between hover:border-[#1A1A1A] transition-colors"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-4 mb-4">
                        <BrandMark
                          brandId={brand.id}
                          logoUrl={brand.logoUrl}
                          brandName={brand.name}
                          className="w-10 h-10 shrink-0"
                        />
                        <span className="text-[12px] text-[#5C5852]">{brand.origin}</span>
                      </div>
                      <h3 className="font-serif text-xl font-medium text-[#1A1A1A] mb-1.5">
                        {brand.name}
                      </h3>
                      <p className="text-[13px] text-[#5C5852] leading-relaxed mb-5">
                        {brand.tagline}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenBrand(brand.slug)}
                      className="min-h-[44px] pt-3 border-t border-[#E5E2DC] flex items-center justify-between text-[13px] font-medium text-[#1A1A1A] hover:text-[#5C5852]"
                    >
                      <span>Explore {brand.name}</span>
                      <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                    </button>
                  </article>
                ))}
              </div>
            ) : (
              <p className="text-sm text-[#5C5852]">
                Additional independent studios will appear here as they are approved.
              </p>
            )}
          </div>

          {/* Subtle Report Listing Footer Trigger */}
          <div className="pt-8 border-t border-[#E5E2DC] flex items-center justify-between gap-4">
            <span className="text-[12px] text-[#5C5852]">
              Notice an authenticity, sizing, or policy concern?
            </span>
            <button
              type="button"
              onClick={() => setReportModalOpen(true)}
              className="min-h-[36px] inline-flex items-center gap-1.5 text-[12px] text-[#5C5852] hover:text-[#1A1A1A] underline decoration-[#E5E2DC] hover:decoration-[#1A1A1A] underline-offset-4 transition-colors shrink-0"
            >
              <Flag className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>Report this listing</span>
            </button>
          </div>
        </div>
      </section>

      {orderModalOpen && (
        <OrderRequestModal
          open={orderModalOpen}
          product={product}
          selectedSize={selectedSize}
          selectedColor={selectedColor}
          onClose={() => setOrderModalOpen(false)}
          onOrderConfirmed={handleOrderConfirmed}
        />
      )}

      {reportModalOpen && (
        <ReportListingModal
          productId={product.id}
          productName={product.name}
          brandName={product.brandName}
          onClose={() => setReportModalOpen(false)}
        />
      )}
    </div>
  );
};
