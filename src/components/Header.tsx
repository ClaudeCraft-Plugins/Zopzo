import React from 'react';
import { Search, ShoppingBag, X } from 'lucide-react';
import { NavTab } from '../types';

interface HeaderProps {
  activeTab: NavTab;
  onNavigate: (tab: NavTab) => void;
  searchOpen: boolean;
  onToggleSearch: () => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onSearchSubmit: (e: React.FormEvent) => void;
  bagCount: number;
  onOpenBag: () => void;
  isAdmin?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onNavigate,
  searchOpen,
  onToggleSearch,
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  bagCount,
  onOpenBag,
  isAdmin = false,
}) => {
  return (
    <header className="sticky top-0 z-40 bg-[#FAF9F6]/95 backdrop-blur-md border-b border-[#E5E2DC]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 h-14 flex items-center justify-between gap-8">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="font-serif text-2xl font-semibold tracking-[0.06em] uppercase text-[#1A1A1A] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1A1A]"
        >
          Zopzo
        </button>

        {/* Zone 2: Primary Desktop Navigation Links */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-8 text-[13px] font-medium tracking-[0.02em]">
          <button
            type="button"
            onClick={() => onNavigate('discover')}
            className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b ${
              activeTab === 'discover'
                ? 'text-[#1A1A1A] border-[#1A1A1A]'
                : 'text-[#5C5852] border-transparent hover:text-[#1A1A1A]'
            }`}
          >
            Discover
          </button>
          <button
            type="button"
            onClick={() => onNavigate('brands')}
            className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b ${
              activeTab === 'brands'
                ? 'text-[#1A1A1A] border-[#1A1A1A]'
                : 'text-[#5C5852] border-transparent hover:text-[#1A1A1A]'
            }`}
          >
            Brands
          </button>
          <button
            type="button"
            onClick={() => onNavigate('account')}
            className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b ${
              activeTab === 'account'
                ? 'text-[#1A1A1A] border-[#1A1A1A]'
                : 'text-[#5C5852] border-transparent hover:text-[#1A1A1A]'
            }`}
          >
            Seller Login / Dashboard
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b ${
                activeTab === 'admin'
                  ? 'text-[#1A1A1A] border-[#1A1A1A]'
                  : 'text-[#5C5852] border-transparent hover:text-[#1A1A1A]'
              }`}
            >
              Admin Panel
            </button>
          )}
        </nav>

        {/* Zone 3: Search Trigger & Bag */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleSearch}
            aria-label={searchOpen ? 'Close search' : 'Open search'}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#1A1A1A] hover:text-[#5C5852] transition-colors"
          >
            {searchOpen ? <X className="w-[18px] h-[18px]" strokeWidth={1.5} /> : <Search className="w-[18px] h-[18px]" strokeWidth={1.5} />}
          </button>
          <button
            type="button"
            onClick={onOpenBag}
            aria-label={`Shopping bag with ${bagCount} items`}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center gap-1.5 text-[#1A1A1A] hover:text-[#5C5852] transition-colors"
          >
            <ShoppingBag className="w-[18px] h-[18px]" strokeWidth={1.5} />
            {bagCount > 0 && (
              <span className="text-[12px] font-medium tabular-nums">({bagCount})</span>
            )}
          </button>
        </div>
      </div>

      {/* Expandable Search Bar */}
      {searchOpen && (
        <div className="border-t border-[#E5E2DC] bg-[#FAF9F6]">
          <form
            onSubmit={onSearchSubmit}
            className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-3 flex items-center gap-3"
          >
            <Search className="w-4 h-4 text-[#5C5852] shrink-0" strokeWidth={1.5} />
            <input
              type="search"
              autoFocus
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search khadi kurtas, indigo jackets, Kochi labels..."
              className="w-full bg-transparent text-sm text-[#1A1A1A] placeholder:text-[#5C5852]/70 focus:outline-none py-1.5"
            />
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium bg-[#1A1A1A] text-[#FAF9F6] hover:bg-[#333333] transition-colors whitespace-nowrap shrink-0"
            >
              Search
            </button>
          </form>
        </div>
      )}
    </header>
  );
};
