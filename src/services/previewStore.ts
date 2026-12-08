import { BRANDS as SEED_BRANDS, PRODUCTS as SEED_PRODUCTS } from '../data/mockData.js';
import {
  Brand,
  OrderConfirmation,
  OrderRequestPayload,
  OrderStatus,
  Product,
  SellerOrderRecord,
  SellerProductRecord,
} from '../types';

/**
 * In-memory preview fallback store used ONLY when Supabase env vars are not configured.
 * Mirrors atomic server-side stock validation, order creation, and cancellation restoration.
 */
let nextOrderSeq = 1042;

const previewProductsBySeller: Record<string, SellerProductRecord[]> = {};
const previewOrdersBySeller: Record<string, SellerOrderRecord[]> = {};
const previewStockOverrides: Record<string, number> = {};

export function getPreviewStockCount(productId: string, fallbackStock: number): number {
  if (Object.prototype.hasOwnProperty.call(previewStockOverrides, productId)) {
    return previewStockOverrides[productId];
  }
  return fallbackStock;
}

export function setPreviewStockCount(productId: string, stock: number): void {
  const safeStock = Math.max(0, stock);
  previewStockOverrides[productId] = safeStock;

  for (const list of Object.values(previewProductsBySeller)) {
    for (const item of list) {
      if (item.id === productId) {
        item.stock_count = safeStock;
      }
    }
  }
}

export function getPreviewCatalogProducts(): Product[] {
  return (SEED_PRODUCTS as Product[]).map((p) => ({
    ...p,
    stockCount: getPreviewStockCount(p.id, p.stockCount),
  }));
}

export function getPreviewCatalogBrands(): Brand[] {
  return SEED_BRANDS as Brand[];
}

export function ensurePreviewSellerProducts(
  sellerId: string,
  brandId: string
): SellerProductRecord[] {
  if (!previewProductsBySeller[sellerId]) {
    previewProductsBySeller[sellerId] = (SEED_PRODUCTS as Product[])
      .filter((p) => p.seller_id === sellerId || p.brandId === brandId)
      .map((p) => ({
        id: p.id,
        brand_id: p.brandId,
        seller_id: p.seller_id,
        name: p.name,
        description: p.description,
        price: p.price,
        category: p.category,
        sizes: [...p.sizes],
        colors: p.colors.map((c) => c.name),
        stock_count: getPreviewStockCount(p.id, p.stockCount),
        images: p.image
          ? [p.image]
          : ['/src/assets/images/product_khadi_kurta_1796742623815.jpg'],
        is_published: true,
        created_at: p.createdAt,
      }));
  } else {
    previewProductsBySeller[sellerId] = previewProductsBySeller[sellerId].map(
      (item) => ({
        ...item,
        stock_count: getPreviewStockCount(item.id, item.stock_count),
      })
    );
  }
  return previewProductsBySeller[sellerId];
}

export function setPreviewSellerProducts(
  sellerId: string,
  list: SellerProductRecord[]
): void {
  previewProductsBySeller[sellerId] = list;
  for (const item of list) {
    previewStockOverrides[item.id] = item.stock_count;
  }
}

