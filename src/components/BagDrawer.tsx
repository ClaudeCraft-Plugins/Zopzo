import React from 'react';
import { Minus, Plus, Trash2, X } from 'lucide-react';
import { BagItem } from '../types';
import { formatINR } from '../data/mockData';

interface BagDrawerProps {
  open: boolean;
  items: BagItem[];
  onClose: () => void;
  onUpdateQty: (productId: string, size: string, color: string, delta: number) => void;
  onRemoveItem: (productId: string, size: string, color: string) => void;
}

export const BagDrawer: React.FC<BagDrawerProps> = ({
  open,
  items,
  onClose,
  onUpdateQty,
  onRemoveItem,
}) => {
  if (!open) return null;

  const subtotal = items.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0
  );

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md h-full bg-[#FAF9F6] border-l border-[#E5E2DC] flex flex-col justify-between"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 h-14 border-b border-[#E5E2DC] flex items-center justify-between">
          <h2 className="font-serif text-xl text-[#1A1A1A]">
            Your Bag ({items.reduce((acc, i) => acc + i.quantity, 0)})
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bag"
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-[#5C5852] hover:text-[#1A1A1A]"
          >
            <X className="w-5 h-5" strokeWidth={1.5} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6 divide-y divide-[#E5E2DC]">
          {items.length === 0 ? (
            <div className="py-16 text-center">
              <p className="font-serif text-xl text-[#1A1A1A] mb-2">
                Your bag is empty
              </p>
              <p className="text-sm text-[#5C5852]">
                Select any garment across our independent Indian labels to preview your bag.
              </p>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={`${item.product.id}-${item.size}-${item.color}`}
                className="py-4 first:pt-0 flex items-start justify-between gap-4"
              >
                <div className="min-w-0">
                  <span className="text-[11px] uppercase tracking-[0.12em] text-[#5C5852] block">
                    {item.product.brandName}
                  </span>
                  <p className="font-serif text-lg text-[#1A1A1A] leading-snug">
                    {item.product.name}
                  </p>
                  <p className="text-[12px] text-[#5C5852] mt-1">
                    Size {item.size} · {item.color}
                  </p>
                  <div className="mt-3 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateQty(item.product.id, item.size, item.color, -1)
                      }
                      aria-label="Decrease quantity"
                      className="w-8 h-8 border border-[#E5E2DC] flex items-center justify-center hover:border-[#1A1A1A]"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-6 text-center text-sm tabular-nums">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateQty(item.product.id, item.size, item.color, 1)
                      }
                      aria-label="Increase quantity"
                      className="w-8 h-8 border border-[#E5E2DC] flex items-center justify-center hover:border-[#1A1A1A]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-col items-end justify-between self-stretch shrink-0">
                  <span className="text-sm font-medium tabular-nums text-[#1A1A1A]">
                    {formatINR(item.product.price * item.quantity)}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onRemoveItem(item.product.id, item.size, item.color)
                    }
                    aria-label="Remove item"
                    className="p-1.5 text-[#5C5852] hover:text-[#1A1A1A]"
                  >
                    <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="p-6 border-t border-[#E5E2DC] bg-[#F3F0EA]/60">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm text-[#5C5852]">Estimated Subtotal</span>
            <span className="text-base font-medium tabular-nums text-[#1A1A1A]">
              {formatINR(subtotal)}
            </span>
          </div>
          <p className="text-[12px] text-[#5C5852] leading-relaxed">
            Bag preview only in V1. Checkout and Supabase persistence connect in the next phase.
          </p>
        </div>
      </div>
    </div>
  );
};
