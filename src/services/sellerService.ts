import type { User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  OrderStatus,
  SellerBrand,
  SellerOrderRecord,
  SellerProductRecord,
  SellerProfile,
} from '../types';
import { generateSlugBase } from '../utils/validation';
import {
  compressBrandLogo,
  compressProductImage,
} from '../utils/imageCompression';
import { deleteStorageObjectsByUrls } from '../utils/storageCleanup';
import {
  ensurePreviewSellerProducts,
  getPreviewSellerOrders,
  setPreviewSellerProducts,
  updatePreviewOrderStatus,
} from './previewStore';

export interface SellerSignUpPayload {
  fullName: string;
  email: string;
  password: string;
  brandName: string;
  city: string;
  instagramUrl: string;
  whatsappNumber: string;
  description: string;
}

export interface SellerBrandUpdatePayload {
  name?: string;
  description: string;
  city: string;
  instagram_url: string;
  whatsapp_number: string;
  contact_email: string;
  logo_url?: string | null;
}

export interface CustomerSignUpPayload {
  fullName: string;
  email: string;
  password: string;
}

export interface SellerAuthResult {
  requiresEmailConfirmation: boolean;
  email: string;
  profile: SellerProfile | null;
  brand: SellerBrand | null;
}

// Local fallback persistence used ONLY when Supabase env vars are not configured
interface StoredLocalAccount {
  password: string;
  profile: SellerProfile;
  brand: SellerBrand | null;
}

const LOCAL_ACCOUNTS_STORAGE_KEY = 'zopzo_local_accounts_v1';
const LOCAL_SESSION_STORAGE_KEY = 'zopzo_local_session_email_v1';

let memoryAccounts: Record<string, StoredLocalAccount> = {};
let memorySessionEmail: string | null = null;

function readLocalAccounts(): Record<string, StoredLocalAccount> {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(LOCAL_ACCOUNTS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, StoredLocalAccount>;
        if (parsed && typeof parsed === 'object') {
          memoryAccounts = parsed;
          return parsed;
        }
      }
    } catch {
      // fall back to in-memory mirror
    }
  }
  return memoryAccounts;
}

function writeLocalAccounts(accounts: Record<string, StoredLocalAccount>): void {
  memoryAccounts = accounts;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(LOCAL_ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
    } catch {
      // ignore storage quota / private mode error
    }
  }
}

function readLocalSessionEmail(): string | null {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const val = window.localStorage.getItem(LOCAL_SESSION_STORAGE_KEY);
      memorySessionEmail = val || null;
      return memorySessionEmail;
    } catch {
      return memorySessionEmail;
    }
  }
  return memorySessionEmail;
}

