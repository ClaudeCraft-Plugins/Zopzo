/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import { CATEGORIES } from './data/mockData.js';
import {
  fetchApprovedBrands,
  fetchPublishedProducts,
} from './services/marketplaceService';
import { verifyAdminAccess } from './services/adminService';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import {
  BagItem,
  Brand,
  NavTab,
  PriceRangeKey,
  Product,
  SortOption,
} from './types';
import { Header } from './components/Header';
import { MobileBottomNav } from './components/MobileBottomNav';
import { HomeView } from './components/HomeView';
import { DiscoverView } from './components/DiscoverView';
import { BrandsView } from './components/BrandsView';
import { AccountView } from './components/AccountView';
import { ProductDetailPage } from './components/ProductDetailPage';
import { AdminDashboardView } from './components/AdminDashboardView';
import { BagDrawer } from './components/BagDrawer';

function parseUrlState(): {
  tab: NavTab;
  brandSlug: string;
  productId: string;
} {
  if (typeof window === 'undefined') {
    return { tab: 'home', brandSlug: '', productId: '' };
  }
  const params = new URLSearchParams(window.location.search);
  const productParam = params.get('product');
  if (productParam) {
    return { tab: 'product', brandSlug: '', productId: productParam };
  }
  const brandParam = params.get('brand');
  if (brandParam) {
    return { tab: 'brands', brandSlug: brandParam, productId: '' };
  }
  if (window.location.pathname === '/admin') {
    return { tab: 'admin', brandSlug: '', productId: '' };
  }
  const viewParam = params.get('view');
  if (
    viewParam === 'discover' ||
    viewParam === 'brands' ||
    viewParam === 'account' ||
    viewParam === 'admin'
  ) {
    return { tab: viewParam, brandSlug: '', productId: '' };
  }
  return { tab: 'home', brandSlug: '', productId: '' };
}

function syncUrl(tab: NavTab, brandSlug = '', productId = '') {
  if (typeof window === 'undefined') return;
  const params = new URLSearchParams();
  if (tab === 'product' && productId) {
    params.set('product', productId);
  } else if (tab === 'brands' && brandSlug) {
    params.set('brand', brandSlug);
  } else if (tab !== 'home') {
    params.set('view', tab);
  }
  const qs = params.toString();
  const basePath = window.location.pathname === '/admin' && tab !== 'admin' ? '/' : window.location.pathname;
  const nextUrl = qs ? `${basePath}?${qs}` : basePath;
  if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
    window.history.pushState({}, '', nextUrl);
  }
}

