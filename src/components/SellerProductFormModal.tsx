import React, { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Plus, Trash2, Upload, X } from 'lucide-react';
import { CATEGORIES } from '../data/mockData.js';
import { SellerProductRecord } from '../types';
import {
  cleanupAbandonedProductImages,
  createSellerProduct,
  SellerProductPayload,
  updateSellerProduct,
  uploadProductImage,
} from '../services/sellerService';
import { MAX_RAW_IMAGE_BYTES } from '../utils/imageCompression';

interface SellerProductFormModalProps {
  sellerId: string;
  brandId: string;
  editingProduct: SellerProductRecord | null;
  onClose: () => void;
  onSaved: (product: SellerProductRecord, isNew: boolean) => void;
}

const PRODUCT_CATEGORIES = CATEGORIES.filter((c) => c !== 'All');
const SIZE_OPTIONS = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Free Size'];
const SUGGESTED_COLORS = [
  'Off-White',
  'Indigo',
  'Olive',
  'Black',
  'Charcoal',
  'Natural Chalk',
  'Earth Brown',
];

export const SellerProductFormModal: React.FC<SellerProductFormModalProps> = ({
  sellerId,
  brandId,
  editingProduct,
  onClose,
  onSaved,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isEditing = Boolean(editingProduct);

  const [name, setName] = useState(editingProduct?.name ?? '');
  const [category, setCategory] = useState(
    editingProduct?.category ?? PRODUCT_CATEGORIES[0]
  );
  const [priceInput, setPriceInput] = useState(
    editingProduct ? String(editingProduct.price) : ''
  );
  const [description, setDescription] = useState(
    editingProduct?.description ?? ''
  );
  const [sizes, setSizes] = useState<string[]>(
    editingProduct?.sizes ?? ['S', 'M', 'L']
  );
  const [colors, setColors] = useState<string[]>(
    editingProduct?.colors ?? ['Off-White']
  );
  const [colorInput, setColorInput] = useState('');
  const [stockInput, setStockInput] = useState(
    editingProduct ? String(editingProduct.stock_count) : '5'
  );
  const [images, setImages] = useState<string[]>(editingProduct?.images ?? []);
  const [isPublished, setIsPublished] = useState<boolean>(
    editingProduct?.is_published ?? true
  );

  const [uploadingImages, setUploadingImages] = useState(false);
  const [uploadStatusNote, setUploadStatusNote] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const sessionUploadedUrlsRef = useRef<string[]>([]);

  const handleCloseModal = () => {
    if (submitting || uploadingImages) return;
    const originalSet = new Set(editingProduct?.images ?? []);
    const unsavedUrls = sessionUploadedUrlsRef.current.filter(
      (url) => !originalSet.has(url)
    );
    if (unsavedUrls.length > 0) {
      void cleanupAbandonedProductImages(unsavedUrls);
      sessionUploadedUrlsRef.current = [];
    }
    onClose();
  };

  const handleFilesSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    setErrorMsg(null);
    setUploadStatusNote(null);

    const remainingSlots = 4 - images.length;
    if (remainingSlots <= 0) {
      setErrorMsg('Maximum 4 images per product.');
      return;
    }

    const selectedFiles = Array.from(fileList);
    if (selectedFiles.length > remainingSlots) {
      setUploadStatusNote(
        `Only ${remainingSlots} slot(s) remaining. Processing first ${remainingSlots} image(s) (maximum 4 images per product).`
      );
    }

    const filesToUpload = selectedFiles.slice(0, remainingSlots);

    for (const file of filesToUpload) {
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
    }

    setUploadingImages(true);

    try {
      const uploadedUrls: string[] = [];
      let totalSaved = 0;
      let totalCompressedBytes = 0;

      for (const file of filesToUpload) {
        const result = await uploadProductImage(sellerId, file);
        uploadedUrls.push(result.publicUrl);
        sessionUploadedUrlsRef.current.push(result.publicUrl);
        totalSaved += result.savedPercent;
        totalCompressedBytes += result.compressedBytes;
      }

      setImages((prev) => [...prev, ...uploadedUrls].slice(0, 4));
      const avgSaved = Math.round(totalSaved / filesToUpload.length);
      const avgKb = Math.max(
        1,
        Math.round(totalCompressedBytes / filesToUpload.length / 1024)
      );
      setUploadStatusNote(
        avgSaved > 0
          ? `${filesToUpload.length} image(s) compressed to ~${avgKb} KB (${avgSaved}% smaller) and uploaded.`
          : `${filesToUpload.length} image(s) (~${avgKb} KB) uploaded.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to upload selected images.'
      );
    } finally {
      setUploadingImages(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleMoveImage = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= images.length) return;
    setImages((prev) => {
      const next = [...prev];
      const temp = next[index];
      next[index] = next[target];
      next[target] = temp;
      return next;
    });
  };

  const handleRemoveImage = (index: number) => {
    const targetUrl = images[index];
    setImages((prev) => prev.filter((_, idx) => idx !== index));

    if (targetUrl) {
      const wasExisting = (editingProduct?.images ?? []).includes(targetUrl);
      if (!wasExisting && sessionUploadedUrlsRef.current.includes(targetUrl)) {
        sessionUploadedUrlsRef.current = sessionUploadedUrlsRef.current.filter(
          (u) => u !== targetUrl
        );
        void cleanupAbandonedProductImages([targetUrl]);
      }
    }
  };

  const toggleSize = (size: string) => {
    setSizes((prev) =>
      prev.includes(size) ? prev.filter((s) => s !== size) : [...prev, size]
    );
  };

  const addColor = (rawColor: string) => {
    const cleaned = rawColor.trim();
    if (!cleaned) return;
    if (colors.some((c) => c.toLowerCase() === cleaned.toLowerCase())) {
      setColorInput('');
      return;
    }
    setColors((prev) => [...prev, cleaned]);
    setColorInput('');
  };

  const removeColor = (color: string) => {
    setColors((prev) => prev.filter((c) => c !== color));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (images.length < 1) {
      setErrorMsg('Please upload at least 1 product image (up to 4 images).');
      return;
    }
    if (name.trim().length < 2) {
      setErrorMsg('Product name is required (minimum 2 characters).');
      return;
    }
    if (!category.trim()) {
      setErrorMsg('Please select a category.');
      return;
    }

    const parsedPrice = Number(priceInput);
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setErrorMsg('Enter a valid price in INR greater than 0.');
      return;
    }

    const parsedStock = Number(stockInput);
    if (!Number.isInteger(parsedStock) || parsedStock < 0) {
      setErrorMsg('Stock quantity must be a whole number (0 or greater).');
      return;
    }

    if (sizes.length < 1) {
      setErrorMsg('Select at least 1 available size.');
      return;
    }

    const payload: SellerProductPayload = {
      name: name.trim(),
      category,
      price: parsedPrice,
      description: description.trim(),
      sizes,
      colors: colors.length > 0 ? colors : ['Natural'],
      stock_count: parsedStock,
      images,
      is_published: isPublished,
    };

    setSubmitting(true);
    try {
      if (editingProduct) {
        const updated = await updateSellerProduct(
          editingProduct.id,
          sellerId,
          payload
        );
        onSaved(updated, false);
      } else {
        const created = await createSellerProduct(sellerId, brandId, payload);
        onSaved(created, true);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to save product listing.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/45 backdrop-blur-xs p-0 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-form-title"
      onClick={handleCloseModal}
    >
      <div
        className="w-full md:max-w-3xl max-h-[92vh] overflow-y-auto bg-[#FAF9F6] border border-[#E5E2DC] p-6 sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-5 border-b border-[#E5E2DC] mb-6">
          <div>
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#5C5852] mb-1">
              {isEditing ? `Editing · ${editingProduct?.name}` : 'New Studio Listing'}
            </p>
            <h2
              id="product-form-title"
              className="font-serif text-2xl sm:text-3xl font-normal text-[#1A1A1A]"
            >
              {isEditing ? 'Edit Product' : 'Add New Product'}
            </h2>
          </div>

          <button
            type="button"
            onClick={handleCloseModal}
            aria-label="Close product form"
            className="min-w-[44px] min-h-[44px] -mr-2 -mt-2 flex items-center justify-center text-[#5C5852] hover:text-[#1A1A1A]"
          >
            <X className="w-5 h-5" strokeWidth={1.5} />
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mb-6 border border-[#8C6239] bg-[#F3F0EA] px-4 py-3 text-[13px] text-[#1A1A1A]"
          >
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6" noValidate>
          {/* Multi-Image Upload (1 to 4 images, 4:5 aspect preview) */}
          <div className="border border-[#E5E2DC] bg-[#F3F0EA]/45 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="block text-[12px] font-medium uppercase tracking-[0.1em] text-[#1A1A1A]">
                  Product Images * ({images.length}/4)
                </span>
                <p className="text-[12px] text-[#5C5852] mt-0.5">
                  Upload 1–4 JPG, PNG, or WebP photos (max 8 MB each). Automatically cropped to 4:5 (max 1000px) WebP.
                </p>
              </div>

              {images.length >= 4 ? (
                <span className="px-3.5 py-2 border border-[#E5E2DC] bg-[#FAF9F6] text-[12px] font-medium text-[#5C5852] whitespace-nowrap">
                  Maximum 4 images per product
                </span>
              ) : (
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    multiple
                    disabled={uploadingImages}
                    onChange={handleFilesSelected}
                    id="product-images-input"
                    className="sr-only"
                  />
                  <label
                    htmlFor="product-images-input"
                    className={`min-h-[42px] px-4 py-2 border border-[#1A1A1A] bg-[#FAF9F6] text-[12px] font-medium text-[#1A1A1A] inline-flex items-center gap-2 whitespace-nowrap ${
                      uploadingImages
                        ? 'opacity-45 cursor-not-allowed'
                        : 'hover:bg-[#1A1A1A] hover:text-[#FAF9F6] cursor-pointer transition-colors'
                    }`}
                  >
                    <Upload className="w-3.5 h-3.5" strokeWidth={1.5} />
                    <span>{uploadingImages ? 'Compressing...' : 'Add Image'}</span>
                  </label>
                </div>
              )}
            </div>

            {uploadStatusNote && (
              <p className="text-[12px] text-[#1A1A1A]">{uploadStatusNote}</p>
            )}

            {images.length === 0 ? (
              <div className="border border-dashed border-[#D6D1C7] bg-[#FAF9F6] py-8 px-4 text-center text-[13px] text-[#5C5852]">
                No images uploaded yet. At least 1 vertical (4:5) image is required.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {images.map((src, idx) => (
                  <div
                    key={`${src.slice(0, 40)}-${idx}`}
                    className="border border-[#E5E2DC] bg-[#FAF9F6] p-1.5 flex flex-col gap-1.5"
                  >
                    <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#F3F0EA]">
                      <img
                        src={src}
                        alt={`Product upload ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-1.5 left-1.5 bg-[#FAF9F6]/90 px-1.5 py-0.5 text-[10px] font-medium text-[#1A1A1A] tabular-nums">
                        {idx === 0 ? 'Cover' : `#${idx + 1}`}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveImage(idx, -1)}
                          aria-label="Move image left"
                          className="w-7 h-7 border border-[#E5E2DC] flex items-center justify-center text-[#1A1A1A] disabled:opacity-30"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === images.length - 1}
                          onClick={() => handleMoveImage(idx, 1)}
                          aria-label="Move image right"
                          className="w-7 h-7 border border-[#E5E2DC] flex items-center justify-center text-[#1A1A1A] disabled:opacity-30"
                        >
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveImage(idx)}
                        aria-label={`Remove image ${idx + 1}`}
                        className="w-7 h-7 border border-[#E5E2DC] flex items-center justify-center text-[#5C5852] hover:text-[#1A1A1A] hover:border-[#1A1A1A]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Core Product Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="prod-name"
                className="block text-[12px] font-medium uppercase tracking-[0.08em] text-[#5C5852] mb-1.5"
              >
                Product Name *
              </label>
              <input
                id="prod-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Handspun Khadi Mandarin Shirt"
                className="w-full min-h-[44px] px-3.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="prod-category"
                className="block text-[12px] font-medium uppercase tracking-[0.08em] text-[#5C5852] mb-1.5"
              >
                Category *
              </label>
              <select
                id="prod-category"
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full min-h-[44px] px-3.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm"
              >
                {PRODUCT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="prod-price"
                className="block text-[12px] font-medium uppercase tracking-[0.08em] text-[#5C5852] mb-1.5"
              >
                Price in INR (₹) *
              </label>
              <input
                id="prod-price"
                type="number"
                min={1}
                step={1}
                required
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
                placeholder="4800"
                className="w-full min-h-[44px] px-3.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="prod-stock"
                className="block text-[12px] font-medium uppercase tracking-[0.08em] text-[#5C5852] mb-1.5"
              >
                Stock Quantity *
              </label>
              <input
                id="prod-stock"
                type="number"
                min={0}
                step={1}
                required
                value={stockInput}
                onChange={(e) => setStockInput(e.target.value)}
                className="w-full min-h-[44px] px-3.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm tabular-nums"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="prod-description"
              className="block text-[12px] font-medium uppercase tracking-[0.08em] text-[#5C5852] mb-1.5"
            >
              Description (Fabric, Fit &amp; Sizing Notes)
            </label>
            <textarea
              id="prod-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detail the weave origin, GSM weight, silhouette fit, and care instructions..."
              className="w-full p-3.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm leading-relaxed"
            />
          </div>

          {/* Available Sizes Multi-Select Checkboxes */}
          <div>
            <span className="block text-[12px] font-medium uppercase tracking-[0.08em] text-[#5C5852] mb-2">
              Available Sizes * (select at least 1)
            </span>
            <div className="flex flex-wrap gap-2">
              {SIZE_OPTIONS.map((size) => {
                const checked = sizes.includes(size);
                return (
                  <label
                    key={size}
                    className={`min-h-[40px] px-3.5 py-2 border text-[13px] font-medium inline-flex items-center gap-2 cursor-pointer transition-colors select-none ${
                      checked
                        ? 'bg-[#1A1A1A] text-[#FAF9F6] border-[#1A1A1A]'
                        : 'bg-[#FAF9F6] text-[#1A1A1A] border-[#E5E2DC] hover:border-[#1A1A1A]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSize(size)}
                      className="sr-only"
                    />
                    <span>{size}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Available Colors Tag Input + Suggestions */}
          <div>
            <span className="block text-[12px] font-medium uppercase tracking-[0.08em] text-[#5C5852] mb-2">
              Available Colors
            </span>

            {colors.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-3">
                {colors.map((c) => (
                  <span
                    key={c}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#F3F0EA] border border-[#E5E2DC] text-[12px] font-medium text-[#1A1A1A]"
                  >
                    <span>{c}</span>
                    <button
                      type="button"
                      onClick={() => removeColor(c)}
                      aria-label={`Remove color ${c}`}
                      className="text-[#5C5852] hover:text-[#1A1A1A]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="flex gap-2 mb-2.5">
              <input
                type="text"
                value={colorInput}
                onChange={(e) => setColorInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addColor(colorInput);
                  }
                }}
                placeholder="Add custom color (e.g., Vat Indigo)"
                className="flex-1 min-h-[40px] px-3 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm"
              />
              <button
                type="button"
                onClick={() => addColor(colorInput)}
                className="min-h-[40px] px-4 border border-[#1A1A1A] text-[12px] font-medium text-[#1A1A1A] hover:bg-[#1A1A1A] hover:text-[#FAF9F6] transition-colors inline-flex items-center gap-1.5 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Color</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-[#5C5852] mr-1">Quick add:</span>
              {SUGGESTED_COLORS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => addColor(preset)}
                  className="px-2.5 py-1 text-[11px] border border-[#E5E2DC] bg-[#FAF9F6] text-[#5C5852] hover:border-[#1A1A1A] hover:text-[#1A1A1A]"
                >
                  + {preset}
                </button>
              ))}
            </div>
          </div>

          {/* Publish Checkbox */}
          <label className="flex items-center gap-3 pt-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
              className="w-4 h-4 accent-[#1A1A1A]"
            />
            <span className="text-[13px] text-[#1A1A1A]">
              Publish immediately to public storefront and discovery catalog
            </span>
          </label>

          {/* Actions */}
          <div className="pt-4 border-t border-[#E5E2DC] flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
            <button
              type="button"
              onClick={handleCloseModal}
              className="min-h-[44px] px-6 py-2.5 border border-[#E5E2DC] text-[13px] font-medium text-[#1A1A1A] hover:border-[#1A1A1A] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || uploadingImages}
              className="min-h-[44px] px-7 py-2.5 bg-[#1A1A1A] text-[#FAF9F6] text-[13px] font-medium hover:bg-[#333333] transition-colors disabled:opacity-50"
            >
              {submitting
                ? 'Saving Product...'
                : isEditing
                ? 'Save Changes'
                : 'Create Product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