export function getPreviewSellerOrders(sellerId: string): SellerOrderRecord[] {
  const list = previewOrdersBySeller[sellerId] ?? [];
  return [...list].sort(
    (a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
}

export function createPreviewOrderRequest(
  payload: OrderRequestPayload,
  formattedPhone: string,
  cleanPincode: string
): OrderConfirmation {
  const catalogProducts = getPreviewCatalogProducts();
  const product = catalogProducts.find((p) => p.id === payload.productId);

  if (!product) {
    throw new Error('This product could not be found.');
  }
  if (product.stockCount < payload.quantity) {
    if (product.stockCount <= 0) {
      throw new Error('This piece is currently out of stock.');
    }
    throw new Error(
      `Only ${product.stockCount} unit(s) left in stock for this piece.`
    );
  }

  const brand = (SEED_BRANDS as Brand[]).find((b) => b.id === product.brandId);
  const remainingStock = product.stockCount - payload.quantity;
  setPreviewStockCount(product.id, remainingStock);

  const orderId = `ord-${Date.now()}`;
  const orderCode = `IND-${nextOrderSeq++}`;
  const now = new Date().toISOString();

  const orderRecord: SellerOrderRecord = {
    id: orderId,
    order_code: orderCode,
    product_id: product.id,
    product_name: product.name,
    product_price: product.price,
    brand_id: product.brandId,
    seller_id: product.seller_id,
    selected_size: payload.selectedSize,
    selected_color: payload.selectedColor,
    quantity: payload.quantity,
    customer_name: payload.customerName.trim(),
    customer_phone: formattedPhone,
    customer_email: payload.customerEmail.trim(),
    delivery_address: payload.deliveryAddress.trim(),
    city: payload.city.trim(),
    pincode: cleanPincode,
    customer_note: payload.customerNote.trim(),
    status: 'pending',
    created_at: now,
  };

  const existing = previewOrdersBySeller[product.seller_id] ?? [];
  previewOrdersBySeller[product.seller_id] = [orderRecord, ...existing];

  return {
    order_id: orderId,
    order_code: orderCode,
    status: 'pending',
    created_at: now,
    product_id: product.id,
    product_name: product.name,
    unit_price: product.price,
    total_price: product.price * payload.quantity,
    selected_size: payload.selectedSize,
    selected_color: payload.selectedColor,
    quantity: payload.quantity,
    remaining_stock: remainingStock,
    brand_id: product.brandId,
    brand_name: brand?.name ?? product.brandName,
    brand_slug: brand?.slug ?? product.brandSlug,
    brand_city: brand?.origin ?? 'India',
    brand_whatsapp: brand?.whatsappNumber ?? brand?.contactPhone ?? '',
    brand_email: brand?.contactEmail ?? '',
    customer_name: orderRecord.customer_name,
    customer_phone: orderRecord.customer_phone,
    customer_email: orderRecord.customer_email,
    delivery_address: orderRecord.delivery_address,
    city: orderRecord.city,
    pincode: orderRecord.pincode,
    customer_note: orderRecord.customer_note,
  };
}

export function updatePreviewOrderStatus(
  orderId: string,
  sellerId: string,
  nextStatus: OrderStatus
): SellerOrderRecord {
  const list = previewOrdersBySeller[sellerId] ?? [];
  let updated: SellerOrderRecord | null = null;

  previewOrdersBySeller[sellerId] = list.map((order) => {
    if (order.id === orderId && order.seller_id === sellerId) {
      if (order.status !== 'cancelled' && nextStatus === 'cancelled') {
        const seedProd = (SEED_PRODUCTS as Product[]).find(
          (p) => p.id === order.product_id
        );
        const currentStock = getPreviewStockCount(
          order.product_id,
          seedProd?.stockCount ?? 0
        );
        setPreviewStockCount(order.product_id, currentStock + order.quantity);
      } else if (order.status === 'cancelled' && nextStatus !== 'cancelled') {
        const seedProd = (SEED_PRODUCTS as Product[]).find(
          (p) => p.id === order.product_id
        );
        const currentStock = getPreviewStockCount(
          order.product_id,
          seedProd?.stockCount ?? 0
        );
        if (currentStock < order.quantity) {
          throw new Error(
            'Insufficient stock to reactivate this cancelled order.'
          );
        }
        setPreviewStockCount(order.product_id, currentStock - order.quantity);
      }

      updated = { ...order, status: nextStatus };
      return updated;
    }
    return order;
  });

  if (!updated) {
    throw new Error('Order not found.');
  }

  return updated;
}

const previewReports: Array<{
  id: string;
  productId: string;
  reason: string;
  comment: string;
  createdAt: string;
}> = [];

export function addPreviewReport(
  productId: string,
  reason: string,
  comment: string
): void {
  previewReports.unshift({
    id: `rep-${Date.now()}`,
    productId,
    reason,
    comment,
    createdAt: new Date().toISOString(),
  });
}