function writeLocalSessionEmail(emailKey: string | null): void {
  memorySessionEmail = emailKey;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      if (emailKey) {
        window.localStorage.setItem(LOCAL_SESSION_STORAGE_KEY, emailKey);
      } else {
        window.localStorage.removeItem(LOCAL_SESSION_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  }
}

function getActiveLocalAccount(): StoredLocalAccount | null {
  const emailKey = readLocalSessionEmail();
  if (!emailKey) return null;
  const accounts = readLocalAccounts();
  return accounts[emailKey.toLowerCase()] ?? null;
}

async function generateUniqueSlug(brandName: string): Promise<string> {
  const base = generateSlugBase(brandName);

  if (!isSupabaseConfigured || !supabase) {
    return base;
  }

  const { data: exactMatch } = await supabase
    .from('brands')
    .select('slug')
    .eq('slug', base)
    .maybeSingle();

  if (!exactMatch) {
    return base;
  }

  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base}-${suffix}`;
}

async function createBrandFromDraft(
  userId: string,
  email: string,
  draft: {
    fullName: string;
    brandName: string;
    slug?: string;
    city: string;
    instagramUrl: string;
    whatsappNumber: string;
    description: string;
  }
): Promise<{ profile: SellerProfile; brand: SellerBrand }> {
  if (!supabase) {
    throw new Error('Supabase client is not initialized.');
  }

  const { data: profileData, error: profileErr } = await supabase
    .from('profiles')
    .upsert(
      {
        id: userId,
        role: 'seller',
        full_name: draft.fullName,
        email,
      },
      { onConflict: 'id' }
    )
    .select('*')
    .single();

  if (profileErr) {
    throw new Error(profileErr.message || 'Unable to create seller profile.');
  }

  const uniqueSlug = draft.slug || (await generateUniqueSlug(draft.brandName));

  const { data: brandData, error: brandErr } = await supabase
    .from('brands')
    .insert({
      seller_id: userId,
      name: draft.brandName,
      slug: uniqueSlug,
      city: draft.city,
      instagram_url: draft.instagramUrl,
      whatsapp_number: draft.whatsappNumber,
      contact_email: email,
      description: draft.description,
      is_approved: false,
      is_featured: false,
    })
    .select('*')
    .single();

  if (brandErr) {
    throw new Error(brandErr.message || 'Unable to create brand profile.');
  }

  return {
    profile: profileData as SellerProfile,
    brand: brandData as SellerBrand,
  };
}

async function loadProfileAndBrandForUser(user: User): Promise<{
  profile: SellerProfile | null;
  brand: SellerBrand | null;
}> {
  if (!supabase) {
    return { profile: null, brand: null };
  }

  const [{ data: profileRow, error: profileErr }, { data: brandRow, error: brandErr }] =
    await Promise.all([
      supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
      supabase.from('brands').select('*').eq('seller_id', user.id).maybeSingle(),
    ]);

  if (profileErr) throw new Error(profileErr.message);
  if (brandErr) throw new Error(brandErr.message);

  // If user just confirmed email after sign-up and brand_draft is in user_metadata, finish onboarding
  const draft = user.user_metadata?.brand_draft as
    | {
        fullName: string;
        brandName: string;
        slug?: string;
        city: string;
        instagramUrl: string;
        whatsappNumber: string;
        description: string;
      }
    | undefined;

  if (!brandRow && draft) {
    const completed = await createBrandFromDraft(
      user.id,
      user.email ?? '',
      draft
    );
    return completed;
  }

  let resolvedProfile = (profileRow as SellerProfile | null) ?? null;
  if (!resolvedProfile) {
    const fallbackProfile = {
      id: user.id,
      role: 'customer' as const,
      full_name: String(user.user_metadata?.full_name ?? ''),
      email: user.email ?? '',
    };
    const { data: insertedProfile } = await supabase
      .from('profiles')
      .upsert(fallbackProfile, { onConflict: 'id', ignoreDuplicates: true })
      .select('*')
      .maybeSingle();

    resolvedProfile = (insertedProfile as SellerProfile | null) ?? {
      ...fallbackProfile,
      created_at: user.created_at ?? new Date().toISOString(),
    };
  }

  return {
    profile: resolvedProfile,
    brand: (brandRow as SellerBrand | null) ?? null,
  };
}

export async function getCurrentSellerSession(): Promise<{
  profile: SellerProfile | null;
  brand: SellerBrand | null;
}> {
  if (!isSupabaseConfigured || !supabase) {
    const active = getActiveLocalAccount();
    return active
      ? { profile: active.profile, brand: active.brand }
      : { profile: null, brand: null };
  }

  const {
    data: { session },
    error: sessionErr,
  } = await supabase.auth.getSession();

  if (sessionErr) {
    throw new Error(sessionErr.message);
  }

  if (!session?.user) {
    return { profile: null, brand: null };
  }

  return loadProfileAndBrandForUser(session.user);
}

export async function signUpCustomer(
  payload: CustomerSignUpPayload
): Promise<SellerAuthResult> {
  const cleanEmail = payload.email.trim();
  const cleanName = payload.fullName.trim();

  if (!isSupabaseConfigured || !supabase) {
    const emailKey = cleanEmail.toLowerCase();
    const accounts = readLocalAccounts();
    if (accounts[emailKey]) {
      throw new Error(
        'An account with this email already exists. Please sign in instead.'
      );
    }

    const now = new Date().toISOString();
    const profile: SellerProfile = {
      id: `user-${Date.now()}`,
      role: 'customer',
      full_name: cleanName,
      email: cleanEmail,
      created_at: now,
    };

    writeLocalAccounts({
      ...accounts,
      [emailKey]: {
        password: payload.password,
        profile,
        brand: null,
      },
    });
    writeLocalSessionEmail(emailKey);

    return {
      requiresEmailConfirmation: false,
      email: cleanEmail,
      profile,
      brand: null,
    };
  }

  const { data, error } = await supabase.auth.signUp({
    email: cleanEmail,
    password: payload.password,
    options: {
      data: {
        full_name: cleanName,
        role: 'customer',
      },
    },
  });

  if (error) {
    throw new Error(error.message || 'Sign up failed.');
  }

  if (!data.user) {
    throw new Error('Account creation did not return a user.');
  }

  if (!data.session) {
    return {
      requiresEmailConfirmation: true,
      email: cleanEmail,
      profile: null,
      brand: null,
    };
  }

  const sessionData = await loadProfileAndBrandForUser(data.user);
  return {
    requiresEmailConfirmation: false,
    email: cleanEmail,
    profile: sessionData.profile,
    brand: sessionData.brand,
  };
}

export async function signUpSeller(
  payload: SellerSignUpPayload
): Promise<SellerAuthResult> {
  const cleanEmail = payload.email.trim();
  const uniqueSlug = await generateUniqueSlug(payload.brandName);

  if (!isSupabaseConfigured || !supabase) {
    const emailKey = cleanEmail.toLowerCase();
    const accounts = readLocalAccounts();
    if (accounts[emailKey]) {
      throw new Error(
        'An account with this email already exists. Please sign in instead.'
      );
    }

    const now = new Date().toISOString();
    const simUserId = `seller-${Date.now()}`;
    const profile: SellerProfile = {
      id: simUserId,
      role: 'seller',
      full_name: payload.fullName.trim(),
      email: cleanEmail,
      created_at: now,
    };
    const brand: SellerBrand = {
      id: `brand-${Date.now()}`,
      seller_id: simUserId,
      name: payload.brandName.trim(),
      slug: uniqueSlug,
      logo_url: null,
      description: payload.description.trim(),
      city: payload.city.trim(),
      instagram_url: payload.instagramUrl.trim(),
      whatsapp_number: payload.whatsappNumber.trim(),
      contact_email: cleanEmail,
      is_approved: false,
      is_featured: false,
      created_at: now,
    };

    writeLocalAccounts({
      ...accounts,
      [emailKey]: {
        password: payload.password,
        profile,
        brand,
      },
    });
    writeLocalSessionEmail(emailKey);

    return {
      requiresEmailConfirmation: false,
      email: cleanEmail,
      profile,
      brand,
    };
  }

  const brandDraft = {
    fullName: payload.fullName.trim(),
    brandName: payload.brandName.trim(),
    slug: uniqueSlug,
    city: payload.city.trim(),
    instagramUrl: payload.instagramUrl.trim(),
    whatsappNumber: payload.whatsappNumber.trim(),
    description: payload.description.trim(),
  };

  const { data, error } = await supabase.auth.signUp({
    email: cleanEmail,
    password: payload.password,
    options: {
      data: {
        full_name: payload.fullName.trim(),
        role: 'seller',
        brand_draft: brandDraft,
      },
    },
  });

  if (error) {
    throw new Error(error.message || 'Sign up failed.');
  }

  if (!data.user) {
    throw new Error('Account creation did not return a user.');
  }

  // Email confirmation enabled in Supabase project -> session is null until verified
  if (!data.session) {
    return {
      requiresEmailConfirmation: true,
      email: cleanEmail,
      profile: null,
      brand: null,
    };
  }

  const completed = await createBrandFromDraft(
    data.user.id,
    cleanEmail,
    brandDraft
  );

  return {
    requiresEmailConfirmation: false,
    email: cleanEmail,
    profile: completed.profile,
    brand: completed.brand,
  };
}

export async function signInSeller(
  email: string,
  password: string
): Promise<{ profile: SellerProfile | null; brand: SellerBrand | null }> {
  const cleanEmail = email.trim();

  if (!isSupabaseConfigured || !supabase) {
    const emailKey = cleanEmail.toLowerCase();
    const accounts = readLocalAccounts();
    const matched = accounts[emailKey];
    if (!matched) {
      throw new Error(
        'No account found for this email. Please sign up first.'
      );
    }
    if (matched.password !== password) {
      throw new Error('Incorrect password. Please try again.');
    }
    writeLocalSessionEmail(emailKey);
    return { profile: matched.profile, brand: matched.brand };
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: cleanEmail,
    password,
  });

  if (error) {
    throw new Error(error.message || 'Invalid email or password.');
  }

  if (!data.user) {
    throw new Error('Sign in failed.');
  }

  return loadProfileAndBrandForUser(data.user);
}

export async function signOutSeller(): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    writeLocalSessionEmail(null);
    return;
  }
  const { error } = await supabase.auth.signOut();
  if (error) {
    throw new Error(error.message || 'Sign out failed.');
  }
}

export async function uploadBrandLogo(
  sellerId: string,
  file: File
): Promise<{ publicUrl: string; savedPercent: number; compressedBytes: number }> {
  const compressed = await compressBrandLogo(file);

  const savedPercent =
    compressed.originalBytes > 0
      ? Math.max(
          0,
          Math.round(
            ((compressed.originalBytes - compressed.compressedBytes) /
              compressed.originalBytes) *
              100
          )
        )
      : 0;

  if (!isSupabaseConfigured || !supabase) {
    return {
      publicUrl: compressed.dataUrl,
      savedPercent,
      compressedBytes: compressed.compressedBytes,
    };
  }

  const rand = Math.random().toString(36).slice(2, 6);
  const filePath = `${sellerId}/logo-${Date.now()}-${rand}.${compressed.extension}`;

  const { error: uploadError } = await supabase.storage
    .from('brand-logos')
    .upload(filePath, compressed.blob, {
      cacheControl: '31536000',
      contentType: compressed.contentType,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(uploadError.message || 'Failed to upload brand logo.');
  }

  const { data } = supabase.storage.from('brand-logos').getPublicUrl(filePath);
  if (!data?.publicUrl) {
    throw new Error('Could not generate public URL for uploaded logo.');
  }

  return {
    publicUrl: data.publicUrl,
    savedPercent,
    compressedBytes: compressed.compressedBytes,
  };
}

export async function cleanupBrandLogoUrl(
  logoUrl: string | null | undefined
): Promise<void> {
  await deleteStorageObjectsByUrls('brand-logos', [logoUrl]);
}

export async function cleanupAbandonedProductImages(
  urls: string[]
): Promise<void> {
  await deleteStorageObjectsByUrls('product-images', urls);
}

export async function updateSellerBrand(
  brandId: string,
  sellerId: string,
  updates: SellerBrandUpdatePayload
): Promise<SellerBrand> {
  if (!isSupabaseConfigured || !supabase) {
    const active = getActiveLocalAccount();
    if (!active?.brand) {
      throw new Error('No active brand profile found.');
    }
    const updatedBrand: SellerBrand = {
      ...active.brand,
      ...updates,
    };
    const emailKey = active.profile.email.toLowerCase();
    const accounts = readLocalAccounts();
    if (accounts[emailKey]) {
      writeLocalAccounts({
        ...accounts,
        [emailKey]: { ...accounts[emailKey], brand: updatedBrand },
      });
    }
    return updatedBrand;
  }

  const payload: Record<string, string | null> = {
    description: updates.description.trim(),
    city: updates.city.trim(),
    instagram_url: updates.instagram_url.trim(),
    whatsapp_number: updates.whatsapp_number.trim(),
    contact_email: updates.contact_email.trim(),
  };

  if (updates.logo_url !== undefined) {
    payload.logo_url = updates.logo_url;
  }
  if (updates.name !== undefined && updates.name.trim()) {
    payload.name = updates.name.trim();
  }

  const { data, error } = await supabase
    .from('brands')
    .update(payload)
    .eq('id', brandId)
    .eq('seller_id', sellerId)
    .select('*')
    .single();

  if (error) {
    throw new Error(error.message || 'Failed to update brand profile.');
  }

  return data as SellerBrand;
}

export async function createSellerBrandAfterAuth(
  userId: string,
  email: string,
  draft: {
    fullName: string;
    brandName: string;
    city: string;
    instagramUrl: string;
    whatsappNumber: string;
    description: string;
  }
): Promise<{ profile: SellerProfile; brand: SellerBrand }> {
  if (!isSupabaseConfigured || !supabase) {
    const slug = await generateUniqueSlug(draft.brandName);
    const now = new Date().toISOString();
    const emailKey = email.trim().toLowerCase();
    const accounts = readLocalAccounts();
    const existing = accounts[emailKey];

    const profile: SellerProfile = {
      id: existing?.profile.id ?? userId,
      role: 'seller',
      full_name: draft.fullName,
      email: email.trim(),
      created_at: existing?.profile.created_at ?? now,
    };
    const brand: SellerBrand = {
      id: `brand-${Date.now()}`,
      seller_id: profile.id,
      name: draft.brandName,
      slug,
      logo_url: null,
      description: draft.description,
      city: draft.city,
      instagram_url: draft.instagramUrl,
      whatsapp_number: draft.whatsappNumber,
      contact_email: email.trim(),
      is_approved: false,
      is_featured: false,
      created_at: now,
    };

    writeLocalAccounts({
      ...accounts,
      [emailKey]: {
        password: existing?.password ?? '',
        profile,
        brand,
      },
    });
    writeLocalSessionEmail(emailKey);

    return { profile, brand };
  }

  return createBrandFromDraft(userId, email, draft);
}

// ============================================================================
// SELLER PRODUCT CRUD & IMAGE UPLOAD (strictly scoped by seller_id)
// ============================================================================

export interface SellerProductPayload {
  name: string;
  category: string;
  price: number;
  description: string;
  sizes: string[];
  colors: string[];
  stock_count: number;
  images: string[];
  is_published: boolean;
}

function ensurePreviewProducts(sellerId: string, brandId: string): SellerProductRecord[] {
  return ensurePreviewSellerProducts(sellerId, brandId);
}

function ensurePreviewOrders(sellerId: string): SellerOrderRecord[] {
  return getPreviewSellerOrders(sellerId);
}

export function validateSellerProductPayload(payload: SellerProductPayload): void {
  if (!payload.name || payload.name.trim().length < 2) {
    throw new Error('Product name must be at least 2 characters.');
  }
  if (!payload.category || !payload.category.trim()) {
    throw new Error('Please select a product category.');
  }
  if (!Number.isFinite(payload.price) || payload.price <= 0) {
    throw new Error('Price in INR must be greater than 0.');
  }
  if (!Number.isInteger(payload.stock_count) || payload.stock_count < 0) {
    throw new Error('Stock quantity must be a whole number (0 or greater).');
  }
  if (!Array.isArray(payload.sizes) || payload.sizes.length < 1) {
    throw new Error('Select at least one available size.');
  }
  if (
    !Array.isArray(payload.images) ||
    payload.images.length < 1 ||
    payload.images.length > 4
  ) {
    throw new Error('Upload between 1 and 4 product images.');
  }
}

export async function uploadProductImage(
  sellerId: string,
  file: File
): Promise<{ publicUrl: string; savedPercent: number; compressedBytes: number }> {
  const compressed = await compressProductImage(file);

  const savedPercent =
    compressed.originalBytes > 0
      ? Math.max(
          0,
          Math.round(
            ((compressed.originalBytes - compressed.compressedBytes) /
              compressed.originalBytes) *
              100
          )
        )
      : 0;

  if (!isSupabaseConfigured || !supabase) {
    return {
      publicUrl: compressed.dataUrl,
      savedPercent,
      compressedBytes: compressed.compressedBytes,
    };
  }

  const rand = Math.random().toString(36).slice(2, 7);
  const filePath = `${sellerId}/prod-${Date.now()}-${rand}.${compressed.extension}`;

  const { error: uploadError } = await supabase.storage
    .from('product-images')
    .upload(filePath, compressed.blob, {
      cacheControl: '31536000',
      contentType: compressed.contentType,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(uploadError.message || 'Failed to upload product image.');
  }

  const { data } = supabase.storage.from('product-images').getPublicUrl(filePath);
  if (!data?.publicUrl) {
    throw new Error('Could not generate public URL for uploaded product image.');
  }

  return {
    publicUrl: data.publicUrl,
    savedPercent,
    compressedBytes: compressed.compressedBytes,
  };
}

export async function fetchSellerProducts(
  sellerId: string,
  brandId: string
): Promise<SellerProductRecord[]> {
  if (!isSupabaseConfigured || !supabase) {
    return [...ensurePreviewProducts(sellerId, brandId)];
  }

  const { data, error } = await supabase
    .from('products')
    .select(
      'id, brand_id, seller_id, name, description, price, category, sizes, colors, stock_count, images, is_published, created_at'
    )
    .eq('seller_id', sellerId)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message || 'Unable to load your product inventory.');
  }

  return (data as SellerProductRecord[]).map((row) => ({
    ...row,
    price: Number(row.price),
    sizes: row.sizes ?? [],
    colors: row.colors ?? [],
    images: row.images ?? [],
    description: row.description ?? '',
  }));
}

export async function createSellerProduct(
  sellerId: string,
  brandId: string,
  payload: SellerProductPayload
): Promise<SellerProductRecord> {
  validateSellerProductPayload(payload);

  const sanitized = {
    brand_id: brandId,
    seller_id: sellerId,
    name: payload.name.trim(),
    description: payload.description.trim(),
    price: Number(payload.price),
    category: payload.category.trim(),
    sizes: payload.sizes,
    colors: payload.colors.map((c) => c.trim()).filter(Boolean),
    stock_count: Number(payload.stock_count),
    images: payload.images,
    is_published: Boolean(payload.is_published),
  };

  if (!isSupabaseConfigured || !supabase) {
    const newRecord: SellerProductRecord = {
      id: `prod-${Date.now()}`,
      created_at: new Date().toISOString(),
      ...sanitized,
    };
    const list = ensurePreviewProducts(sellerId, brandId);
    setPreviewSellerProducts(sellerId, [newRecord, ...list]);
    return newRecord;
  }

  const { data, error } = await supabase
    .from('products')
    .insert(sanitized)
    .select('*')
    .single();

  if (error) {
    throw new Error(error.message || 'Failed to create product.');
  }

  return {
    ...(data as SellerProductRecord),
    price: Number((data as SellerProductRecord).price),
  };
}

export async function updateSellerProduct(
  productId: string,
  sellerId: string,
  payload: SellerProductPayload
): Promise<SellerProductRecord> {
  validateSellerProductPayload(payload);

  const sanitized = {
    name: payload.name.trim(),
    description: payload.description.trim(),
    price: Number(payload.price),
    category: payload.category.trim(),
    sizes: payload.sizes,
    colors: payload.colors.map((c) => c.trim()).filter(Boolean),
    stock_count: Number(payload.stock_count),
    images: payload.images,
    is_published: Boolean(payload.is_published),
  };

  if (!isSupabaseConfigured || !supabase) {
    const list = ensurePreviewProducts(sellerId, '');
    let updatedItem: SellerProductRecord | null = null;
    const nextList = list.map((item) => {
      if (item.id === productId && item.seller_id === sellerId) {
        updatedItem = { ...item, ...sanitized };
        return updatedItem;
      }
      return item;
    });
    if (!updatedItem) {
      throw new Error('Product not found for this seller.');
    }
    setPreviewSellerProducts(sellerId, nextList);
    return updatedItem;
  }

  const { data: existingRow } = await supabase
    .from('products')
    .select('images')
    .eq('id', productId)
    .eq('seller_id', sellerId)
    .maybeSingle();

  const previousImages = (existingRow?.images as string[] | undefined) ?? [];

  const { data, error } = await supabase
    .from('products')
    .update(sanitized)
    .eq('id', productId)
    .eq('seller_id', sellerId)
    .select('*')
    .single();

  if (error) {
    throw new Error(error.message || 'Failed to update product.');
  }

  const removedUrls = previousImages.filter(
    (oldUrl) => !sanitized.images.includes(oldUrl)
  );
  if (removedUrls.length > 0) {
    await deleteStorageObjectsByUrls('product-images', removedUrls);
  }

  return {
    ...(data as SellerProductRecord),
    price: Number((data as SellerProductRecord).price),
  };
}

export async function toggleSellerProductPublish(
  productId: string,
  sellerId: string,
  isPublished: boolean
): Promise<SellerProductRecord> {
  if (!isSupabaseConfigured || !supabase) {
    const list = ensurePreviewProducts(sellerId, '');
    let updatedItem: SellerProductRecord | null = null;
    const nextList = list.map((item) => {
      if (item.id === productId && item.seller_id === sellerId) {
        updatedItem = { ...item, is_published: isPublished };
        return updatedItem;
      }
      return item;
    });
    if (!updatedItem) throw new Error('Product not found.');
    setPreviewSellerProducts(sellerId, nextList);
    return updatedItem;
  }

  const { data, error } = await supabase
    .from('products')
    .update({ is_published: isPublished })
    .eq('id', productId)
    .eq('seller_id', sellerId)
    .select('*')
    .single();

  if (error) {
    throw new Error(error.message || 'Unable to update publication status.');
  }

  return {
    ...(data as SellerProductRecord),
    price: Number((data as SellerProductRecord).price),
  };
}

export async function deleteSellerProduct(
  productId: string,
  sellerId: string
): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    const list = ensurePreviewProducts(sellerId, '');
    setPreviewSellerProducts(
      sellerId,
      list.filter((item) => !(item.id === productId && item.seller_id === sellerId))
    );
    return;
  }

  const { data: existingRow } = await supabase
    .from('products')
    .select('images')
    .eq('id', productId)
    .eq('seller_id', sellerId)
    .maybeSingle();

  const existingImages = (existingRow?.images as string[] | undefined) ?? [];

  const { error } = await supabase
    .from('products')
    .delete()
    .eq('id', productId)
    .eq('seller_id', sellerId);

  if (error) {
    throw new Error(error.message || 'Unable to delete product.');
  }

  if (existingImages.length > 0) {
    await deleteStorageObjectsByUrls('product-images', existingImages);
  }
}

export async function fetchSellerOrders(
  sellerId: string
): Promise<SellerOrderRecord[]> {
  if (!isSupabaseConfigured || !supabase) {
    return [...ensurePreviewOrders(sellerId)];
  }

  const { data, error } = await supabase
    .from('orders')
    .select(
      `
      id, order_code, product_id, brand_id, seller_id, selected_size, selected_color, quantity,
      customer_name, customer_phone, customer_email, delivery_address, city, pincode, customer_note, status, created_at,
      products(name, price)
    `
    )
    .eq('seller_id', sellerId)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message || 'Unable to load order requests.');
  }

  return (
    data as unknown as Array<
      SellerOrderRecord & {
        products?:
          | { name?: string; price?: number | string }
          | { name?: string; price?: number | string }[]
          | null;
      }
    >
  ).map((row) => {
    const prod = Array.isArray(row.products) ? row.products[0] : row.products;
    return {
      ...row,
      product_name: prod?.name ?? 'Studio Garment',
      product_price: prod?.price !== undefined ? Number(prod.price) : undefined,
      customer_note: row.customer_note ?? '',
    };
  });
}

export async function updateSellerOrderStatus(
  orderId: string,
  sellerId: string,
  status: OrderStatus
): Promise<SellerOrderRecord> {
  if (!isSupabaseConfigured || !supabase) {
    return updatePreviewOrderStatus(orderId, sellerId, status);
  }

  const { data, error } = await supabase
    .from('orders')
    .update({ status })
    .eq('id', orderId)
    .eq('seller_id', sellerId)
    .select('*, products(name, price)')
    .single();

  if (error) {
    throw new Error(error.message || 'Unable to update order status.');
  }

  const row = data as unknown as SellerOrderRecord & {
    products?:
      | { name?: string; price?: number | string }
      | { name?: string; price?: number | string }[]
      | null;
  };
  const prod = Array.isArray(row.products) ? row.products[0] : row.products;

  return {
    ...row,
    product_name: prod?.name ?? 'Studio Garment',
    product_price: prod?.price !== undefined ? Number(prod.price) : undefined,
    customer_note: row.customer_note ?? '',
  };
}

