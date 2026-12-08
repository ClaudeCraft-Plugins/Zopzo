import React, { useMemo, useState } from 'react';
import { ArrowRight, Search, SlidersHorizontal, X } from 'lucide-react';
import { Brand, PriceRangeKey, Product, SortOption } from '../types';
import { BrandMark } from './BrandMark';
import { ProductCard } from './ProductCard';
import { BrandCardsSkeleton, ProductGridSkeleton } from './Skeletons';

interface HomeViewProps {
  brands: Brand[];
  products: Product[];
  categories: string[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onExploreCollections: () => void;
  onSelectCategory: (category: string) => void;
  onSelectBrand: (brandSlug: string) => void;
  onSelectProduct: (product: Product) => void;
}

const QUICK_PRICE_FILTERS: { key: PriceRangeKey; label: string }[] = [
  { key: 'all', label: 'All Prices' },
  { key: 'under-1500', label: 'Under ₹1,500' },
  { key: '1500-3500', label: '₹1,500–₹3,500' },
  { key: '3500-6000', label: '₹3,500–₹6,000' },
  { key: 'above-6000', label: 'Above ₹6,000' },
];

export const HomeView: React.FC<HomeViewProps> = ({
  brands,
  products,
  categories,
  loading,
  error,
  onRetry,
  onExploreCollections,
  onSelectBrand,
  onSelectProduct,
}) => {
  const [homeSearch, setHomeSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [activePrice, setActivePrice] = useState<PriceRangeKey>('all');
  const [sortBy, setSortBy] = useState<SortOption>('newest');

  const categoryList = useMemo(
    () => (categories.includes('All') ? categories : ['All', ...categories]),
    [categories]
  );

  const getCategoryCount = (cat: string) => {
    if (cat === 'All') return products.length;
    return products.filter((p) => p.category === cat).length;
  };

  const filteredProducts = useMemo(() => {
    const q = homeSearch.trim().toLowerCase();

    const matches = products.filter((product) => {
      if (activeCategory !== 'All' && product.category !== activeCategory) {
        return false;
      }

      if (q) {
        const haystack = [
          product.name,
          product.brandName,
          product.category,
          product.fabric,
          product.fabricOrigin,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      switch (activePrice) {
        case 'under-1500':
          if (product.price >= 1500) return false;
          break;
        case '1500-3500':
          if (product.price < 1500 || product.price > 3500) return false;
          break;
        case '3500-6000':
          if (product.price < 3500 || product.price > 6000) return false;
          break;
        case 'above-6000':
          if (product.price <= 6000) return false;
          break;
        default:
          break;
      }

      return true;
    });

    const sorted = [...matches];
    if (sortBy === 'price-asc') {
      sorted.sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price-desc') {
      sorted.sort((a, b) => b.price - a.price);
    } else {
      sorted.sort((a, b) => {
        const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return bTime - aTime;
      });
    }

    return sorted;
  }, [products, homeSearch, activeCategory, activePrice, sortBy]);

  const hasActiveFilters =
    homeSearch.trim().length > 0 ||
    activeCategory !== 'All' ||
    activePrice !== 'all';

  const resetHomeFilters = () => {
    setHomeSearch('');
    setActiveCategory('All');
    setActivePrice('all');
    setSortBy('newest');
  };

  const topProducts = filteredProducts.slice(0, 8);
  const remainingProducts = filteredProducts.slice(8);
  const showcaseBrands = useMemo(() => {
    const featured = brands.filter((b) => Boolean(b.isFeatured));
    return featured.length > 0 ? featured : brands;
  }, [brands]);

  return (
    <div className="bg-[#FAF9F6]">
      {/* 1. Compact Marketplace Search + Category Strip */}
      <section className="border-b border-[#E5E2DC] bg-[#FAF9F6]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-10 pt-3 pb-3 sm:pt-4 sm:pb-4 space-y-3">
          {/* Instant Product Search Bar */}
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-[#5C5852] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.6}
              />
              <input
                type="search"
                value={homeSearch}
                onChange={(e) => setHomeSearch(e.target.value)}
                aria-label="Search products and brands"
                placeholder="Search kurtas, linen shirts, streetwear, indie brands..."
                className="w-full min-h-[44px] pl-10 pr-10 py-2 bg-[#F3F0EA]/70 border border-[#E5E2DC] focus:border-[#1A1A1A] focus:bg-[#FAF9F6] text-[14px] text-[#1A1A1A] placeholder:text-[#5C5852] focus:outline-none transition-colors"
              />
              {homeSearch && (
                <button
                  type="button"
                  onClick={() => setHomeSearch('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-[#5C5852] hover:text-[#1A1A1A]"
                >
                  <X className="w-4 h-4" strokeWidth={1.6} />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onExploreCollections}
              className="min-h-[44px] px-3.5 sm:px-4 border border-[#E5E2DC] bg-[#FAF9F6] hover:border-[#1A1A1A] text-[13px] font-medium text-[#1A1A1A] inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
            >
              <SlidersHorizontal className="w-4 h-4" strokeWidth={1.5} />
              <span className="hidden sm:inline">All Filters</span>
            </button>
          </div>

          {/* Horizontal Category Tabs */}
          <div
            role="tablist"
            aria-label="Browse by category"
            className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5"
          >
            {categoryList.map((category) => {
              const isSelected = activeCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveCategory(category)}
                  className={`min-h-[40px] px-3.5 py-2 border text-[13px] font-medium inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
                    isSelected
                      ? 'border-[#1A1A1A] bg-[#1A1A1A] text-[#FAF9F6]'
                      : 'border-[#E5E2DC] bg-[#FAF9F6] text-[#1A1A1A] hover:border-[#1A1A1A]'
                  }`}
                >
                  <span>{category}</span>
                  <span
                    className={`text-[11px] tabular-nums ${
                      isSelected ? 'text-[#FAF9F6]/75' : 'text-[#5C5852]'
                    }`}
                  >
                    {loading ? '—' : getCategoryCount(category)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Error Notice Banner (if live query failed) */}
      {error && (
        <div className="border-b border-[#E5E2DC] bg-[#F3F0EA] py-4">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-[#1A1A1A]">{error}</p>
            <button
              type="button"
              onClick={onRetry}
              className="min-h-[40px] px-4 py-2 bg-[#1A1A1A] text-[#FAF9F6] text-xs font-medium whitespace-nowrap shrink-0"
            >
              Retry Query
            </button>
          </div>
        </div>
      )}

      {/* 2. Immediate Product Scroll Feed (Amazon / Meesho / Flipkart Style) */}
      <section className="py-4 sm:py-6">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-10">
          {/* Quick Budget + Sort Controls Bar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 mb-5 border-b border-[#E5E2DC]">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
              {QUICK_PRICE_FILTERS.map((preset) => {
                const active = activePrice === preset.key;
                return (
                  <button
                    key={preset.key}
                    type="button"
                    onClick={() => setActivePrice(preset.key)}
                    className={`min-h-[36px] px-3 py-1.5 border text-[12px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'border-[#1A1A1A] bg-[#F3F0EA] text-[#1A1A1A]'
                        : 'border-[#E5E2DC] bg-[#FAF9F6] text-[#5C5852] hover:border-[#1A1A1A] hover:text-[#1A1A1A]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
              <span className="text-[12px] text-[#5C5852] tabular-nums whitespace-nowrap">
                {loading
                  ? 'Loading catalog...'
                  : `${filteredProducts.length} ${
                      filteredProducts.length === 1 ? 'product' : 'products'
                    }`}
              </span>

              <div className="flex items-center gap-2">
                <label
                  htmlFor="home-sort"
                  className="text-[12px] text-[#5C5852] whitespace-nowrap"
                >
                  Sort:
                </label>
                <select
                  id="home-sort"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="min-h-[36px] px-2.5 py-1 bg-[#FAF9F6] border border-[#E5E2DC] text-[12px] font-medium text-[#1A1A1A] focus:outline-none focus:border-[#1A1A1A]"
                >
                  <option value="newest">Newest First</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                </select>
              </div>
            </div>
          </div>

          {/* Main Product Grid */}
          {loading ? (
            <ProductGridSkeleton count={8} columns={4} />
          ) : filteredProducts.length === 0 ? (
            <div className="border border-[#E5E2DC] bg-[#F3F0EA]/60 py-14 px-6 text-center">
              <p className="font-serif text-2xl text-[#1A1A1A] mb-2">
                {products.length === 0
                  ? 'No published garments available yet'
                  : 'No matching products found'}
              </p>
              <p className="text-sm text-[#5C5852] mb-6">
                {products.length === 0
                  ? 'Published collections from approved independent studios will appear here.'
                  : 'Try another category, clear your search keyword, or broaden the price range.'}
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetHomeFilters}
                  className="min-h-[44px] px-6 py-2.5 bg-[#1A1A1A] text-[#FAF9F6] text-[13px] font-medium hover:bg-[#333333] transition-colors"
                >
                  Reset Filters
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-3.5 gap-y-6 sm:gap-x-5 sm:gap-y-8">
                {topProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onSelect={onSelectProduct}
                  />
                ))}
              </div>

              {/* Mid-Feed Independent Studios Shelf */}
              {(loading || showcaseBrands.length > 0) && (
                <div className="my-8 sm:my-10 py-6 border-y border-[#E5E2DC] bg-[#F3F0EA]/45 -mx-3 sm:-mx-6 lg:-mx-10 px-3 sm:px-6 lg:px-10">
                  <div className="flex items-center justify-between gap-4 mb-4">
                    <div>
                      <h2 className="font-serif text-xl sm:text-2xl font-normal text-[#1A1A1A]">
                        Shop by Independent Brand
                      </h2>
                      <p className="text-[12px] text-[#5C5852]">
                        Direct studio storefronts across India
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectBrand('')}
                      className="min-h-[40px] px-2 text-[13px] font-medium text-[#1A1A1A] hover:text-[#5C5852] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <span>All Brands</span>
                      <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                    </button>
                  </div>

                  {loading ? (
                    <BrandCardsSkeleton count={4} />
                  ) : (
                    <div className="flex gap-3 sm:gap-4 overflow-x-auto snap-x snap-mandatory no-scrollbar pb-1">
                      {showcaseBrands.map((brand) => (
                        <button
                          key={brand.id}
                          type="button"
                          onClick={() => onSelectBrand(brand.slug)}
                          className="min-w-[220px] sm:min-w-[250px] snap-start border border-[#E5E2DC] bg-[#FAF9F6] hover:border-[#1A1A1A] p-4 text-left flex items-center gap-3.5 transition-colors shrink-0"
                        >
                          <BrandMark
                            brandId={brand.id}
                            logoUrl={brand.logoUrl}
                            brandName={brand.name}
                            className="w-11 h-11 shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="font-serif text-[18px] leading-tight font-medium text-[#1A1A1A] truncate">
                              {brand.name}
                            </p>
                            <p className="text-[12px] text-[#5C5852] truncate mt-0.5">
                              {brand.origin}
                            </p>
                          </div>
                          <ArrowRight
                            className="w-4 h-4 text-[#5C5852] shrink-0"
                            strokeWidth={1.5}
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Remaining Scroll Feed Products */}
              {remainingProducts.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-3.5 gap-y-6 sm:gap-x-5 sm:gap-y-8 pb-4">
                  {remainingProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      onSelect={onSelectProduct}
                    />
                  ))}
                </div>
              )}

              {/* Bottom Browse Trigger */}
              <div className="mt-8 pt-6 border-t border-[#E5E2DC] flex flex-col sm:flex-row items-center justify-between gap-4">
                <p className="text-[13px] text-[#5C5852]">
                  Showing all {filteredProducts.length} matching pieces across{' '}
                  {brands.length} verified Indian studios.
                </p>
                <button
                  type="button"
                  onClick={onExploreCollections}
                  className="min-h-[44px] px-6 py-2.5 bg-[#1A1A1A] text-[#FAF9F6] text-[13px] font-medium hover:bg-[#333333] transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                >
                  <span>Open Detailed Filters</span>
                  <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
};
