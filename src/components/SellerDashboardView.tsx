import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  LogOut,
  MessageCircle,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  OrderStatus,
  Product,
  SellerBrand,
  SellerOrderRecord,
  SellerProductRecord,
  SellerProfile,
} from '../types';
import { formatINR } from '../data/mockData.js';
import {
  cleanupBrandLogoUrl,
  createSellerBrandAfterAuth,
  deleteSellerProduct,
  fetchSellerOrders,
  fetchSellerProducts,
  signOutSeller,
  toggleSellerProductPublish,
  updateSellerBrand,
  updateSellerOrderStatus,
  uploadBrandLogo,
} from '../services/sellerService';
import { MAX_RAW_IMAGE_BYTES } from '../utils/imageCompression';
import {
  buildWhatsAppUrl,
  normalizeIndianPhone,
  normalizeInstagramInput,
} from '../utils/validation';
import { BrandMark } from './BrandMark';
import { AtelierPlate } from './AtelierPlate';
import { SellerProductFormModal } from './SellerProductFormModal';

interface SellerDashboardViewProps {
  profile: SellerProfile | null;
  brand: SellerBrand | null;
  products: Product[];
  onBrandUpdated: (brand: SellerBrand) => void;
  onSignedOut: () => void;
  onPreviewStorefront: (brandSlug: string) => void;
  onSelectProduct: (product: Product) => void;
  onRefreshCatalog: () => void;
}

type DashboardTab = 'products' | 'orders' | 'profile';

