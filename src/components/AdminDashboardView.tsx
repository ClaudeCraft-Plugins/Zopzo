import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  LogOut,
  Search,
  Shield,
  Star,
  Trash2,
} from 'lucide-react';
import {
  AdminOrderOverview,
  AdminProductRecord,
  ProductReportRecord,
  SellerBrand,
  SellerProfile,
} from '../types';
import { formatINR } from '../data/mockData.js';
import {
  fetchAdminBrands,
  fetchAdminOrders,
  fetchAdminProducts,
  fetchAdminReports,
  markReportResolved,
  removeAdminProduct,
  setAdminProductPublished,
  setBrandApproval,
  toggleBrandFeatured,
  verifyAdminAccess,
} from '../services/adminService';
import { signOutSeller } from '../services/sellerService';
import { BrandMark } from './BrandMark';
import { AtelierPlate } from './AtelierPlate';

interface AdminDashboardViewProps {
  onUnauthorizedRedirect: () => void;
  onOpenBrandStorefront: (brandSlug: string) => void;
  onRefreshCatalog: () => void;
}

type AdminTab = 'sellers' | 'products' | 'orders' | 'reports';

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  onUnauthorizedRedirect,
  onOpenBrandStorefront,
  onRefreshCatalog,
}) => {
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [adminProfile, setAdminProfile] = useState<SellerProfile | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>('sellers');

  const [brands, setBrands] = useState<SellerBrand[]>([]);
  const [products, setProducts] = useState<AdminProductRecord[]>([]);
  const [orders, setOrders] = useState<AdminOrderOverview[]>([]);
  const [reports, setReports] = useState<ProductReportRecord[]>([]);

  const [loadingData, setLoadingData] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const [busyBrandId, setBusyBrandId] = useState<string | null>(null);
  const [busyProductId, setBusyProductId] = useState<string | null>(null);
  const [busyReportId, setBusyReportId] = useState<string | null>(null);
  const [removingProduct, setRemovingProduct] =
    useState<AdminProductRecord | null>(null);

  const [productSearch, setProductSearch] = useState('');
  const [productVisibilityFilter, setProductVisibilityFilter] = useState<
    'all' | 'published' | 'hidden'
  >('all');

  const loadAdminWorkspace = useCallback(async () => {
    setLoadingData(true);
    setErrorMsg(null);
    try {
      const [brandRows, productRows, orderRows, reportRows] = await Promise.all(
        [
          fetchAdminBrands(),
          fetchAdminProducts(),
          fetchAdminOrders(),
          fetchAdminReports(),
        ]
      );
      setBrands(brandRows);
      setProducts(productRows);
      setOrders(orderRows);
      setReports(reportRows);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to load admin workspace.'
      );
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const guard = async () => {
      setCheckingAuth(true);
      try {
        const { isAdmin, profile } = await verifyAdminAccess();
        if (!active) return;
        if (!isAdmin || !profile) {
          onUnauthorizedRedirect();
          return;
        }
        setAdminProfile(profile);
        setCheckingAuth(false);
        void loadAdminWorkspace();
      } catch {
        if (active) {
          onUnauthorizedRedirect();
        }
      }
    };
    void guard();
    return () => {
      active = false;
    };
  }, [loadAdminWorkspace, onUnauthorizedRedirect]);

  const handleSignOut = async () => {
    try {
      await signOutSeller();
      onUnauthorizedRedirect();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to sign out.');
    }
  };

  const handleBrandApproval = async (brand: SellerBrand, approve: boolean) => {
    setBusyBrandId(brand.id);
    setErrorMsg(null);
    setStatusNotice(null);
    try {
      const updated = await setBrandApproval(brand.id, approve);
      setBrands((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
      onRefreshCatalog();
      setStatusNotice(
        approve
          ? `${brand.name} approved and live on Zopzo.`
          : `${brand.name} moved to suspended / pending status.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to update brand approval.'
      );
    } finally {
      setBusyBrandId(null);
    }
  };

  const handleToggleFeatured = async (brand: SellerBrand) => {
    if (!brand.is_approved) return;
    setBusyBrandId(brand.id);
    setErrorMsg(null);
    setStatusNotice(null);
    try {
      const updated = await toggleBrandFeatured(brand.id, !brand.is_featured);
      setBrands((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
      onRefreshCatalog();
      setStatusNotice(
        updated.is_featured
          ? `${brand.name} featured on the Homepage.`
          : `${brand.name} removed from Homepage Featured Brands.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to update featured status.'
      );
    } finally {
      setBusyBrandId(null);
    }
  };

  const handleToggleProductVisibility = async (item: AdminProductRecord) => {
    setBusyProductId(item.id);
    setErrorMsg(null);
    setStatusNotice(null);
    try {
      const nextPublished = !item.is_published;
      await setAdminProductPublished(item.id, nextPublished);
      setProducts((prev) =>
        prev.map((p) =>
          p.id === item.id ? { ...p, is_published: nextPublished } : p
        )
      );
      onRefreshCatalog();
      setStatusNotice(
        nextPublished
          ? `${item.name} republished.`
          : `${item.name} unpublished from public catalog.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to update product visibility.'
      );
    } finally {
      setBusyProductId(null);
    }
  };

  const handleConfirmRemoveProduct = async () => {
    if (!removingProduct) return;
    setBusyProductId(removingProduct.id);
    setErrorMsg(null);
    setStatusNotice(null);
    try {
      await removeAdminProduct(removingProduct.id);
      setProducts((prev) => prev.filter((p) => p.id !== removingProduct.id));
      setStatusNotice(`${removingProduct.name} permanently removed.`);
      setRemovingProduct(null);
      onRefreshCatalog();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to remove product.'
      );
      setRemovingProduct(null);
    } finally {
      setBusyProductId(null);
    }
  };

  const handleResolveReport = async (report: ProductReportRecord) => {
    if (!adminProfile) return;
    setBusyReportId(report.id);
    setErrorMsg(null);
    setStatusNotice(null);
    try {
      const nextStatus = report.status === 'open' ? 'resolved' : 'open';
      const updated = await markReportResolved(
        report.id,
        adminProfile.id,
        nextStatus
      );
      setReports((prev) =>
        prev.map((r) => (r.id === updated.id ? updated : r))
      );
      setStatusNotice(
        nextStatus === 'resolved'
          ? `Report for ${report.product_name} marked resolved.`
          : `Report for ${report.product_name} reopened.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to update report status.'
      );
    } finally {
      setBusyReportId(null);
    }
  };

  if (checkingAuth || !adminProfile) {
    return (
      <section className="py-12 max-w-6xl mx-auto px-4 sm:px-6 lg:px-10">
        <div className="border border-[#E5E2DC] bg-[#FAF9F6] p-8 animate-pulse space-y-4">
          <div className="h-3 w-36 bg-[#E5E2DC]" />
          <div className="h-8 w-64 bg-[#EFECE5]" />
        </div>
      </section>
    );
  }

  const pendingBrands = brands.filter((b) => !b.is_approved);
  const approvedBrands = brands.filter((b) => b.is_approved);
  const openReportsCount = reports.filter((r) => r.status === 'open').length;

  const filteredProducts = products.filter((item) => {
    const q = productSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      item.name.toLowerCase().includes(q) ||
      item.brand_name.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q);

    const matchesVisibility =
      productVisibilityFilter === 'all' ||
      (productVisibilityFilter === 'published' && item.is_published) ||
      (productVisibilityFilter === 'hidden' && !item.is_published);

    return matchesSearch && matchesVisibility;
  });

  return (
    <section className="py-8 sm:py-12">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 space-y-8">
        {/* Top Admin Header */}
        <div className="border-b border-[#E5E2DC] pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-[12px] tracking-[0.14em] uppercase text-[#5C5852] mb-2">
              <Shield className="w-3.5 h-3.5 text-[#1A1A1A]" strokeWidth={1.5} />
              <span>Founder Admin Panel · {adminProfile.email}</span>
            </div>
            <h1 className="font-serif text-3xl sm:text-4xl font-normal text-[#1A1A1A]">
              Marketplace Governance
            </h1>
          </div>

          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="min-h-[40px] px-4 py-2 border border-[#E5E2DC] bg-[#FAF9F6] text-[13px] font-medium text-[#1A1A1A] hover:border-[#1A1A1A] transition-colors inline-flex items-center gap-2 self-start sm:self-auto"
          >
            <LogOut className="w-4 h-4" strokeWidth={1.5} />
            <span>Sign Out</span>
          </button>
        </div>

        {/* Pilot Traction Summary Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="border border-[#E5E2DC] bg-[#FAF9F6] p-5">
            <span className="block text-[11px] uppercase tracking-[0.12em] text-[#5C5852] mb-1.5">
              Approved Brands
            </span>
            <span className="font-serif text-3xl text-[#1A1A1A] tabular-nums">
              {loadingData ? '—' : approvedBrands.length}
            </span>
          </div>

          <div className="border border-[#E5E2DC] bg-[#FAF9F6] p-5">
            <span className="block text-[11px] uppercase tracking-[0.12em] text-[#5C5852] mb-1.5">
              Pending Approvals
            </span>
            <span className="font-serif text-3xl text-[#8C6239] tabular-nums">
              {loadingData ? '—' : pendingBrands.length}
            </span>
          </div>

          <div className="border border-[#E5E2DC] bg-[#FAF9F6] p-5">
            <span className="block text-[11px] uppercase tracking-[0.12em] text-[#5C5852] mb-1.5">
              Total Order Requests
            </span>
            <span className="font-serif text-3xl text-[#1A1A1A] tabular-nums">
              {loadingData ? '—' : orders.length}
            </span>
          </div>

          <div className="border border-[#E5E2DC] bg-[#FAF9F6] p-5">
            <span className="block text-[11px] uppercase tracking-[0.12em] text-[#5C5852] mb-1.5">
              Open Reports
            </span>
            <span className="font-serif text-3xl text-[#1A1A1A] tabular-nums">
              {loadingData ? '—' : openReportsCount}
            </span>
          </div>
        </div>

        {/* 4 Clean Admin Tabs */}
        <div
          role="tablist"
          aria-label="Admin management tabs"
          className="flex items-center gap-2 overflow-x-auto no-scrollbar border-b border-[#E5E2DC]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'sellers'}
            onClick={() => setActiveTab('sellers')}
            className={`min-h-[44px] px-5 py-2.5 text-[13px] font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
              activeTab === 'sellers'
                ? 'border-[#1A1A1A] text-[#1A1A1A]'
                : 'border-transparent text-[#5C5852] hover:text-[#1A1A1A]'
            }`}
          >
            Sellers &amp; Approvals ({brands.length})
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'products'}
            onClick={() => setActiveTab('products')}
            className={`min-h-[44px] px-5 py-2.5 text-[13px] font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
              activeTab === 'products'
                ? 'border-[#1A1A1A] text-[#1A1A1A]'
                : 'border-transparent text-[#5C5852] hover:text-[#1A1A1A]'
            }`}
          >
            Manage Products ({products.length})
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'orders'}
            onClick={() => setActiveTab('orders')}
            className={`min-h-[44px] px-5 py-2.5 text-[13px] font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
              activeTab === 'orders'
                ? 'border-[#1A1A1A] text-[#1A1A1A]'
                : 'border-transparent text-[#5C5852] hover:text-[#1A1A1A]'
            }`}
          >
            All Order Requests ({orders.length})
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'reports'}
            onClick={() => setActiveTab('reports')}
            className={`min-h-[44px] px-5 py-2.5 text-[13px] font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
              activeTab === 'reports'
                ? 'border-[#1A1A1A] text-[#1A1A1A]'
                : 'border-transparent text-[#5C5852] hover:text-[#1A1A1A]'
            }`}
          >
            Reports &amp; Complaints ({openReportsCount} open)
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="border border-[#8C6239] bg-[#F3F0EA] px-4 py-3 flex items-center justify-between gap-4 text-[13px] text-[#1A1A1A]"
          >
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => void loadAdminWorkspace()}
              className="min-h-[36px] px-3 py-1 bg-[#1A1A1A] text-[#FAF9F6] text-xs font-medium shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {statusNotice && (
          <div
            role="status"
            className="border border-[#1A1A1A] bg-[#F3F0EA] px-4 py-3 text-[13px] text-[#1A1A1A] flex items-center gap-2"
          >
            <Check className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            <span>{statusNotice}</span>
          </div>
        )}

        {/* TAB 1: SELLERS & APPROVALS */}
        {activeTab === 'sellers' && (
          <div className="space-y-10">
            {/* Pending Approval Section */}
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <h2 className="font-serif text-2xl font-normal text-[#1A1A1A]">
                  Pending Approval ({pendingBrands.length})
                </h2>
              </div>

              {pendingBrands.length === 0 ? (
                <div className="border border-[#E5E2DC] bg-[#F3F0EA]/60 p-8 text-center text-sm text-[#5C5852]">
                  No brand applications awaiting approval right now.
                </div>
              ) : (
                <div className="divide-y divide-[#E5E2DC] border border-[#E5E2DC] bg-[#FAF9F6]">
                  {pendingBrands.map((b) => (
                    <div
                      key={b.id}
                      className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
                    >
                      <div className="flex items-start gap-4 min-w-0">
                        <BrandMark
                          brandId={b.id}
                          logoUrl={b.logo_url}
                          brandName={b.name}
                          className="w-12 h-12 shrink-0"
                        />
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#5C5852]">
                            <span className="px-2 py-0.5 border border-[#8C6239] text-[#8C6239] text-[10px] uppercase tracking-[0.1em]">
                              Pending Review
                            </span>
                            <span>{b.city || 'India'}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono text-[11px]">/?brand={b.slug}</span>
                          </div>
                          <h3 className="font-serif text-xl text-[#1A1A1A]">
                            {b.name}
                          </h3>
                          <p className="text-[13px] text-[#5C5852] leading-relaxed max-w-2xl">
                            {b.description}
                          </p>
                          <p className="text-[12px] text-[#5C5852]">
                            {b.contact_email} · {b.whatsapp_number}
                            {b.instagram_url ? ` · ${b.instagram_url}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <button
                          type="button"
                          disabled={busyBrandId === b.id}
                          onClick={() => void handleBrandApproval(b, true)}
                          className="min-h-[42px] px-5 py-2 bg-[#1A1A1A] text-[#FAF9F6] text-[12px] font-medium hover:bg-[#333333] transition-colors disabled:opacity-50"
                        >
                          Approve Seller
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Approved Brands Section */}
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <h2 className="font-serif text-2xl font-normal text-[#1A1A1A]">
                  Approved Brands ({approvedBrands.length})
                </h2>
                <span className="text-[12px] text-[#5C5852]">
                  Featured brands appear in the Homepage &ldquo;Featured Independent Brands&rdquo; row.
                </span>
              </div>

              {approvedBrands.length === 0 ? (
                <div className="border border-[#E5E2DC] bg-[#F3F0EA]/60 p-8 text-center text-sm text-[#5C5852]">
                  No approved brands yet.
                </div>
              ) : (
                <div className="divide-y divide-[#E5E2DC] border border-[#E5E2DC] bg-[#FAF9F6]">
                  {approvedBrands.map((b) => (
                    <div
                      key={b.id}
                      className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
                    >
                      <div className="flex items-start gap-4 min-w-0">
                        <BrandMark
                          brandId={b.id}
                          logoUrl={b.logo_url}
                          brandName={b.name}
                          className="w-12 h-12 shrink-0"
                        />
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#5C5852]">
                            <span className="px-2 py-0.5 border border-[#1A1A1A] text-[#1A1A1A] text-[10px] uppercase tracking-[0.1em]">
                              Approved
                            </span>
                            {b.is_featured && (
                              <span className="px-2 py-0.5 bg-[#1A1A1A] text-[#FAF9F6] text-[10px] uppercase tracking-[0.1em]">
                                Featured on Home
                              </span>
                            )}
                            <span>{b.city || 'India'}</span>
                          </div>
                          <h3 className="font-serif text-xl text-[#1A1A1A]">
                            {b.name}
                          </h3>
                          <p className="text-[12px] text-[#5C5852]">
                            {b.contact_email} · {b.whatsapp_number}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <button
                          type="button"
                          disabled={busyBrandId === b.id}
                          onClick={() => void handleToggleFeatured(b)}
                          className={`min-h-[40px] px-3.5 py-2 border text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 ${
                            b.is_featured
                              ? 'border-[#1A1A1A] bg-[#1A1A1A] text-[#FAF9F6]'
                              : 'border-[#E5E2DC] bg-[#FAF9F6] text-[#1A1A1A] hover:border-[#1A1A1A]'
                          }`}
                        >
                          <Star className="w-3.5 h-3.5" strokeWidth={1.5} />
                          <span>{b.is_featured ? 'Featured' : 'Feature on Home'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onOpenBrandStorefront(b.slug)}
                          className="min-h-[40px] px-3.5 py-2 border border-[#E5E2DC] text-[12px] font-medium text-[#1A1A1A] hover:border-[#1A1A1A] inline-flex items-center gap-1.5"
                        >
                          <span>Storefront</span>
                          <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />
                        </button>

                        <button
                          type="button"
                          disabled={busyBrandId === b.id}
                          onClick={() => void handleBrandApproval(b, false)}
                          className="min-h-[40px] px-3.5 py-2 border border-[#E5E2DC] text-[12px] font-medium text-[#8C6239] hover:border-[#8C6239] transition-colors disabled:opacity-50"
                        >
                          Suspend
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: MANAGE PRODUCTS */}
        {activeTab === 'products' && (
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="relative flex-1 max-w-md">
                <Search
                  className="w-4 h-4 text-[#5C5852] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  strokeWidth={1.5}
                />
                <input
                  type="search"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Search listings by product, brand, or category..."
                  className="w-full min-h-[44px] pl-10 pr-4 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm"
                />
              </div>

              <div className="flex items-center gap-2">
                {(['all', 'published', 'hidden'] as const).map((filterKey) => (
                  <button
                    key={filterKey}
                    type="button"
                    onClick={() => setProductVisibilityFilter(filterKey)}
                    className={`min-h-[40px] px-4 py-1.5 text-[12px] font-medium capitalize border transition-colors ${
                      productVisibilityFilter === filterKey
                        ? 'bg-[#1A1A1A] text-[#FAF9F6] border-[#1A1A1A]'
                        : 'bg-[#FAF9F6] text-[#5C5852] border-[#E5E2DC] hover:border-[#1A1A1A]'
                    }`}
                  >
                    {filterKey}
                  </button>
                ))}
              </div>
            </div>

            {filteredProducts.length === 0 ? (
              <div className="border border-[#E5E2DC] bg-[#F3F0EA]/60 p-10 text-center text-sm text-[#5C5852]">
                No products match your search criteria.
              </div>
            ) : (
              <div className="divide-y divide-[#E5E2DC] border border-[#E5E2DC] bg-[#FAF9F6]">
                {filteredProducts.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-4 min-w-0">
                      <div className="w-14 aspect-[4/5] bg-[#F3F0EA] border border-[#E5E2DC] overflow-hidden shrink-0">
                        {item.images[0] ? (
                          <img
                            src={item.images[0]}
                            alt={item.name}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <AtelierPlate variant="kurta" title={item.name} />
                        )}
                      </div>

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-[0.1em] text-[#5C5852]">
                          <span>{item.brand_name}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.category}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              item.is_published ? 'text-[#1A1A1A]' : 'text-[#8C6239]'
                            }
                          >
                            {item.is_published ? 'Published' : 'Unpublished'}
                          </span>
                        </div>
                        <h3 className="font-serif text-xl text-[#1A1A1A] leading-snug">
                          {item.name}
                        </h3>
                        <p className="text-[13px] text-[#1A1A1A] tabular-nums">
                          {formatINR(item.price)} · Stock: {item.stock_count}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        disabled={busyProductId === item.id}
                        onClick={() => void handleToggleProductVisibility(item)}
                        className="min-h-[40px] px-3.5 py-2 border border-[#E5E2DC] text-[12px] font-medium text-[#1A1A1A] hover:border-[#1A1A1A] inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        {item.is_published ? (
                          <>
                            <EyeOff className="w-3.5 h-3.5" strokeWidth={1.5} />
                            <span>Unpublish</span>
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5" strokeWidth={1.5} />
                            <span>Republish</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={busyProductId === item.id}
                        onClick={() => setRemovingProduct(item)}
                        className="min-h-[40px] px-3.5 py-2 border border-[#E5E2DC] text-[12px] font-medium text-[#8C6239] hover:border-[#8C6239] inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: ALL ORDER REQUESTS (READ-ONLY) */}
        {activeTab === 'orders' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <h2 className="font-serif text-2xl font-normal text-[#1A1A1A]">
                  Platform Order Overview
                </h2>
                <p className="text-[13px] text-[#5C5852]">
                  Read-only traction ledger across all independent labels (pilot goal:
                  10–15 active sellers and 20–30 completed orders).
                </p>
              </div>
              <span className="text-[12px] text-[#5C5852] tabular-nums">
                {orders.filter((o) => o.status === 'confirmed' || o.status === 'shipped').length}{' '}
                confirmed/shipped of {orders.length} total
              </span>
            </div>

            {orders.length === 0 ? (
              <div className="border border-[#E5E2DC] bg-[#F3F0EA]/60 p-10 text-center text-sm text-[#5C5852]">
                No order requests recorded on the platform yet.
              </div>
            ) : (
              <div className="overflow-x-auto border border-[#E5E2DC] bg-[#FAF9F6]">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead>
                    <tr className="border-b border-[#E5E2DC] bg-[#F3F0EA]/60 text-[11px] uppercase tracking-[0.1em] text-[#5C5852]">
                      <th className="py-3.5 px-4 font-medium">Order Code</th>
                      <th className="py-3.5 px-4 font-medium">Brand</th>
                      <th className="py-3.5 px-4 font-medium">Product</th>
                      <th className="py-3.5 px-4 font-medium">City</th>
                      <th className="py-3.5 px-4 font-medium">Status</th>
                      <th className="py-3.5 px-4 font-medium text-right">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E2DC]">
                    {orders.map((ord) => (
                      <tr key={ord.id}>
                        <td className="py-3.5 px-4 font-medium text-[#1A1A1A] tabular-nums whitespace-nowrap">
                          {ord.order_code}
                        </td>
                        <td className="py-3.5 px-4 text-[#1A1A1A] whitespace-nowrap">
                          {ord.brand_name}
                        </td>
                        <td className="py-3.5 px-4 text-[#5C5852]">
                          {ord.product_name} ({ord.selected_size} × {ord.quantity})
                        </td>
                        <td className="py-3.5 px-4 text-[#5C5852] whitespace-nowrap">
                          {ord.city}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="px-2 py-0.5 border border-[#E5E2DC] text-[11px] uppercase tracking-[0.08em] text-[#1A1A1A]">
                            {ord.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right text-[#5C5852] tabular-nums whitespace-nowrap">
                          {new Date(ord.created_at).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: REPORTS & COMPLAINTS */}
        {activeTab === 'reports' && (
          <div className="space-y-4">
            <div>
              <h2 className="font-serif text-2xl font-normal text-[#1A1A1A]">
                Reports &amp; Complaints
              </h2>
              <p className="text-[13px] text-[#5C5852]">
                Review product or seller flags submitted by shoppers and mark cases resolved.
              </p>
            </div>

            {reports.length === 0 ? (
              <div className="border border-[#E5E2DC] bg-[#F3F0EA]/60 p-10 text-center text-sm text-[#5C5852]">
                No reports or complaints have been submitted.
              </div>
            ) : (
              <div className="divide-y divide-[#E5E2DC] border border-[#E5E2DC] bg-[#FAF9F6]">
                {reports.map((rep) => (
                  <div
                    key={rep.id}
                    className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-[0.1em]">
                        <span
                          className={`px-2 py-0.5 border ${
                            rep.status === 'open'
                              ? 'border-[#8C6239] text-[#8C6239]'
                              : 'border-[#1A1A1A] text-[#1A1A1A]'
                          }`}
                        >
                          {rep.status}
                        </span>
                        <span className="text-[#5C5852] tabular-nums">
                          {new Date(rep.created_at).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      </div>

                      <h3 className="font-serif text-xl text-[#1A1A1A]">
                        {rep.product_name}{' '}
                        <span className="text-sm font-sans text-[#5C5852] font-normal">
                          by {rep.brand_name}
                        </span>
                      </h3>

                      <p className="text-[13px] font-medium text-[#1A1A1A]">
                        Reason: {rep.reason}
                      </p>

                      {rep.comment && (
                        <p className="text-[13px] text-[#5C5852] italic leading-relaxed">
                          &ldquo;{rep.comment}&rdquo;
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setProductSearch(rep.product_name);
                          setActiveTab('products');
                        }}
                        className="min-h-[40px] px-3.5 py-2 border border-[#E5E2DC] text-[12px] font-medium text-[#1A1A1A] hover:border-[#1A1A1A]"
                      >
                        Inspect Product
                      </button>

                      <button
                        type="button"
                        disabled={busyReportId === rep.id}
                        onClick={() => void handleResolveReport(rep)}
                        className={`min-h-[40px] px-4 py-2 text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 ${
                          rep.status === 'open'
                            ? 'bg-[#1A1A1A] text-[#FAF9F6] hover:bg-[#333333]'
                            : 'border border-[#E5E2DC] text-[#5C5852] hover:border-[#1A1A1A] hover:text-[#1A1A1A]'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" strokeWidth={1.75} />
                        <span>
                          {rep.status === 'open' ? 'Mark Resolved' : 'Reopen'}
                        </span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Confirm Product Removal Modal */}
      {removingProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-remove-title"
          onClick={() => setRemovingProduct(null)}
        >
          <div
            className="w-full max-w-md bg-[#FAF9F6] border border-[#E5E2DC] p-6 sm:p-7"
            onClick={(e) => e.stopPropagation()}
          >
            <h2
              id="admin-remove-title"
              className="font-serif text-2xl text-[#1A1A1A] mb-2"
            >
              Remove Listing?
            </h2>
            <p className="text-sm text-[#5C5852] leading-relaxed mb-6">
              Permanently remove{' '}
              <strong className="text-[#1A1A1A]">{removingProduct.name}</strong> by{' '}
              {removingProduct.brand_name}? If existing orders reference this item,
              unpublishing it is recommended instead.
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setRemovingProduct(null)}
                className="min-h-[42px] px-4 py-2 border border-[#E5E2DC] text-[13px] font-medium text-[#1A1A1A] hover:border-[#1A1A1A]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyProductId === removingProduct.id}
                onClick={() => void handleConfirmRemoveProduct()}
                className="min-h-[42px] px-5 py-2 bg-[#1A1A1A] text-[#FAF9F6] text-[13px] font-medium hover:bg-[#333333] disabled:opacity-50"
              >
                {busyProductId === removingProduct.id ? 'Removing...' : 'Confirm Remove'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
