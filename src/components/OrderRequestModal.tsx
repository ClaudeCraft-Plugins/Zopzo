import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  MessageCircle,
  Minus,
  Plus,
  ShieldCheck,
  X,
} from 'lucide-react';
import { OrderConfirmation, Product } from '../types';
import { formatINR } from '../data/mockData.js';
import { submitOrderRequest } from '../services/marketplaceService';
import {
  buildWhatsAppUrl,
  normalizeIndianPhone,
  validateIndianPincode,
} from '../utils/validation';
import { AtelierPlate } from './AtelierPlate';

interface OrderRequestModalProps {
  open: boolean;
  product: Product;
  selectedSize: string;
  selectedColor: string;
  onClose: () => void;
  onOrderConfirmed: (confirmation: OrderConfirmation) => void;
}

export const OrderRequestModal: React.FC<OrderRequestModalProps> = ({
  open,
  product,
  selectedSize,
  selectedColor,
  onClose,
  onOrderConfirmed,
}) => {
  const maxQty = Math.max(1, product.stockCount);
  const [quantity, setQuantity] = useState<number>(1);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [city, setCity] = useState('');
  const [pincode, setPincode] = useState('');
  const [customerNote, setCustomerNote] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<OrderConfirmation | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, submitting, onClose]);

  // Reset form errors when reopening for a fresh product
  useEffect(() => {
    if (open) {
      setErrorMsg(null);
      setQuantity((prev) => Math.min(Math.max(1, prev), maxQty));
    }
  }, [open, maxQty]);

  if (!open) return null;

  const activeColorObj =
    product.colors.find((c) => c.name === selectedColor) ?? product.colors[0];
  const totalPrice = product.price * quantity;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (customerName.trim().length < 2) {
      setErrorMsg('Please enter your full name.');
      return;
    }

    const phoneCheck = normalizeIndianPhone(customerPhone);
    if (!phoneCheck.valid) {
      setErrorMsg(
        phoneCheck.error ?? 'Enter a valid 10-digit Indian mobile number.'
      );
      return;
    }

    const trimmedEmail = customerEmail.trim();
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMsg('Enter a valid email address or leave email blank.');
      return;
    }

    if (deliveryAddress.trim().length < 8) {
      setErrorMsg('Please enter your full delivery address (flat/street/landmark).');
      return;
    }

    if (city.trim().length < 2) {
      setErrorMsg('Please enter your delivery city.');
      return;
    }

    const pinCheck = validateIndianPincode(pincode);
    if (!pinCheck.valid) {
      setErrorMsg(pinCheck.error ?? 'Enter a valid 6-digit Indian pincode.');
      return;
    }

    setSubmitting(true);
    try {
      const confirmed = await submitOrderRequest({
        productId: product.id,
        selectedSize,
        selectedColor,
        quantity,
        customerName: customerName.trim(),
        customerPhone: phoneCheck.digits,
        customerEmail: trimmedEmail,
        deliveryAddress: deliveryAddress.trim(),
        city: city.trim(),
        pincode: pinCheck.pincode,
        customerNote: customerNote.trim(),
      });
      setConfirmation(confirmed);
      onOrderConfirmed(confirmed);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to submit order request right now. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyCode = async () => {
    if (!confirmation) return;
    try {
      await navigator.clipboard.writeText(confirmation.order_code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Clipboard blocked in restricted context; visual code remains selectable
    }
  };

  const whatsappMessage = confirmation
    ? `Hi ${confirmation.brand_name}, I just submitted an order request on Zopzo.\nOrder ID: ${confirmation.order_code}\nProduct: ${confirmation.product_name}\nSize: ${confirmation.selected_size} · Color: ${confirmation.selected_color} · Qty: ${confirmation.quantity}\nTotal: ${formatINR(confirmation.total_price)}\nPlease confirm availability and payment details.`
    : '';

  const sellerWhatsappHref = confirmation
    ? buildWhatsAppUrl(confirmation.brand_whatsapp, whatsappMessage)
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-modal-title"
      onClick={() => !submitting && onClose()}
    >
      <div
        className="w-full max-w-lg h-full bg-[#FAF9F6] border-l border-[#E5E2DC] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="px-6 h-16 border-b border-[#E5E2DC] flex items-center justify-between shrink-0">
          <div>
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#5C5852]">
              {confirmation ? 'Order Request Confirmed' : 'Direct Studio Order'}
            </p>
            <h2
              id="order-modal-title"
              className="font-serif text-xl sm:text-2xl text-[#1A1A1A] leading-tight"
            >
              {confirmation ? confirmation.order_code : 'Request Order'}
            </h2>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close order drawer"
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-[#5C5852] hover:text-[#1A1A1A]"
          >
            <X className="w-5 h-5" strokeWidth={1.5} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-6">
          {confirmation ? (
            /* CUSTOMER ORDER CONFIRMATION SCREEN */
            <div className="space-y-6">
              <div className="border border-[#1A1A1A] bg-[#F3F0EA]/80 p-5 sm:p-6">
                <div className="flex items-start justify-between gap-4 mb-3">
                  <div className="flex items-center gap-2.5 text-[#1A1A1A]">
                    <div className="w-7 h-7 bg-[#1A1A1A] text-[#FAF9F6] flex items-center justify-center shrink-0">
                      <Check className="w-4 h-4" strokeWidth={2} />
                    </div>
                    <span className="text-[12px] uppercase tracking-[0.12em] font-medium">
                      Order Request Received
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleCopyCode()}
                    className="min-h-[34px] px-3 border border-[#E5E2DC] bg-[#FAF9F6] text-[12px] font-medium text-[#1A1A1A] hover:border-[#1A1A1A] inline-flex items-center gap-1.5"
                  >
                    {copiedCode ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Code</span>
                      </>
                    )}
                  </button>
                </div>

                <p className="font-serif text-3xl text-[#1A1A1A] tracking-tight tabular-nums mb-1.5 select-all">
                  {confirmation.order_code}
                </p>
                <p className="text-[13px] text-[#5C5852] leading-relaxed">
                  Your request has been sent directly to{' '}
                  <strong className="text-[#1A1A1A] font-medium">
                    {confirmation.brand_name}
                  </strong>{' '}
                  and inventory has been reserved. Please keep your Order Reference Code
                  handy for direct studio communication.
                </p>
              </div>

              {/* Product & Order Summary */}
              <div className="border border-[#E5E2DC] bg-[#FAF9F6] p-5 space-y-4">
                <span className="block text-[11px] uppercase tracking-[0.12em] text-[#5C5852]">
                  Order Summary
                </span>

                <div className="flex items-start gap-4 pb-4 border-b border-[#E5E2DC]">
                  <div className="w-16 aspect-[4/5] bg-[#F3F0EA] border border-[#E5E2DC] overflow-hidden shrink-0">
                    {product.image ? (
                      <img
                        src={product.image}
                        alt={confirmation.product_name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <AtelierPlate
                        variant={product.plateVariant}
                        colorHex={activeColorObj?.hex}
                        sku={product.sku}
                        title={confirmation.product_name}
                      />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <span className="block text-[11px] uppercase tracking-[0.12em] text-[#5C5852]">
                      {confirmation.brand_name}
                    </span>
                    <h3 className="font-serif text-lg text-[#1A1A1A] leading-snug">
                      {confirmation.product_name}
                    </h3>
                    <p className="text-[12px] text-[#5C5852] mt-1">
                      Size {confirmation.selected_size} · {confirmation.selected_color} ·
                      Qty <span className="tabular-nums">{confirmation.quantity}</span>
                    </p>
                    <p className="text-[14px] font-medium text-[#1A1A1A] tabular-nums mt-2">
                      {formatINR(confirmation.total_price)}
                    </p>
                  </div>
                </div>

                <div className="space-y-2 text-[13px]">
                  <div className="flex justify-between gap-4">
                    <span className="text-[#5C5852]">Customer</span>
                    <span className="text-[#1A1A1A] font-medium text-right">
                      {confirmation.customer_name}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-[#5C5852]">Phone / WhatsApp</span>
                    <span className="text-[#1A1A1A] tabular-nums text-right">
                      {confirmation.customer_phone}
                    </span>
                  </div>
                  {confirmation.customer_email && (
                    <div className="flex justify-between gap-4">
                      <span className="text-[#5C5852]">Email</span>
                      <span className="text-[#1A1A1A] text-right">
                        {confirmation.customer_email}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between gap-4">
                    <span className="text-[#5C5852] shrink-0">Delivery Address</span>
                    <span className="text-[#1A1A1A] text-right">
                      {confirmation.delivery_address}, {confirmation.city} –{' '}
                      {confirmation.pincode}
                    </span>
                  </div>
                  {confirmation.customer_note && (
                    <div className="flex justify-between gap-4 pt-2 border-t border-[#E5E2DC]">
                      <span className="text-[#5C5852] shrink-0">Note</span>
                      <span className="text-[#1A1A1A] italic text-right">
                        {confirmation.customer_note}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Seller Contact Card + WhatsApp Direct Connect */}
              <div className="border border-[#E5E2DC] bg-[#F3F0EA]/60 p-5 space-y-4">
                <div>
                  <span className="block text-[11px] uppercase tracking-[0.12em] text-[#5C5852] mb-1">
                    Seller Studio Contact
                  </span>
                  <h3 className="font-serif text-xl text-[#1A1A1A]">
                    {confirmation.brand_name}
                  </h3>
                  <p className="text-[12px] text-[#5C5852] mt-0.5">
                    {confirmation.brand_city}
                    {confirmation.brand_whatsapp ? ` · ${confirmation.brand_whatsapp}` : ''}
                    {confirmation.brand_email ? ` · ${confirmation.brand_email}` : ''}
                  </p>
                </div>

                {sellerWhatsappHref && (
                  <a
                    href={sellerWhatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[48px] px-5 py-3 bg-[#1A1A1A] text-[#FAF9F6] text-[13px] font-medium hover:bg-[#333333] transition-colors inline-flex items-center justify-center gap-2.5"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                    <span>Message Seller on WhatsApp with Order ID</span>
                  </a>
                )}

                <p className="text-[12px] text-[#5C5852] leading-relaxed">
                  No online payment was charged. {confirmation.brand_name} will confirm final
                  UPI / Bank Transfer payment and courier details with you directly.
                </p>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[44px] px-6 py-2.5 border border-[#1A1A1A] text-[13px] font-medium text-[#1A1A1A] hover:bg-[#F3F0EA] transition-colors"
              >
                Continue Exploring Zopzo
              </button>
            </div>
          ) : (
            /* CUSTOMER REQUEST ORDER FORM */
            <form onSubmit={handleSubmit} className="space-y-6" noValidate>
              {/* Product Summary + Capped Quantity Selector */}
              <div className="border border-[#E5E2DC] bg-[#F3F0EA]/55 p-4 flex items-start gap-4">
                <div className="w-16 aspect-[4/5] bg-[#F3F0EA] border border-[#E5E2DC] overflow-hidden shrink-0">
                  {product.image ? (
                    <img
                      src={product.image}
                      alt={product.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <AtelierPlate
                      variant={product.plateVariant}
                      colorHex={activeColorObj?.hex}
                      sku={product.sku}
                      title={product.name}
                    />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <span className="block text-[11px] uppercase tracking-[0.12em] text-[#5C5852]">
                    {product.brandName}
                  </span>
                  <h3 className="font-serif text-lg text-[#1A1A1A] leading-snug">
                    {product.name}
                  </h3>
                  <p className="text-[12px] text-[#5C5852] mt-1">
                    Size <strong className="font-medium text-[#1A1A1A]">{selectedSize}</strong>{' '}
                    · Color{' '}
                    <strong className="font-medium text-[#1A1A1A]">{selectedColor}</strong>
                  </p>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex items-center border border-[#E5E2DC] bg-[#FAF9F6]">
                      <button
                        type="button"
                        disabled={quantity <= 1 || submitting}
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        aria-label="Decrease quantity"
                        className="w-9 h-9 flex items-center justify-center text-[#1A1A1A] hover:bg-[#F3F0EA] disabled:opacity-40"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-9 text-center text-[13px] font-medium tabular-nums">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        disabled={quantity >= maxQty || submitting}
                        onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                        aria-label="Increase quantity"
                        className="w-9 h-9 flex items-center justify-center text-[#1A1A1A] hover:bg-[#F3F0EA] disabled:opacity-40"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="text-right">
                      <span className="block text-[11px] text-[#5C5852] tabular-nums">
                        {product.stockCount} available
                      </span>
                      <span className="text-[15px] font-medium text-[#1A1A1A] tabular-nums">
                        {formatINR(totalPrice)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Mandatory V1 Direct-Payment Notice */}
              <div className="border border-[#E5E2DC] bg-[#F3F0EA] px-4 py-3.5 flex items-start gap-3">
                <ShieldCheck
                  className="w-4 h-4 text-[#1A1A1A] shrink-0 mt-0.5"
                  strokeWidth={1.6}
                />
                <p className="text-[12px] text-[#1A1A1A] leading-relaxed">
                  No online payment required now. The independent brand will confirm
                  availability, payment (UPI/Bank Transfer), and shipping directly with
                  you.
                </p>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="border border-[#8C6239] bg-[#F3F0EA] px-4 py-3 text-[13px] text-[#1A1A1A]"
                >
                  {errorMsg}
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="order-customer-name"
                    className="block text-[12px] font-medium uppercase tracking-[0.08em] text-[#5C5852] mb-1.5"
                  >
                    Customer Full Name *
                  </label>
                  <input
                    id="order-customer-name"
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Aarav Nair"
                    className="w-full min-h-[44px] px-3.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="order-customer-phone"
                      className="block text-[12px] font-medium uppercase tracking-[0.08em] text-[#5C5852] mb-1.5"
                    >
                      Mobile / WhatsApp (10-digit) *
                    </label>
                    <input
                      id="order-customer-phone"
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="9847012345"
                      className="w-full min-h-[44px] px-3.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm tabular-nums"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="order-customer-email"
                      className="block text-[12px] font-medium uppercase tracking-[0.08em] text-[#5C5852] mb-1.5"
                    >
                      Email (Optional)
                    </label>
                    <input
                      id="order-customer-email"
                      type="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="you@domain.in"
                      className="w-full min-h-[44px] px-3.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="order-delivery-address"
                    className="block text-[12px] font-medium uppercase tracking-[0.08em] text-[#5C5852] mb-1.5"
                  >
                    Full Delivery Address *
                  </label>
                  <textarea
                    id="order-delivery-address"
                    rows={3}
                    required
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="House / Flat No., Building, Street, Locality & Landmark"
                    className="w-full p-3.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm leading-relaxed"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="order-city"
                      className="block text-[12px] font-medium uppercase tracking-[0.08em] text-[#5C5852] mb-1.5"
                    >
                      City *
                    </label>
                    <input
                      id="order-city"
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="e.g. Bengaluru"
                      className="w-full min-h-[44px] px-3.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="order-pincode"
                      className="block text-[12px] font-medium uppercase tracking-[0.08em] text-[#5C5852] mb-1.5"
                    >
                      6-Digit Indian Pincode *
                    </label>
                    <input
                      id="order-pincode"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={pincode}
                      onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                      placeholder="560038"
                      className="w-full min-h-[44px] px-3.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="order-note"
                    className="block text-[12px] font-medium uppercase tracking-[0.08em] text-[#5C5852] mb-1.5"
                  >
                    Optional Note to Seller
                  </label>
                  <textarea
                    id="order-note"
                    rows={2}
                    maxLength={300}
                    value={customerNote}
                    onChange={(e) => setCustomerNote(e.target.value)}
                    placeholder="Sizing preference, sleeve length note, or preferred delivery timing"
                    className="w-full p-3.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm leading-relaxed"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-[#E5E2DC] space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#5C5852]">
                    Order Total ({quantity} {quantity === 1 ? 'item' : 'items'})
                  </span>
                  <span className="text-lg font-medium text-[#1A1A1A] tabular-nums">
                    {formatINR(totalPrice)}
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={submitting || product.stockCount <= 0}
                  className="w-full min-h-[48px] px-6 py-3.5 bg-[#1A1A1A] text-[#FAF9F6] text-[13px] font-medium tracking-[0.04em] hover:bg-[#333333] transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  {submitting
                    ? 'Confirming Stock & Submitting Request...'
                    : 'Submit Order Request'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