export const SellerDashboardView: React.FC<SellerDashboardViewProps> = ({
  profile,
  brand,
  products: _publicProducts,
  onBrandUpdated,
  onSignedOut,
  onPreviewStorefront,
  onSelectProduct: _onSelectProduct,
  onRefreshCatalog,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<DashboardTab>('products');

  // Seller Inventory & Orders state (strictly seller_id scoped)
  const [sellerProducts, setSellerProducts] = useState<SellerProductRecord[]>([]);
  const [sellerOrders, setSellerOrders] = useState<SellerOrderRecord[]>([]);
  const [loadingWorkspace, setLoadingWorkspace] = useState<boolean>(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

  // Add/Edit Product Modal + Delete Confirmation state
  const [productModalOpen, setProductModalOpen] = useState<boolean>(false);
  const [editingProduct, setEditingProduct] = useState<SellerProductRecord | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<SellerProductRecord | null>(null);
  const [deletePending, setDeletePending] = useState<boolean>(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [orderNotice, setOrderNotice] = useState<string | null>(null);

  // Brand Profile Editor state
  const [city, setCity] = useState(brand?.city ?? 'Kochi, Kerala');
  const [description, setDescription] = useState(brand?.description ?? '');
  const [instagramInput, setInstagramInput] = useState(brand?.instagram_url ?? '');
  const [whatsappInput, setWhatsappInput] = useState(brand?.whatsapp_number ?? '');
  const [contactEmail, setContactEmail] = useState(
    brand?.contact_email ?? profile?.email ?? ''
  );
  const [logoUrl, setLogoUrl] = useState<string | null>(brand?.logo_url ?? null);
  const [newBrandName, setNewBrandName] = useState('');

  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logoCompressionNote, setLogoCompressionNote] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const sellerId = profile?.id ?? brand?.seller_id ?? '';

  const loadSellerWorkspace = useCallback(async () => {
    if (!brand || !brand.is_approved || !sellerId) return;
    setLoadingWorkspace(true);
    setWorkspaceError(null);
    try {
      const [prods, ords] = await Promise.all([
        fetchSellerProducts(sellerId, brand.id),
        fetchSellerOrders(sellerId),
      ]);
      setSellerProducts(prods);
      setSellerOrders(ords);
    } catch (err) {
      setWorkspaceError(
        err instanceof Error ? err.message : 'Unable to load your studio inventory.'
      );
    } finally {
      setLoadingWorkspace(false);
    }
  }, [brand, sellerId]);

  useEffect(() => {
    void loadSellerWorkspace();
  }, [loadSellerWorkspace]);

  const handleSignOut = async () => {
    try {
      await signOutSeller();
      onSignedOut();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to sign out.');
    }
  };

  const handleLogoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !brand) return;

    setErrorMsg(null);
    setSaveMessage(null);
    setLogoCompressionNote(null);

    if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.type.toLowerCase())) {
      setErrorMsg('Only JPG, PNG, and WebP images are allowed.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    if (file.size > MAX_RAW_IMAGE_BYTES) {
      setErrorMsg('Image is too large. Please select an image under 8 MB.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    const previousLogoUrl = logoUrl;
    let uploadedPublicUrl: string | null = null;
    setUploadingLogo(true);

    try {
      const { publicUrl, savedPercent, compressedBytes } = await uploadBrandLogo(
        brand.seller_id,
        file
      );
      uploadedPublicUrl = publicUrl;
      setLogoUrl(publicUrl);

      const updated = await updateSellerBrand(brand.id, brand.seller_id, {
        description,
        city,
        instagram_url: instagramInput,
        whatsapp_number: whatsappInput,
        contact_email: contactEmail,
        logo_url: publicUrl,
      });

      if (previousLogoUrl && previousLogoUrl !== publicUrl) {
        await cleanupBrandLogoUrl(previousLogoUrl);
      }

      onBrandUpdated(updated);
      onRefreshCatalog();
      const sizeKb = Math.max(1, Math.round(compressedBytes / 1024));
      setLogoCompressionNote(
        savedPercent > 0
          ? `Logo compressed to ${sizeKb} KB (${savedPercent}% smaller) and saved.`
          : `Brand logo (${sizeKb} KB) uploaded and saved.`
      );
    } catch (err) {
      if (uploadedPublicUrl && uploadedPublicUrl !== previousLogoUrl) {
        await cleanupBrandLogoUrl(uploadedPublicUrl);
      }
      setLogoUrl(previousLogoUrl);
      setErrorMsg(err instanceof Error ? err.message : 'Logo upload failed.');
    } finally {
      setUploadingLogo(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleSaveBrandProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!brand) return;

    setErrorMsg(null);
    setSaveMessage(null);

    if (!city.trim()) {
      setErrorMsg('City / origin cannot be empty.');
      return;
    }

    const instaCheck = normalizeInstagramInput(instagramInput);
    if (!instaCheck.valid) {
      setErrorMsg(instaCheck.error ?? 'Enter a valid Instagram URL or @handle.');
      return;
    }

    const phoneCheck = normalizeIndianPhone(whatsappInput);
    if (!phoneCheck.valid) {
      setErrorMsg(phoneCheck.error ?? 'Enter a valid 10-digit Indian WhatsApp number.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) {
      setErrorMsg('Enter a valid contact email.');
      return;
    }

    if (description.trim().length < 20) {
      setErrorMsg('Brand description should be at least 20 characters.');
      return;
    }

    setSaving(true);
    try {
      const updated = await updateSellerBrand(brand.id, brand.seller_id, {
        description: description.trim(),
        city: city.trim(),
        instagram_url: instaCheck.url,
        whatsapp_number: phoneCheck.formatted,
        contact_email: contactEmail.trim(),
        logo_url: logoUrl,
      });
      setInstagramInput(updated.instagram_url);
      setWhatsappInput(updated.whatsapp_number);
      onBrandUpdated(updated);
      onRefreshCatalog();
      setSaveMessage('Brand profile details saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save brand updates.');
    } finally {
      setSaving(false);
    }
  };

  const handleCompleteOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;

    setErrorMsg(null);
    if (newBrandName.trim().length < 2) {
      setErrorMsg('Please enter your brand name.');
      return;
    }
    const instaCheck = normalizeInstagramInput(instagramInput);
    if (!instaCheck.valid) {
      setErrorMsg(instaCheck.error ?? 'Enter a valid Instagram handle.');
      return;
    }
    const phoneCheck = normalizeIndianPhone(whatsappInput);
    if (!phoneCheck.valid) {
      setErrorMsg(phoneCheck.error ?? 'Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (description.trim().length < 20) {
      setErrorMsg('Please enter a short brand description (at least 20 characters).');
      return;
    }

    setSaving(true);
    try {
      const result = await createSellerBrandAfterAuth(profile.id, profile.email, {
        fullName: profile.full_name || 'Studio Founder',
        brandName: newBrandName.trim(),
        city: city.trim(),
        instagramUrl: instaCheck.url,
        whatsappNumber: phoneCheck.formatted,
        description: description.trim(),
      });
      onBrandUpdated(result.brand);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not create brand profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (item: SellerProductRecord) => {
    setWorkspaceError(null);
    setTogglingId(item.id);
    try {
      const updated = await toggleSellerProductPublish(
        item.id,
        item.seller_id,
        !item.is_published
      );
      setSellerProducts((prev) =>
        prev.map((p) => (p.id === updated.id ? updated : p))
      );
      onRefreshCatalog();
    } catch (err) {
      setWorkspaceError(
        err instanceof Error ? err.message : 'Unable to change publish state.'
      );
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingProduct) return;
    setDeletePending(true);
    setWorkspaceError(null);
    try {
      await deleteSellerProduct(deletingProduct.id, deletingProduct.seller_id);
      setSellerProducts((prev) =>
        prev.filter((p) => p.id !== deletingProduct.id)
      );
      setDeletingProduct(null);
      onRefreshCatalog();
    } catch (err) {
      setWorkspaceError(
        err instanceof Error ? err.message : 'Unable to delete product.'
      );
    } finally {
      setDeletePending(false);
    }
  };

  const handleOrderStatusChange = async (
    order: SellerOrderRecord,
    nextStatus: OrderStatus
  ) => {
    if (order.status === nextStatus) return;
    setUpdatingOrderId(order.id);
    setWorkspaceError(null);
    setOrderNotice(null);

    try {
      const updated = await updateSellerOrderStatus(
        order.id,
        order.seller_id,
        nextStatus
      );
      setSellerOrders((prev) =>
        prev.map((o) => (o.id === updated.id ? updated : o))
      );

      if (
        (order.status !== 'cancelled' && nextStatus === 'cancelled') ||
        (order.status === 'cancelled' && nextStatus !== 'cancelled')
      ) {
        if (brand && sellerId) {
          const refreshedProducts = await fetchSellerProducts(sellerId, brand.id);
          setSellerProducts(refreshedProducts);
        }
        onRefreshCatalog();

        if (nextStatus === 'cancelled') {
          setOrderNotice(
            `Order ${order.order_code} marked Cancelled and ${order.quantity} unit(s) restored to inventory.`
          );
        } else {
          setOrderNotice(
            `Order ${order.order_code} reactivated to ${nextStatus} and stock updated.`
          );
        }
      } else {
        setOrderNotice(
          `Order ${order.order_code} updated to ${nextStatus}.`
        );
      }
    } catch (err) {
      setWorkspaceError(
        err instanceof Error ? err.message : 'Unable to update order status.'
      );
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const shareableUrl =
    brand && typeof window !== 'undefined'
      ? `${window.location.origin}/?brand=${brand.slug}`
      : '';

  const handleCopyShareLink = async () => {
    if (!shareableUrl) return;
    try {
      await navigator.clipboard.writeText(shareableUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setErrorMsg('Clipboard access unavailable. Copy the storefront URL directly.');
    }
  };

  // Fallback onboarding if signed in without a brand row yet
  if (!brand) {
    return (
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center justify-between gap-4 mb-6">
          <div>
            <p className="text-[12px] tracking-[0.14em] uppercase text-[#5C5852]">
              Complete Studio Onboarding
            </p>
            <h1 className="font-serif text-3xl text-[#1A1A1A]">
              Register Your Brand Profile
            </h1>
          </div>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="min-h-[40px] px-4 py-2 border border-[#E5E2DC] text-xs font-medium text-[#1A1A1A] hover:border-[#1A1A1A] inline-flex items-center gap-2"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>

        <form
          onSubmit={handleCompleteOnboarding}
          className="border border-[#E5E2DC] bg-[#FAF9F6] p-6 sm:p-8 space-y-4"
        >
          {errorMsg && (
            <div className="border border-[#8C6239] bg-[#F3F0EA] px-4 py-3 text-sm text-[#1A1A1A]">
              {errorMsg}
            </div>
          )}
          <div>
            <label
              htmlFor="onboard-brand-name"
              className="block text-[12px] uppercase tracking-[0.08em] text-[#5C5852] mb-1.5"
            >
              Brand Name *
            </label>
            <input
              id="onboard-brand-name"
              type="text"
              required
              value={newBrandName}
              onChange={(e) => setNewBrandName(e.target.value)}
              className="w-full min-h-[44px] px-3.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="onboard-city"
                className="block text-[12px] uppercase tracking-[0.08em] text-[#5C5852] mb-1.5"
              >
                City *
              </label>
              <input
                id="onboard-city"
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full min-h-[44px] px-3.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="onboard-whatsapp"
                className="block text-[12px] uppercase tracking-[0.08em] text-[#5C5852] mb-1.5"
              >
                WhatsApp Number *
              </label>
              <input
                id="onboard-whatsapp"
                type="tel"
                required
                value={whatsappInput}
                onChange={(e) => setWhatsappInput(e.target.value)}
                placeholder="9847012345"
                className="w-full min-h-[44px] px-3.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm tabular-nums"
              />
            </div>
          </div>
          <div>
            <label
              htmlFor="onboard-insta"
              className="block text-[12px] uppercase tracking-[0.08em] text-[#5C5852] mb-1.5"
            >
              Instagram Handle
            </label>
            <input
              id="onboard-insta"
              type="text"
              value={instagramInput}
              onChange={(e) => setInstagramInput(e.target.value)}
              placeholder="@yourlabel"
              className="w-full min-h-[44px] px-3.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="onboard-desc"
              className="block text-[12px] uppercase tracking-[0.08em] text-[#5C5852] mb-1.5"
            >
              Short Brand Description *
            </label>
            <textarea
              id="onboard-desc"
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full p-3.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[44px] bg-[#1A1A1A] text-[#FAF9F6] text-[13px] font-medium hover:bg-[#333333] transition-colors"
          >
            {saving ? 'Submitting...' : 'Submit Brand for Approval'}
          </button>
        </form>
      </div>
    );
  }

  const brandProfileFormSection = (
    <div className="border border-[#E5E2DC] bg-[#FAF9F6] p-6 sm:p-8">
      <div className="pb-5 border-b border-[#E5E2DC] mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl font-normal text-[#1A1A1A]">
            Brand Profile &amp; Storefront Settings
          </h2>
          <p className="text-[13px] text-[#5C5852] mt-1">
            Logo uploads are automatically compressed client-side before storing in Supabase Storage.
          </p>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mb-6 border border-[#8C6239] bg-[#F3F0EA] px-4 py-3 text-[13px] text-[#1A1A1A]"
        >
          {errorMsg}
        </div>
      )}

      {saveMessage && (
        <div
          role="status"
          className="mb-6 border border-[#1A1A1A] bg-[#F3F0EA] px-4 py-3 text-[13px] text-[#1A1A1A] flex items-center gap-2"
        >
          <Check className="w-4 h-4 shrink-0" strokeWidth={1.75} />
          <span>{saveMessage}</span>
        </div>
      )}

      {/* Logo Upload Row */}
      <div className="pb-6 border-b border-[#E5E2DC] mb-6 flex flex-col sm:flex-row sm:items-center gap-5">
        <BrandMark
          brandId={brand.id}
          logoUrl={logoUrl}
          brandName={brand.name}
          className="w-20 h-20 shrink-0"
        />

        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleLogoFileChange}
              className="sr-only"
              id="brand-logo-upload"
            />
            <label
              htmlFor="brand-logo-upload"
              className="min-h-[42px] px-4 py-2 border border-[#1A1A1A] bg-[#FAF9F6] text-[13px] font-medium text-[#1A1A1A] hover:bg-[#F3F0EA] transition-colors inline-flex items-center gap-2 cursor-pointer"
            >
              <Upload className="w-4 h-4" strokeWidth={1.5} />
              <span>
                {uploadingLogo
                  ? 'Compressing & Uploading...'
                  : logoUrl
                    ? 'Replace Brand Logo (1/1)'
                    : 'Upload Brand Logo'}
              </span>
            </label>
            <span className="text-[12px] text-[#5C5852]">
              JPG, PNG, or WebP · Max 8 MB raw · Compressed to 400px WebP
            </span>
          </div>
          {logoCompressionNote && (
            <p className="text-[12px] text-[#1A1A1A]">{logoCompressionNote}</p>
          )}
        </div>
      </div>

      {/* Editable Brand Details Form */}
      <form onSubmit={handleSaveBrandProfile} className="space-y-5" noValidate>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="edit-brand-city"
              className="block text-[12px] font-medium uppercase tracking-[0.08em] text-[#5C5852] mb-1.5"
            >
              City / Origin *
            </label>
            <input
              id="edit-brand-city"
              type="text"
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full min-h-[44px] px-3.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="edit-contact-email"
              className="block text-[12px] font-medium uppercase tracking-[0.08em] text-[#5C5852] mb-1.5"
            >
              Contact Email *
            </label>
            <input
              id="edit-contact-email"
              type="email"
              required
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              className="w-full min-h-[44px] px-3.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="edit-instagram"
              className="block text-[12px] font-medium uppercase tracking-[0.08em] text-[#5C5852] mb-1.5"
            >
              Instagram Handle or URL
            </label>
            <input
              id="edit-instagram"
              type="text"
              value={instagramInput}
              onChange={(e) => setInstagramInput(e.target.value)}
              placeholder="https://instagram.com/yourlabel"
              className="w-full min-h-[44px] px-3.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="edit-whatsapp"
              className="block text-[12px] font-medium uppercase tracking-[0.08em] text-[#5C5852] mb-1.5"
            >
              WhatsApp Phone Number *
            </label>
            <input
              id="edit-whatsapp"
              type="tel"
              required
              value={whatsappInput}
              onChange={(e) => setWhatsappInput(e.target.value)}
              placeholder="9847012345"
              className="w-full min-h-[44px] px-3.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm tabular-nums"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="edit-brand-bio"
              className="block text-[12px] font-medium uppercase tracking-[0.08em] text-[#5C5852]"
            >
              Brand Bio / Description *
            </label>
            <span className="text-[11px] text-[#5C5852] tabular-nums">
              {description.length}/400
            </span>
          </div>
          <textarea
            id="edit-brand-bio"
            rows={4}
            maxLength={400}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full p-3.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm leading-relaxed"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="min-h-[44px] px-7 py-2.5 bg-[#1A1A1A] text-[#FAF9F6] text-[13px] font-medium hover:bg-[#333333] transition-colors disabled:opacity-50"
        >
          {saving ? 'Saving Changes...' : 'Save Brand Profile'}
        </button>
      </form>
    </div>
  );

  // Pending Approval Screen (Unapproved Seller)
  if (!brand.is_approved) {
    return (
      <div className="space-y-8">
        <div className="border-b border-[#E5E2DC] pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-[12px] tracking-[0.14em] uppercase text-[#5C5852] mb-2">
              Seller Studio Portal · {profile?.email ?? brand.contact_email}
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-normal text-[#1A1A1A]">
              {brand.name}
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

        <div className="border border-[#E5E2DC] bg-[#F3F0EA]/70 p-6 sm:p-8">
          <div className="flex items-start gap-4">
            <Clock className="w-5 h-5 text-[#8C6239] mt-1 shrink-0" strokeWidth={1.5} />
            <div>
              <p className="text-[12px] uppercase tracking-[0.12em] text-[#8C6239] font-medium mb-1">
                Pending Admin Review
              </p>
              <h2 className="font-serif text-2xl text-[#1A1A1A] mb-2">
                Your brand profile is currently under curation review.
              </h2>
              <p className="text-[14px] leading-relaxed text-[#5C5852] max-w-2xl">
                Our editorial team reviews every independent label application for textile
                craft and studio authenticity. While your storefront is awaiting approval,
                you can upload your brand logo and refine your studio details below.
              </p>
              <div className="mt-4 pt-4 border-t border-[#E5E2DC] flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[#5C5852]">
                <span>Reserved Slug: /?brand={brand.slug}</span>
                <span aria-hidden="true">·</span>
                <span>Origin: {brand.city}</span>
              </div>
            </div>
          </div>
        </div>

        {brandProfileFormSection}
      </div>
    );
  }

  // Approved Seller Dashboard Stats
  const totalListed = sellerProducts.length;
  const inStockCount = sellerProducts.filter((p) => p.stock_count > 0).length;
  const pendingOrderCount = sellerOrders.filter((o) => o.status === 'pending').length;

  return (
    <div className="space-y-8">
      {/* Top Studio Header */}
      <div className="border-b border-[#E5E2DC] pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[12px] tracking-[0.14em] uppercase text-[#5C5852] mb-2">
            Seller Studio Portal · {profile?.email ?? brand.contact_email}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-normal text-[#1A1A1A]">
            {brand.name}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onPreviewStorefront(brand.slug)}
            className="min-h-[40px] px-4 py-2 border border-[#E5E2DC] bg-[#FAF9F6] text-[13px] font-medium text-[#1A1A1A] hover:border-[#1A1A1A] transition-colors inline-flex items-center gap-2"
          >
            <span>Preview Storefront</span>
            <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />
          </button>

          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="min-h-[40px] px-4 py-2 border border-[#E5E2DC] bg-[#FAF9F6] text-[13px] font-medium text-[#1A1A1A] hover:border-[#1A1A1A] transition-colors inline-flex items-center gap-2"
          >
            <LogOut className="w-4 h-4" strokeWidth={1.5} />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* 1. Quick Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="border border-[#E5E2DC] bg-[#FAF9F6] p-5">
          <span className="block text-[11px] uppercase tracking-[0.12em] text-[#5C5852] mb-1.5">
            Total Listed Products
          </span>
          <span className="font-serif text-3xl text-[#1A1A1A] tabular-nums">
            {loadingWorkspace ? '—' : totalListed}
          </span>
        </div>

        <div className="border border-[#E5E2DC] bg-[#FAF9F6] p-5">
          <span className="block text-[11px] uppercase tracking-[0.12em] text-[#5C5852] mb-1.5">
            In-Stock Products
          </span>
          <span className="font-serif text-3xl text-[#1A1A1A] tabular-nums">
            {loadingWorkspace ? '—' : inStockCount}
          </span>
        </div>

        <div className="border border-[#E5E2DC] bg-[#FAF9F6] p-5">
          <span className="block text-[11px] uppercase tracking-[0.12em] text-[#5C5852] mb-1.5">
            Pending Order Requests
          </span>
          <span className="font-serif text-3xl text-[#1A1A1A] tabular-nums">
            {loadingWorkspace ? '—' : pendingOrderCount}
          </span>
        </div>
      </div>

      {/* Dashboard Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Seller workspace sections"
        className="flex items-center gap-2 overflow-x-auto no-scrollbar border-b border-[#E5E2DC]"
      >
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
          Products ({totalListed})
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
          Order Requests ({sellerOrders.length})
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'profile'}
          onClick={() => setActiveTab('profile')}
          className={`min-h-[44px] px-5 py-2.5 text-[13px] font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
            activeTab === 'profile'
              ? 'border-[#1A1A1A] text-[#1A1A1A]'
              : 'border-transparent text-[#5C5852] hover:text-[#1A1A1A]'
          }`}
        >
          Storefront Profile
        </button>
      </div>

      {workspaceError && (
        <div
          role="alert"
          className="border border-[#8C6239] bg-[#F3F0EA] px-4 py-3 flex items-center justify-between gap-4 text-[13px] text-[#1A1A1A]"
        >
          <span>{workspaceError}</span>
          <button
            type="button"
            onClick={() => void loadSellerWorkspace()}
            className="min-h-[36px] px-3 py-1 bg-[#1A1A1A] text-[#FAF9F6] text-xs font-medium shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* TAB 1: PRODUCTS INVENTORY LIST */}
      {activeTab === 'products' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-serif text-2xl font-normal text-[#1A1A1A]">
                Product Inventory
              </h2>
              <p className="text-[13px] text-[#5C5852]">
                Manage your garments, pricing, stock levels, and storefront visibility.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setEditingProduct(null);
                setProductModalOpen(true);
              }}
              className="min-h-[44px] px-5 py-2.5 bg-[#1A1A1A] text-[#FAF9F6] text-[13px] font-medium hover:bg-[#333333] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" strokeWidth={1.75} />
              <span>Add New Product</span>
            </button>
          </div>

          {loadingWorkspace ? (
            <div className="space-y-3 animate-pulse">
              {[1, 2, 3].map((row) => (
                <div
                  key={row}
                  className="border border-[#E5E2DC] bg-[#FAF9F6] p-4 h-28"
                />
              ))}
            </div>
          ) : sellerProducts.length === 0 ? (
            <div className="border border-[#E5E2DC] bg-[#F3F0EA]/60 py-14 px-6 text-center">
              <h3 className="font-serif text-2xl text-[#1A1A1A] mb-2">
                No garments listed yet
              </h3>
              <p className="text-sm text-[#5C5852] mb-6">
                Add your first handcrafted piece with 4:5 editorial imagery to publish on Zopzo.
              </p>
              <button
                type="button"
                onClick={() => {
                  setEditingProduct(null);
                  setProductModalOpen(true);
                }}
                className="min-h-[44px] px-6 py-2.5 bg-[#1A1A1A] text-[#FAF9F6] text-[13px] font-medium hover:bg-[#333333] transition-colors inline-flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                <span>Add Your First Product</span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#E5E2DC] border border-[#E5E2DC] bg-[#FAF9F6]">
              {sellerProducts.map((item) => {
                const thumb = item.images[0];
                const isToggling = togglingId === item.id;
                return (
                  <div
                    key={item.id}
                    className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    {/* Thumbnail & Core Details */}
                    <div className="flex items-start gap-4 min-w-0">
                      <div className="w-16 aspect-[4/5] bg-[#F3F0EA] border border-[#E5E2DC] overflow-hidden shrink-0">
                        {thumb ? (
                          <img
                            src={thumb}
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
                          <span>{item.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {item.images.length} {item.images.length === 1 ? 'photo' : 'photos'}
                          </span>
                        </div>

                        <h3 className="font-serif text-xl text-[#1A1A1A] leading-snug">
                          {item.name}
                        </h3>

                        <p className="text-[14px] font-medium text-[#1A1A1A] tabular-nums">
                          {formatINR(item.price)}
                        </p>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#5C5852]">
                          <span>Sizes: {item.sizes.join(', ')}</span>
                          {item.colors.length > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>Colors: {item.colors.join(', ')}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Stock, Publish Switch, Edit & Delete */}
                    <div className="flex flex-wrap items-center justify-between md:justify-end gap-4 pt-3 md:pt-0 border-t md:border-t-0 border-[#E5E2DC] shrink-0">
                      <div className="text-left md:text-right">
                        <span className="block text-[11px] uppercase tracking-[0.08em] text-[#5C5852]">
                          Stock
                        </span>
                        <span
                          className={`text-[14px] font-medium tabular-nums ${
                            item.stock_count === 0
                              ? 'text-[#8C6239]'
                              : 'text-[#1A1A1A]'
                          }`}
                        >
                          {item.stock_count === 0
                            ? '0 (Out of stock)'
                            : `${item.stock_count} left`}
                        </span>
                      </div>

                      {/* Published / Unpublished Toggle Switch */}
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={item.is_published}
                          aria-label={`Toggle publish status for ${item.name}`}
                          disabled={isToggling}
                          onClick={() => void handleTogglePublish(item)}
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center border transition-colors disabled:opacity-50 ${
                            item.is_published
                              ? 'bg-[#1A1A1A] border-[#1A1A1A]'
                              : 'bg-[#E5E2DC] border-[#D6D1C7]'
                          }`}
                        >
                          <span
                            className={`inline-block h-4 w-4 bg-[#FAF9F6] transition-transform ${
                              item.is_published ? 'translate-x-5.5' : 'translate-x-1'
                            }`}
                          />
                        </button>
                        <span className="text-[12px] text-[#5C5852] w-20">
                          {item.is_published ? 'Published' : 'Hidden'}
                        </span>
                      </div>

                      {/* Edit & Delete Buttons */}
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProduct(item);
                            setProductModalOpen(true);
                          }}
                          className="min-h-[40px] px-3.5 py-2 border border-[#E5E2DC] text-[12px] font-medium text-[#1A1A1A] hover:border-[#1A1A1A] transition-colors inline-flex items-center gap-1.5"
                        >
                          <Edit3 className="w-3.5 h-3.5" strokeWidth={1.5} />
                          <span>Edit</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeletingProduct(item)}
                          aria-label={`Delete ${item.name}`}
                          className="min-h-[40px] px-3 py-2 border border-[#E5E2DC] text-[12px] font-medium text-[#5C5852] hover:border-[#1A1A1A] hover:text-[#1A1A1A] transition-colors inline-flex items-center gap-1.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ORDER REQUESTS */}
      {activeTab === 'orders' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 className="font-serif text-2xl font-normal text-[#1A1A1A]">
                Order Requests
              </h2>
              <p className="text-[13px] text-[#5C5852]">
                Direct customer order enquiries for {brand.name}, sorted newest first.
                Cancelling an order automatically restores its quantity to inventory.
              </p>
            </div>
          </div>

          {orderNotice && (
            <div
              role="status"
              className="border border-[#1A1A1A] bg-[#F3F0EA] px-4 py-3 text-[13px] text-[#1A1A1A] flex items-center gap-2"
            >
              <Check className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              <span>{orderNotice}</span>
            </div>
          )}

          {loadingWorkspace ? (
            <div className="border border-[#E5E2DC] bg-[#FAF9F6] p-8 animate-pulse h-40" />
          ) : sellerOrders.length === 0 ? (
            <div className="border border-[#E5E2DC] bg-[#F3F0EA]/60 py-14 px-6 text-center">
              <h3 className="font-serif text-2xl text-[#1A1A1A] mb-2">
                No order requests yet
              </h3>
              <p className="text-sm text-[#5C5852] max-w-md mx-auto">
                When customers submit a direct order request from your product pages,
                their sizing, delivery address, and WhatsApp contact details will appear here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#E5E2DC] border border-[#E5E2DC] bg-[#FAF9F6]">
              {sellerOrders.map((order) => {
                const whatsappConfirmationMsg = `Hi ${order.customer_name}, this is ${brand.name} regarding your Zopzo order ${order.order_code} (${order.product_name}, Size ${order.selected_size}, Color ${order.selected_color}, Qty ${order.quantity}). We have received your request and are confirming availability & payment details.`;
                const whatsappHref = buildWhatsAppUrl(
                  order.customer_phone,
                  whatsappConfirmationMsg
                );
                const orderTotal =
                  order.product_price !== undefined
                    ? formatINR(order.product_price * order.quantity)
                    : null;

                const statusBadgeStyle =
                  order.status === 'confirmed'
                    ? 'border-[#1A1A1A] bg-[#1A1A1A] text-[#FAF9F6]'
                    : order.status === 'shipped'
                      ? 'border-[#1A1A1A] bg-[#F3F0EA] text-[#1A1A1A]'
                      : order.status === 'cancelled'
                        ? 'border-[#8C6239] bg-[#F3F0EA] text-[#8C6239]'
                        : 'border-[#E5E2DC] bg-[#FAF9F6] text-[#5C5852]';

                return (
                  <div
                    key={order.id}
                    className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-start justify-between gap-6"
                  >
                    <div className="space-y-2 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2.5 text-[12px] text-[#5C5852] tabular-nums">
                        <span className="font-medium text-[#1A1A1A] tracking-wide">
                          {order.order_code}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {new Date(order.created_at).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                        <span
                          className={`px-2 py-0.5 border text-[11px] uppercase tracking-[0.08em] ${statusBadgeStyle}`}
                        >
                          {order.status}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                        <h3 className="font-serif text-xl text-[#1A1A1A]">
                          {order.product_name}
                        </h3>
                        {orderTotal && (
                          <span className="text-[14px] font-medium text-[#1A1A1A] tabular-nums">
                            {orderTotal}
                          </span>
                        )}
                      </div>

                      <p className="text-[13px] text-[#5C5852]">
                        Size <strong className="font-medium text-[#1A1A1A]">{order.selected_size}</strong>{' '}
                        · {order.selected_color} · Qty{' '}
                        <span className="tabular-nums font-medium text-[#1A1A1A]">
                          {order.quantity}
                        </span>
                      </p>

                      <div className="pt-1 space-y-1 text-[13px]">
                        <p className="text-[#1A1A1A]">
                          <span className="font-medium">{order.customer_name}</span> ·{' '}
                          <span className="tabular-nums">{order.customer_phone}</span>
                          {order.customer_email ? ` · ${order.customer_email}` : ''}
                        </p>
                        <p className="text-[12px] text-[#5C5852] leading-relaxed">
                          {order.delivery_address}, {order.city} –{' '}
                          <span className="tabular-nums">{order.pincode}</span>
                        </p>
                        {order.customer_note && (
                          <p className="text-[12px] italic text-[#5C5852] pt-0.5">
                            Customer note: &ldquo;{order.customer_note}&rdquo;
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Actions: One-click WhatsApp + Status Workflow */}
                    <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3 shrink-0">
                      {whatsappHref && (
                        <a
                          href={whatsappHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[40px] px-4 py-2 bg-[#1A1A1A] text-[#FAF9F6] text-[12px] font-medium hover:bg-[#333333] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
                        >
                          <MessageCircle className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                          <span>Chat on WhatsApp</span>
                        </a>
                      )}

                      <div className="flex flex-wrap items-center gap-2">
                        {order.status === 'pending' && (
                          <button
                            type="button"
                            disabled={updatingOrderId === order.id}
                            onClick={() => void handleOrderStatusChange(order, 'confirmed')}
                            className="min-h-[38px] px-3 py-1.5 border border-[#1A1A1A] text-[12px] font-medium text-[#1A1A1A] hover:bg-[#1A1A1A] hover:text-[#FAF9F6] transition-colors disabled:opacity-45"
                          >
                            Confirm Order
                          </button>
                        )}

                        {order.status === 'confirmed' && (
                          <button
                            type="button"
                            disabled={updatingOrderId === order.id}
                            onClick={() => void handleOrderStatusChange(order, 'shipped')}
                            className="min-h-[38px] px-3 py-1.5 border border-[#1A1A1A] text-[12px] font-medium text-[#1A1A1A] hover:bg-[#1A1A1A] hover:text-[#FAF9F6] transition-colors disabled:opacity-45"
                          >
                            Mark Shipped
                          </button>
                        )}

                        <div className="flex items-center gap-2">
                          <label
                            htmlFor={`order-status-${order.id}`}
                            className="sr-only"
                          >
                            Update status for {order.order_code}
                          </label>
                          <select
                            id={`order-status-${order.id}`}
                            disabled={updatingOrderId === order.id}
                            value={order.status}
                            onChange={(e) =>
                              void handleOrderStatusChange(
                                order,
                                e.target.value as OrderStatus
                              )
                            }
                            className="min-h-[38px] px-3 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-[12px] text-[#1A1A1A] capitalize"
                          >
                            <option value="pending">Pending</option>
                            <option value="confirmed">Confirmed</option>
                            <option value="shipped">Shipped</option>
                            <option value="cancelled">Cancelled</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: STOREFRONT PROFILE (Live URL Card + Brand Settings Form) */}
      {activeTab === 'profile' && (
        <div className="space-y-8">
          <div className="border border-[#1A1A1A] bg-[#F3F0EA]/60 p-6 sm:p-8">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div>
                <p className="text-[12px] uppercase tracking-[0.14em] text-[#5C5852] mb-1.5">
                  Approved Independent Label · Publicly Listed
                </p>
                <h2 className="font-serif text-2xl sm:text-3xl font-normal text-[#1A1A1A] mb-2">
                  Your Live Storefront
                </h2>
                <p className="text-[13px] text-[#5C5852] break-all font-mono">
                  {shareableUrl}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleCopyShareLink()}
                  className="min-h-[44px] px-5 py-2.5 border border-[#1A1A1A] bg-[#FAF9F6] text-[#1A1A1A] text-[13px] font-medium hover:bg-[#1A1A1A] hover:text-[#FAF9F6] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  {copiedLink ? (
                    <>
                      <Check className="w-4 h-4" strokeWidth={1.75} />
                      <span>Link Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" strokeWidth={1.5} />
                      <span>Copy Shareable Storefront Link</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onPreviewStorefront(brand.slug)}
                  className="min-h-[44px] px-5 py-2.5 bg-[#1A1A1A] text-[#FAF9F6] text-[13px] font-medium hover:bg-[#333333] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <span>Preview Public Storefront</span>
                  <ExternalLink className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>
            </div>
          </div>

          {brandProfileFormSection}
        </div>
      )}

      {/* Add / Edit Product Modal */}
      {productModalOpen && (
        <SellerProductFormModal
          sellerId={brand.seller_id}
          brandId={brand.id}
          editingProduct={editingProduct}
          onClose={() => {
            setProductModalOpen(false);
            setEditingProduct(null);
          }}
          onSaved={(savedProduct, isNew) => {
            setSellerProducts((prev) =>
              isNew
                ? [savedProduct, ...prev]
                : prev.map((p) => (p.id === savedProduct.id ? savedProduct : p))
            );
            setProductModalOpen(false);
            setEditingProduct(null);
            onRefreshCatalog();
          }}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deletingProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-confirm-title"
          onClick={() => !deletePending && setDeletingProduct(null)}
        >
          <div
            className="w-full max-w-md bg-[#FAF9F6] border border-[#E5E2DC] p-6 sm:p-7"
            onClick={(e) => e.stopPropagation()}
          >
            <h2
              id="delete-confirm-title"
              className="font-serif text-2xl text-[#1A1A1A] mb-2"
            >
              Delete Product Listing?
            </h2>
            <p className="text-sm text-[#5C5852] leading-relaxed mb-6">
              Are you sure you want to permanently remove{' '}
              <strong className="text-[#1A1A1A]">{deletingProduct.name}</strong> from your
              inventory? This action cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={deletePending}
                onClick={() => setDeletingProduct(null)}
                className="min-h-[42px] px-5 py-2 border border-[#E5E2DC] text-[13px] font-medium text-[#1A1A1A] hover:border-[#1A1A1A]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletePending}
                onClick={() => void handleConfirmDelete()}
                className="min-h-[42px] px-5 py-2 bg-[#1A1A1A] text-[#FAF9F6] text-[13px] font-medium hover:bg-[#333333] disabled:opacity-50"
              >
                {deletePending ? 'Deleting...' : 'Delete Product'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
