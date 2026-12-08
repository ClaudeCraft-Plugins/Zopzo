import React from 'react';
import { Search, X } from 'lucide-react';
import { Brand, PriceRangeKey, Product, SortOption } from '../types';
import { PRICE_PRESETS } from '../data/mockData.js';
import { ProductCard } from './ProductCard';
import { ProductGridSkeleton } from './Skeletons';

interface DiscoverViewProps {
  products: Product[];
  brands: Brand[];
  categories: string[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
  selectedBrandId: string;
  onSelectBrandId: (brandId: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  pricePreset: PriceRangeKey;
  onPricePresetChange: (preset: PriceRangeKey) => void;
  minPrice: string;
  maxPrice: string;
  onMinPriceChange: (val: string) => void;
  onMaxPriceChange: (val: string) => void;
  sortBy: SortOption;
  onSortChange: (sort: SortOption) => void;
  onSelectProduct: (product: Product) => void;
}

export const DiscoverView: React.FC<DiscoverViewProps> = ({
  products,
  brands,
  categories,
  loading,
  error,
  onRetry,
  selectedCategory,
  onSelectCategory,
  selectedBrandId,
  onSelectBrandId,
  searchQuery,
  onSearchChange,
  pricePreset,
  onPricePresetChange,
  minPrice,
  maxPrice,
  onMinPriceChange,
  onMaxPriceChange,
  sortBy,
  onSortChange,
  onSelectProduct,
}) => {
  const numericMin = minPrice.trim() !== '' ? Number(minPrice) : null;
  const numericMax = maxPrice.trim() !== '' ? Number(maxPrice) : null;

  const filteredProducts = products
    .filter((product) => {
      const matchesCategory =
        selectedCategory === 'All' || product.category === selectedCategory;
      const matchesBrand =
        !selectedBrandId || product.brandId === selectedBrandId;

      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        product.name.toLowerCase().includes(q) ||
        product.brandName.toLowerCase().includes(q) ||
        product.category.toLowerCase().includes(q);

      const matchesMin =
        numericMin === null || Number.isNaN(numericMin) || product.price >= numericMin;
      const matchesMax =
        numericMax === null || Number.isNaN(numericMax) || product.price <= numericMax;

      return matchesCategory && matchesBrand && matchesSearch && matchesMin && matchesMax;
    })
    .sort((a, b) => {
      if (sortBy === 'price-asc') return a.price - b.price;
      if (sortBy === 'price-desc') return b.price - a.price;
      return b.createdAt.localeCompare(a.createdAt);
    });

  const handlePresetClick = (presetKey: PriceRangeKey, min: string, max: string) => {
    onPricePresetChange(presetKey);
    onMinPriceChange(min);
    onMaxPriceChange(max);
  };

  const clearFilters = () => {
    onSelectCategory('All');
    onSelectBrandId('');
    onSearchChange('');
    onPricePresetChange('all');
    onMinPriceChange('');
    onMaxPriceChange('');
    onSortChange('newest');
  };

  const hasActiveFilters =
    selectedCategory !== 'All' ||
    selectedBrandId !== '' ||
    searchQuery.trim() !== '' ||
    minPrice.trim() !== '' ||
    maxPrice.trim() !== '';

  return (
    <section className="py-8 sm:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10">
        {/* Page Heading */}
        <div className="border-b border-[#E5E2DC] pb-6 mb-8">
          <p className="text-[12px] tracking-[0.14em] uppercase text-[#5C5852] mb-2">
            Browse All Products
          </p>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <h1 className="font-serif text-3xl sm:text-4xl font-normal text-[#1A1A1A]">
              Discover Independent Craft
            </h1>
            <p className="text-[13px] text-[#5C5852] tabular-nums">
              {loading
                ? 'Loading catalog...'
                : `${filteredProducts.length} ${
                    filteredProducts.length === 1 ? 'piece' : 'pieces'
                  } shown`}
            </p>
          </div>
        </div>

        {/* Search, Brand, Category & Sort Controls */}
        <div className="flex flex-col gap-5 mb-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5 relative">
              <Search
                className="w-4 h-4 text-[#5C5852] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.5}
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search by product or brand name..."
                aria-label="Search products by product name or brand name"
                className="w-full min-h-[44px] pl-10 pr-4 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm text-[#1A1A1A] placeholder:text-[#5C5852]/70"
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="category-dropdown" className="sr-only">
                Category
              </label>
              <select
                id="category-dropdown"
                value={selectedCategory}
                onChange={(e) => onSelectCategory(e.target.value)}
                className="w-full min-h-[44px] px-3.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm text-[#1A1A1A]"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat === 'All' ? 'All Categories' : cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="brand-filter" className="sr-only">
                Filter by Brand
              </label>
              <select
                id="brand-filter"
                value={selectedBrandId}
                onChange={(e) => onSelectBrandId(e.target.value)}
                className="w-full min-h-[44px] px-3.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm text-[#1A1A1A]"
              >
                <option value="">All Brands</option>
                {brands.map((brand) => (
                  <option key={brand.id} value={brand.id}>
                    {brand.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label htmlFor="sort-select" className="sr-only">
                Sort Products
              </label>
              <select
                id="sort-select"
                value={sortBy}
                onChange={(e) => onSortChange(e.target.value as SortOption)}
                className="w-full min-h-[44px] px-3.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm text-[#1A1A1A]"
              >
                <option value="newest">Sort: Newest First</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
              </select>
            </div>
          </div>

          {/* Category Quick-Filter Buttons */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {categories.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => onSelectCategory(cat)}
                  className={`min-h-[40px] px-4 py-2 text-[13px] font-medium whitespace-nowrap shrink-0 border transition-colors ${
                    active
                      ? 'bg-[#1A1A1A] text-[#FAF9F6] border-[#1A1A1A]'
                      : 'bg-[#FAF9F6] text-[#5C5852] border-[#E5E2DC] hover:border-[#1A1A1A] hover:text-[#1A1A1A]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {/* Price Range Filter Row: Presets + Custom Min/Max INR */}
          <div className="border-t border-b border-[#E5E2DC] py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 lg:pb-0">
              <span className="text-[12px] uppercase tracking-[0.1em] text-[#5C5852] mr-1 whitespace-nowrap shrink-0">
                Price:
              </span>
              {PRICE_PRESETS.map((preset) => {
                const active = pricePreset === preset.key;
                return (
                  <button
                    key={preset.key}
                    type="button"
                    onClick={() =>
                      handlePresetClick(
                        preset.key as PriceRangeKey,
                        preset.min,
                        preset.max
                      )
                    }
                    className={`min-h-[38px] px-3.5 py-1.5 text-[12px] font-medium whitespace-nowrap shrink-0 border transition-colors tabular-nums ${
                      active
                        ? 'bg-[#1A1A1A] text-[#FAF9F6] border-[#1A1A1A]'
                        : 'bg-[#FAF9F6] text-[#5C5852] border-[#E5E2DC] hover:border-[#1A1A1A] hover:text-[#1A1A1A]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <span className="text-[12px] text-[#5C5852] whitespace-nowrap">
                Custom INR:
              </span>
              <input
                type="number"
                min={0}
                step={100}
                value={minPrice}
                onChange={(e) => {
                  onPricePresetChange('custom');
                  onMinPriceChange(e.target.value);
                }}
                placeholder="Min ₹"
                aria-label="Minimum price in INR"
                className="w-24 min-h-[38px] px-2.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-xs tabular-nums text-[#1A1A1A]"
              />
              <span className="text-[#5C5852] text-xs">–</span>
              <input
                type="number"
                min={0}
                step={100}
                value={maxPrice}
                onChange={(e) => {
                  onPricePresetChange('custom');
                  onMaxPriceChange(e.target.value);
                }}
                placeholder="Max ₹"
                aria-label="Maximum price in INR"
                className="w-24 min-h-[38px] px-2.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-xs tabular-nums text-[#1A1A1A]"
              />

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="min-h-[38px] px-3 text-[12px] text-[#5C5852] hover:text-[#1A1A1A] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Loading / Error / Empty / Product Grid */}
        {loading ? (
          <ProductGridSkeleton count={8} columns={4} />
        ) : error ? (
          <div className="border border-[#E5E2DC] bg-[#F3F0EA]/60 py-14 px-6 text-center">
            <h2 className="font-serif text-2xl text-[#1A1A1A] mb-2">
              Unable to load products
            </h2>
            <p className="text-sm text-[#5C5852] mb-6">{error}</p>
            <button
              type="button"
              onClick={onRetry}
              className="min-h-[44px] px-6 py-2.5 bg-[#1A1A1A] text-[#FAF9F6] text-[13px] font-medium hover:bg-[#333333] transition-colors"
            >
              Retry
            </button>
          </div>
        ) : filteredProducts.length > 0 ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-8 sm:gap-x-6 sm:gap-y-12">
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onSelect={onSelectProduct}
              />
            ))}
          </div>
        ) : (
          <div className="border border-[#E5E2DC] bg-[#F3F0EA]/60 py-16 px-6 text-center">
            <h2 className="font-serif text-2xl text-[#1A1A1A] mb-2">
              {products.length === 0
                ? 'No published garments available yet'
                : 'No pieces match your filters'}
            </h2>
            <p className="text-sm text-[#5C5852] mb-6">
              {products.length === 0
                ? 'Approved studio listings will appear here once published.'
                : 'Try adjusting your price range, clearing your search query, or browsing another category.'}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="min-h-[44px] px-6 py-2.5 bg-[#1A1A1A] text-[#FAF9F6] text-[13px] font-medium hover:bg-[#333333] transition-colors"
              >
                Show All {products.length} Pieces
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
