import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Instagram, Mail, MapPin, Phone } from 'lucide-react';
import { Brand, Product } from '../types';
import { fetchBrandStorefront } from '../services/marketplaceService';
import { BrandMark } from './BrandMark';
import { ProductCard } from './ProductCard';
import { BrandCardsSkeleton, StorefrontSkeleton } from './Skeletons';

interface BrandsViewProps {
  brands: Brand[];
  products: Product[];
  loadingDirectory: boolean;
  directoryError: string | null;
  onRetryDirectory: () => void;
  activeBrandKey: string;
  onSelectBrand: (brandSlug: string) => void;
  onSelectProduct: (product: Product) => void;
}

export const BrandsView: React.FC<BrandsViewProps> = ({
  brands,
  products,
  loadingDirectory,
  directoryError,
  onRetryDirectory,
  activeBrandKey,
  onSelectBrand,
  onSelectProduct,
}) => {
  const [storefrontBrand, setStorefrontBrand] = useState<Brand | null>(null);
  const [storefrontProducts, setStorefrontProducts] = useState<Product[]>([]);
  const [loadingStorefront, setLoadingStorefront] = useState<boolean>(false);
  const [storefrontError, setStorefrontError] = useState<string | null>(null);

  const loadStorefront = async (slug: string) => {
    setLoadingStorefront(true);
    setStorefrontError(null);
    try {
      const result = await fetchBrandStorefront(slug);
      setStorefrontBrand(result.brand);
      setStorefrontProducts(result.products);
    } catch (err) {
      setStorefrontError(
        err instanceof Error ? err.message : 'Unable to load brand storefront.'
      );
    } finally {
      setLoadingStorefront(false);
    }
  };

  useEffect(() => {
    if (activeBrandKey) {
      void loadStorefront(activeBrandKey);
    } else {
      setStorefrontBrand(null);
      setStorefrontProducts([]);
    }
  }, [activeBrandKey]);

  if (activeBrandKey) {
    if (loadingStorefront) {
      return (
        <div>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 pt-8">
            <button
              type="button"
              onClick={() => onSelectBrand('')}
              className="min-h-[44px] inline-flex items-center gap-2 text-[13px] font-medium text-[#5C5852] hover:text-[#1A1A1A]"
            >
              <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
              <span>Back to All Independent Brands</span>
            </button>
          </div>
          <StorefrontSkeleton />
        </div>
      );
    }

    if (storefrontError || !storefrontBrand) {
      return (
        <section className="py-12 px-4 sm:px-6 lg:px-10 max-w-3xl mx-auto text-center">
          <h1 className="font-serif text-3xl text-[#1A1A1A] mb-2">
            {storefrontError ? 'Unable to load storefront' : 'Brand storefront not found'}
          </h1>
          <p className="text-sm text-[#5C5852] mb-6">
            {storefrontError ??
              'This independent label may still be pending approval or unavailable.'}
          </p>
          <div className="flex items-center justify-center gap-3">
            {storefrontError && (
              <button
                type="button"
                onClick={() => void loadStorefront(activeBrandKey)}
                className="min-h-[44px] px-6 py-2.5 bg-[#1A1A1A] text-[#FAF9F6] text-[13px] font-medium"
              >
                Retry
              </button>
            )}
            <button
              type="button"
              onClick={() => onSelectBrand('')}
              className="min-h-[44px] px-6 py-2.5 border border-[#1A1A1A] text-[#1A1A1A] text-[13px] font-medium"
            >
              All Independent Brands
            </button>
          </div>
        </section>
      );
    }

    return (
      <section className="py-8 sm:py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10">
          <button
            type="button"
            onClick={() => onSelectBrand('')}
            className="min-h-[44px] inline-flex items-center gap-2 text-[13px] font-medium text-[#5C5852] hover:text-[#1A1A1A] transition-colors mb-6"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
            <span>Back to All Independent Brands</span>
          </button>

          {/* Public Brand Storefront Header */}
          <div className="border border-[#E5E2DC] bg-[#F3F0EA]/60 p-6 sm:p-10 mb-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-8 flex flex-col sm:flex-row items-start gap-6">
                <BrandMark
                  brandId={storefrontBrand.id}
                  logoUrl={storefrontBrand.logoUrl}
                  brandName={storefrontBrand.name}
                  className="w-16 h-16 shrink-0"
                />
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#5C5852] mb-2">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" strokeWidth={1.5} />
                      {storefrontBrand.origin}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Est. {storefrontBrand.founded}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{storefrontProducts.length} Pieces</span>
                  </div>

                  <h1 className="font-serif text-3xl sm:text-4xl font-normal text-[#1A1A1A] mb-3">
                    {storefrontBrand.name}
                  </h1>

                  <p className="text-[15px] leading-relaxed text-[#5C5852] max-w-2xl mb-4">
                    {storefrontBrand.story}
                  </p>

                  <p className="text-[12px] tracking-[0.04em] text-[#1A1A1A]">
                    {storefrontBrand.craftFocus}
                  </p>
                </div>
              </div>

              {/* Studio Contact & Instagram */}
              <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-[#E5E2DC] pt-6 lg:pt-0 lg:pl-8 space-y-3 text-[13px]">
                <span className="block text-[11px] uppercase tracking-[0.14em] text-[#5C5852]">
                  Studio Contact
                </span>

                {storefrontBrand.instagramUrl && storefrontBrand.instagramUrl !== '#' && (
                  <a
                    href={storefrontBrand.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2.5 text-[#1A1A1A] hover:underline underline-offset-4"
                  >
                    <Instagram className="w-4 h-4 text-[#5C5852] shrink-0" strokeWidth={1.5} />
                    <span>{storefrontBrand.instagramHandle}</span>
                  </a>
                )}

                <a
                  href={`mailto:${storefrontBrand.contactEmail}`}
                  className="flex items-center gap-2.5 text-[#1A1A1A] hover:underline underline-offset-4"
                >
                  <Mail className="w-4 h-4 text-[#5C5852] shrink-0" strokeWidth={1.5} />
                  <span>{storefrontBrand.contactEmail}</span>
                </a>

                <div className="flex items-center gap-2.5 text-[#5C5852] tabular-nums">
                  <Phone className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                  <span>{storefrontBrand.contactPhone}</span>
                </div>

                <p className="text-[12px] text-[#5C5852] leading-relaxed pt-1">
                  {storefrontBrand.studioAddress}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 mb-6">
            <h2 className="font-serif text-2xl font-normal text-[#1A1A1A]">
              Collection by {storefrontBrand.name}
            </h2>
            <span className="text-[12px] text-[#5C5852] tabular-nums">
              {storefrontProducts.length} {storefrontProducts.length === 1 ? 'piece' : 'pieces'}
            </span>
          </div>

          {storefrontProducts.length === 0 ? (
            <div className="border border-[#E5E2DC] bg-[#F3F0EA]/60 py-14 px-6 text-center">
              <p className="font-serif text-2xl text-[#1A1A1A] mb-2">
                No published pieces yet
              </p>
              <p className="text-sm text-[#5C5852]">
                {storefrontBrand.name} has not published any items to this storefront yet.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-8 sm:gap-x-6 sm:gap-y-12">
              {storefrontProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onSelect={onSelectProduct}
                />
              ))}
            </div>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="py-8 sm:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10">
        <div className="border-b border-[#E5E2DC] pb-6 mb-8">
          <p className="text-[12px] tracking-[0.14em] uppercase text-[#5C5852] mb-2">
            Studio Directory
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-normal text-[#1A1A1A]">
            Independent Indian Fashion Labels
          </h1>
        </div>

        {loadingDirectory ? (
          <BrandCardsSkeleton count={4} />
        ) : directoryError ? (
          <div className="border border-[#E5E2DC] bg-[#F3F0EA]/60 py-14 px-6 text-center">
            <h2 className="font-serif text-2xl text-[#1A1A1A] mb-2">
              Unable to load brands
            </h2>
            <p className="text-sm text-[#5C5852] mb-6">{directoryError}</p>
            <button
              type="button"
              onClick={onRetryDirectory}
              className="min-h-[44px] px-6 py-2.5 bg-[#1A1A1A] text-[#FAF9F6] text-[13px] font-medium"
            >
              Retry
            </button>
          </div>
        ) : brands.length === 0 ? (
          <div className="border border-[#E5E2DC] bg-[#F3F0EA]/60 py-14 px-6 text-center">
            <h2 className="font-serif text-2xl text-[#1A1A1A] mb-2">
              No approved independent labels yet
            </h2>
            <p className="text-sm text-[#5C5852]">
              Approved studios will appear in the directory once verified.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {brands.map((brand) => {
              const count = products.filter((p) => p.brandId === brand.id).length;
              return (
                <article
                  key={brand.id}
                  className="border border-[#E5E2DC] bg-[#FAF9F6] p-6 sm:p-8 flex flex-col justify-between transition-colors hover:border-[#1A1A1A]"
                >
                  <div>
                    <div className="flex items-start justify-between gap-4 mb-6">
                      <BrandMark
                        brandId={brand.id}
                        logoUrl={brand.logoUrl}
                        brandName={brand.name}
                        className="w-12 h-12 shrink-0"
                      />
                      <div className="text-right text-[12px] text-[#5C5852]">
                        <div>{brand.origin}</div>
                        <div className="tabular-nums mt-0.5">{count} pieces</div>
                      </div>
                    </div>
                    <h2 className="font-serif text-2xl font-medium text-[#1A1A1A] mb-2">
                      {brand.name}
                    </h2>
                    <p className="text-[14px] leading-relaxed text-[#5C5852] mb-4">
                      {brand.story}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#5C5852] mb-6">
                      <span>{brand.instagramHandle}</span>
                      <span aria-hidden="true">·</span>
                      <span>{brand.contactEmail}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectBrand(brand.slug)}
                    className="min-h-[44px] pt-4 border-t border-[#E5E2DC] flex items-center justify-between text-[13px] font-medium text-[#1A1A1A] hover:text-[#5C5852] transition-colors"
                  >
                    <span>Visit Brand Storefront</span>
                    <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
