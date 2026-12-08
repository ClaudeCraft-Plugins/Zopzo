import React from 'react';

export const ProductGridSkeleton: React.FC<{ count?: number; columns?: 3 | 4 }> = ({
  count = 8,
  columns = 4,
}) => {
  const gridCols =
    columns === 3
      ? 'grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-8 sm:gap-x-6 sm:gap-y-12 lg:gap-x-8'
      : 'grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-8 sm:gap-x-6 sm:gap-y-12';

  return (
    <div className={`grid ${gridCols}`} aria-busy="true" aria-label="Loading products">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="flex flex-col animate-pulse">
          <div className="aspect-[4/5] w-full bg-[#EFECE5] border border-[#E5E2DC]" />
          <div className="pt-3.5 space-y-2">
            <div className="h-3 w-20 bg-[#E5E2DC]" />
            <div className="h-5 w-4/5 bg-[#EFECE5]" />
            <div className="h-4 w-16 bg-[#E5E2DC]" />
          </div>
        </div>
      ))}
    </div>
  );
};

export const BrandCardsSkeleton: React.FC<{ count?: number }> = ({ count = 4 }) => (
  <div
    className="flex md:grid md:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 overflow-hidden"
    aria-busy="true"
    aria-label="Loading independent brands"
  >
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        className="min-w-[272px] md:min-w-0 border border-[#E5E2DC] bg-[#FAF9F6] p-6 animate-pulse flex flex-col justify-between h-56"
      >
        <div>
          <div className="flex items-start justify-between mb-5">
            <div className="w-10 h-10 bg-[#EFECE5] border border-[#E5E2DC]" />
            <div className="h-3 w-20 bg-[#EFECE5]" />
          </div>
          <div className="h-6 w-3/5 bg-[#EFECE5] mb-3" />
          <div className="h-4 w-full bg-[#EFECE5]" />
        </div>
        <div className="pt-4 border-t border-[#E5E2DC]">
          <div className="h-4 w-28 bg-[#EFECE5]" />
        </div>
      </div>
    ))}
  </div>
);

export const ProductDetailSkeleton: React.FC = () => (
  <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-10 animate-pulse">
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14">
      <div className="lg:col-span-6 space-y-3">
        <div className="aspect-[4/5] w-full bg-[#EFECE5] border border-[#E5E2DC]" />
        <div className="grid grid-cols-3 gap-3">
          <div className="aspect-[4/5] bg-[#EFECE5] border border-[#E5E2DC]" />
          <div className="aspect-[4/5] bg-[#EFECE5] border border-[#E5E2DC]" />
          <div className="aspect-[4/5] bg-[#EFECE5] border border-[#E5E2DC]" />
        </div>
      </div>
      <div className="lg:col-span-6 space-y-6 py-2">
        <div className="h-3 w-32 bg-[#E5E2DC]" />
        <div className="h-10 w-4/5 bg-[#EFECE5]" />
        <div className="h-6 w-28 bg-[#E5E2DC]" />
        <div className="h-px bg-[#E5E2DC]" />
        <div className="h-12 w-full bg-[#EFECE5]" />
        <div className="h-24 w-full bg-[#EFECE5]" />
      </div>
    </div>
  </div>
);

export const StorefrontSkeleton: React.FC = () => (
  <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-10 space-y-10 animate-pulse">
    <div className="border border-[#E5E2DC] bg-[#F3F0EA]/60 p-8 h-48" />
    <ProductGridSkeleton count={4} columns={4} />
  </div>
);
