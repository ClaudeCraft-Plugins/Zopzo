import React, { useState } from 'react';
import { Product } from '../types';
import { formatINR } from '../data/mockData';
import { AtelierPlate } from './AtelierPlate';

interface ProductCardProps {
  product: Product;
  onSelect: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, onSelect }) => {
  const [imgError, setImgError] = useState(false);
  const isOutOfStock = product.stockCount === 0;

  return (
    <article className="group flex flex-col">
      <button
        type="button"
        onClick={() => onSelect(product)}
        className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1A1A] focus-visible:ring-offset-4 focus-visible:ring-offset-[#FAF9F6]"
      >
        <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#F3F0EA] border border-[#E5E2DC]">
          {product.image && !imgError ? (
            <img
              src={product.image}
              alt={`${product.name} by ${product.brandName}`}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className={`h-full w-full object-cover object-center transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03] ${
                isOutOfStock ? 'opacity-65 grayscale-[25%]' : ''
              }`}
            />
          ) : (
            <div
              className={`h-full w-full transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.02] ${
                isOutOfStock ? 'opacity-65' : ''
              }`}
            >
              <AtelierPlate
                variant={product.plateVariant}
                colorHex={product.colors[0]?.hex}
                sku={product.sku}
                title={product.name}
              />
            </div>
          )}

          {isOutOfStock && (
            <div className="absolute top-3 left-3 bg-[#FAF9F6]/95 border border-[#E5E2DC] px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.08em] text-[#1A1A1A]">
              Out of Stock
            </div>
          )}
        </div>

        <div className="pt-3.5 flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#5C5852] truncate">
              {product.brandName}
            </span>
            {isOutOfStock ? (
              <span className="text-[11px] text-[#5C5852] whitespace-nowrap shrink-0">
                Out of Stock
              </span>
            ) : product.stockCount <= 3 ? (
              <span className="text-[11px] text-[#8C6239] whitespace-nowrap shrink-0">
                {product.stockCount} left
              </span>
            ) : null}
          </div>

          <h3 className="font-serif text-[18px] leading-snug font-medium text-[#1A1A1A] line-clamp-2 group-hover:underline decoration-[#1A1A1A]/40 underline-offset-4">
            {product.name}
          </h3>

          <p className="text-[14px] font-medium text-[#1A1A1A] tabular-nums mt-0.5">
            {formatINR(product.price)}
          </p>
        </div>
      </button>
    </article>
  );
};