export default function App() {
  const initial = parseUrlState();

  const [brands, setBrands] = useState<Brand[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState<boolean>(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>(initial.tab);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedBrandId, setSelectedBrandId] = useState<string>('');
  const [activeBrandSlug, setActiveBrandSlug] = useState<string>(initial.brandSlug);
  const [activeProductId, setActiveProductId] = useState<string>(initial.productId);
  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [pricePreset, setPricePreset] = useState<PriceRangeKey>('all');
  const [minPrice, setMinPrice] = useState<string>('');
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [bagOpen, setBagOpen] = useState<boolean>(false);
  const [bagItems, setBagItems] = useState<BagItem[]>([]);
  const [isAdminUser, setIsAdminUser] = useState<boolean>(false);

  const loadMarketplaceCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    setCatalogError(null);
    try {
      const [approvedBrands, publishedProducts] = await Promise.all([
        fetchApprovedBrands(),
        fetchPublishedProducts(),
      ]);
      setBrands(approvedBrands);
      setProducts(publishedProducts);
    } catch (err) {
      setCatalogError(
        err instanceof Error
          ? err.message
          : 'Unable to load marketplace catalog from Supabase.'
      );
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  const syncAdminStatus = useCallback(async () => {
    try {
      const { isAdmin } = await verifyAdminAccess();
      setIsAdminUser(isAdmin);
    } catch {
      setIsAdminUser(false);
    }
  }, []);

  useEffect(() => {
    void loadMarketplaceCatalog();
    void syncAdminStatus();

    if (!isSupabaseConfigured || !supabase) return;
    const { data: sub } = supabase.auth.onAuthStateChange(() => {
      void syncAdminStatus();
    });
    return () => {
      sub.subscription.unsubscribe();
    };
  }, [loadMarketplaceCatalog, syncAdminStatus]);

  useEffect(() => {
    const handlePopState = () => {
      const next = parseUrlState();
      setActiveTab(next.tab);
      setActiveBrandSlug(next.brandSlug);
      setActiveProductId(next.productId);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigate = useCallback((tab: NavTab) => {
    setActiveTab(tab);
    if (tab === 'brands') {
      setActiveBrandSlug('');
      syncUrl('brands');
    } else if (tab === 'home') {
      syncUrl('home');
    } else if (tab === 'discover') {
      syncUrl('discover');
    } else if (tab === 'account') {
      syncUrl('account');
    } else if (tab === 'admin') {
      syncUrl('admin');
    }
    scrollToTop();
  }, []);

  const handleExploreCollections = () => {
    setSelectedCategory('All');
    setSelectedBrandId('');
    setPricePreset('all');
    setMinPrice('');
    setMaxPrice('');
    setActiveTab('discover');
    syncUrl('discover');
    scrollToTop();
  };

  const handleSelectCategory = (category: string) => {
    setSelectedCategory(category);
    setSelectedBrandId('');
    setActiveTab('discover');
    syncUrl('discover');
    scrollToTop();
  };

  const handleSelectBrand = (brandKey: string) => {
    const matched = brands.find(
      (b) => b.slug === brandKey || b.id === brandKey
    );
    const slug = matched ? matched.slug : brandKey;
    setActiveBrandSlug(slug);
    setActiveTab('brands');
    syncUrl('brands', slug);
    scrollToTop();
  };

  const handleSelectProduct = (product: Product) => {
    setActiveProductId(product.id);
    setActiveTab('product');
    syncUrl('product', '', product.id);
    scrollToTop();
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveTab('discover');
    setSearchOpen(false);
    syncUrl('discover');
    scrollToTop();
  };

  const handleAddToBag = (product: Product, size: string, color: string) => {
    setBagItems((prev) => {
      const idx = prev.findIndex(
        (item) =>
          item.product.id === product.id &&
          item.size === size &&
          item.color === color
      );
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = { ...updated[idx], quantity: updated[idx].quantity + 1 };
        return updated;
      }
      return [...prev, { product, size, color, quantity: 1 }];
    });
  };

  const handleUpdateQty = (
    productId: string,
    size: string,
    color: string,
    delta: number
  ) => {
    setBagItems((prev) =>
      prev
        .map((item) => {
          if (
            item.product.id === productId &&
            item.size === size &&
            item.color === color
          ) {
            return { ...item, quantity: item.quantity + delta };
          }
          return item;
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveItem = (productId: string, size: string, color: string) => {
    setBagItems((prev) =>
      prev.filter(
        (item) =>
          !(
            item.product.id === productId &&
            item.size === size &&
            item.color === color
          )
      )
    );
  };

  const bagCount = bagItems.reduce((sum, item) => sum + item.quantity, 0);
  const matchedActiveProduct =
    products.find((p) => p.id === activeProductId) ?? null;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#1A1A1A] pb-14 md:pb-0">
      <Header
        activeTab={activeTab}
        onNavigate={handleNavigate}
        searchOpen={searchOpen}
        onToggleSearch={() => setSearchOpen((prev) => !prev)}
        searchQuery={searchQuery}
        onSearchChange={(val) => {
          setSearchQuery(val);
          if (activeTab !== 'discover' && val.trim().length > 0) {
            setActiveTab('discover');
            syncUrl('discover');
          }
        }}
        onSearchSubmit={handleSearchSubmit}
        bagCount={bagCount}
        onOpenBag={() => setBagOpen(true)}
        isAdmin={isAdminUser}
      />

      <main className="flex-1">
        {activeTab === 'home' && (
          <HomeView
            brands={brands}
            products={products}
            categories={CATEGORIES}
            loading={loadingCatalog}
            error={catalogError}
            onRetry={() => void loadMarketplaceCatalog()}
            onExploreCollections={handleExploreCollections}
            onSelectCategory={handleSelectCategory}
            onSelectBrand={handleSelectBrand}
            onSelectProduct={handleSelectProduct}
          />
        )}

        {activeTab === 'discover' && (
          <DiscoverView
            products={products}
            brands={brands}
            categories={CATEGORIES}
            loading={loadingCatalog}
            error={catalogError}
            onRetry={() => void loadMarketplaceCatalog()}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            selectedBrandId={selectedBrandId}
            onSelectBrandId={setSelectedBrandId}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            pricePreset={pricePreset}
            onPricePresetChange={setPricePreset}
            minPrice={minPrice}
            maxPrice={maxPrice}
            onMinPriceChange={setMinPrice}
            onMaxPriceChange={setMaxPrice}
            sortBy={sortBy}
            onSortChange={setSortBy}
            onSelectProduct={handleSelectProduct}
          />
        )}

        {activeTab === 'product' && activeProductId && (
          <ProductDetailPage
            key={activeProductId}
            productId={activeProductId}
            initialProduct={matchedActiveProduct}
            onBackToDiscover={() => handleNavigate('discover')}
            onSelectCategory={handleSelectCategory}
            onOpenBrand={handleSelectBrand}
            onSelectProduct={handleSelectProduct}
            onAddToBag={handleAddToBag}
            onCatalogRefresh={() => void loadMarketplaceCatalog()}
          />
        )}

        {activeTab === 'brands' && (
          <BrandsView
            brands={brands}
            products={products}
            loadingDirectory={loadingCatalog}
            directoryError={catalogError}
            onRetryDirectory={() => void loadMarketplaceCatalog()}
            activeBrandKey={activeBrandSlug}
            onSelectBrand={handleSelectBrand}
            onSelectProduct={handleSelectProduct}
          />
        )}

        {activeTab === 'account' && (
          <AccountView
            products={products}
            onPreviewStorefront={handleSelectBrand}
            onSelectProduct={handleSelectProduct}
            onRefreshCatalog={() => void loadMarketplaceCatalog()}
            onOpenAdminPanel={() => handleNavigate('admin')}
          />
        )}

        {activeTab === 'admin' && (
          <AdminDashboardView
            onUnauthorizedRedirect={() => handleNavigate('home')}
            onOpenBrandStorefront={handleSelectBrand}
            onRefreshCatalog={() => void loadMarketplaceCatalog()}
          />
        )}
      </main>

      <footer className="border-t border-[#E5E2DC] bg-[#FAF9F6]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <span className="font-serif text-xl tracking-[0.06em] uppercase text-[#1A1A1A] block mb-1">
              Zopzo
            </span>
            <p className="text-[12px] text-[#5C5852]">
              Curated independent Indian fashion labels · Kochi, Jaipur, Mumbai &amp; Bengaluru
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-[12px] text-[#5C5852]">
            <button
              type="button"
              onClick={() => handleNavigate('discover')}
              className="hover:text-[#1A1A1A] transition-colors"
            >
              Discover
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('brands')}
              className="hover:text-[#1A1A1A] transition-colors"
            >
              Brands
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('account')}
              className="hover:text-[#1A1A1A] transition-colors"
            >
              Seller Dashboard
            </button>
            {isAdminUser && (
              <button
                type="button"
                onClick={() => handleNavigate('admin')}
                className="hover:text-[#1A1A1A] transition-colors"
              >
                Admin Panel
              </button>
            )}
          </div>
        </div>
      </footer>

      <MobileBottomNav activeTab={activeTab} onNavigate={handleNavigate} />

      <BagDrawer
        open={bagOpen}
        items={bagItems}
        onClose={() => setBagOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
      />
    </div>
  );
}
