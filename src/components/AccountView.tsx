import React, { useEffect, useState } from 'react';
import { ArrowRight, LogOut, Shield, User } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { Product, SellerBrand, SellerProfile } from '../types';
import { getCurrentSellerSession, signOutSeller } from '../services/sellerService';
import { SellerAuthView } from './SellerAuthView';
import { SellerDashboardView } from './SellerDashboardView';

interface AccountViewProps {
  products: Product[];
  onPreviewStorefront: (brandSlug: string) => void;
  onSelectProduct: (product: Product) => void;
  onRefreshCatalog: () => void;
  onOpenAdminPanel?: () => void;
}

export const AccountView: React.FC<AccountViewProps> = ({
  products,
  onPreviewStorefront,
  onSelectProduct,
  onRefreshCatalog,
  onOpenAdminPanel,
}) => {
  const [loadingSession, setLoadingSession] = useState<boolean>(true);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [profile, setProfile] = useState<SellerProfile | null>(null);
  const [brand, setBrand] = useState<SellerBrand | null>(null);
  const [wantsSellerOnboarding, setWantsSellerOnboarding] = useState<boolean>(false);

  const loadSession = async () => {
    setLoadingSession(true);
    setSessionError(null);
    try {
      const current = await getCurrentSellerSession();
      setProfile(current.profile);
      setBrand(current.brand);
    } catch (err) {
      setSessionError(
        err instanceof Error ? err.message : 'Unable to verify seller session.'
      );
    } finally {
      setLoadingSession(false);
    }
  };

  useEffect(() => {
    void loadSession();

    if (!isSupabaseConfigured || !supabase) return;

    const { data: authSub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        setProfile(null);
        setBrand(null);
        setWantsSellerOnboarding(false);
      } else if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        void loadSession();
      }
    });

    return () => {
      authSub.subscription.unsubscribe();
    };
  }, []);

  const isAuthenticated = Boolean(profile || brand);

  return (
    <section className="py-8 sm:py-12">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-10">
        {loadingSession ? (
          <div className="max-w-xl mx-auto border border-[#E5E2DC] bg-[#FAF9F6] p-8 animate-pulse space-y-4">
            <div className="h-3 w-32 bg-[#E5E2DC]" />
            <div className="h-8 w-56 bg-[#EFECE5]" />
            <div className="h-11 w-full bg-[#EFECE5]" />
            <div className="h-11 w-full bg-[#EFECE5]" />
          </div>
        ) : sessionError ? (
          <div className="max-w-xl mx-auto border border-[#E5E2DC] bg-[#F3F0EA]/60 p-8 text-center">
            <h1 className="font-serif text-2xl text-[#1A1A1A] mb-2">
              Unable to load studio session
            </h1>
            <p className="text-sm text-[#5C5852] mb-6">{sessionError}</p>
            <button
              type="button"
              onClick={() => void loadSession()}
              className="min-h-[44px] px-6 py-2.5 bg-[#1A1A1A] text-[#FAF9F6] text-[13px] font-medium"
            >
              Retry
            </button>
          </div>
        ) : !isAuthenticated ? (
          <SellerAuthView
            onAuthenticated={(nextProfile, nextBrand) => {
              setProfile(nextProfile);
              setBrand(nextBrand);
              onRefreshCatalog();
            }}
          />
        ) : profile?.role === 'admin' && !brand ? (
          <div className="max-w-xl mx-auto border border-[#E5E2DC] bg-[#FAF9F6] p-7 sm:p-9 space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-2 text-[12px] uppercase tracking-[0.14em] text-[#5C5852] mb-2">
                  <Shield className="w-3.5 h-3.5 text-[#1A1A1A]" strokeWidth={1.5} />
                  <span>Administrator Session</span>
                </div>
                <h1 className="font-serif text-3xl text-[#1A1A1A]">
                  {profile.full_name || 'Marketplace Admin'}
                </h1>
                <p className="text-[13px] text-[#5C5852] mt-1">{profile.email}</p>
              </div>
            </div>

            <p className="text-[14px] text-[#5C5852] leading-relaxed">
              Your account holds marketplace administrator privileges to approve
              independent studios, curate featured homepage labels, inspect orders,
              and resolve listing reports.
            </p>

            <div className="flex flex-col sm:flex-row gap-3">
              {onOpenAdminPanel && (
                <button
                  type="button"
                  onClick={onOpenAdminPanel}
                  className="flex-1 min-h-[44px] px-5 py-2.5 bg-[#1A1A1A] text-[#FAF9F6] text-[13px] font-medium hover:bg-[#333333] transition-colors inline-flex items-center justify-center gap-2"
                >
                  <span>Open Admin Panel</span>
                  <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                </button>
              )}

              <button
                type="button"
                onClick={async () => {
                  await signOutSeller();
                  setProfile(null);
                  setBrand(null);
                  setWantsSellerOnboarding(false);
                }}
                className="min-h-[44px] px-5 py-2.5 border border-[#E5E2DC] text-[13px] font-medium text-[#1A1A1A] hover:border-[#1A1A1A] inline-flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" strokeWidth={1.5} />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        ) : profile?.role === 'customer' && !brand && !wantsSellerOnboarding ? (
          <div className="max-w-xl mx-auto border border-[#E5E2DC] bg-[#FAF9F6] p-7 sm:p-9 space-y-6">
            <div>
              <div className="inline-flex items-center gap-2 text-[12px] uppercase tracking-[0.14em] text-[#5C5852] mb-2">
                <User className="w-3.5 h-3.5 text-[#1A1A1A]" strokeWidth={1.5} />
                <span>Member Account</span>
              </div>
              <h1 className="font-serif text-3xl text-[#1A1A1A]">
                {profile.full_name || 'Zopzo Member'}
              </h1>
              <p className="text-[13px] text-[#5C5852] mt-1">{profile.email}</p>
            </div>

            <p className="text-[14px] text-[#5C5852] leading-relaxed">
              You are signed in to Zopzo. You can browse independent studios, submit
              direct order requests, or apply to launch your own brand storefront.
            </p>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => setWantsSellerOnboarding(true)}
                className="flex-1 min-h-[44px] px-5 py-2.5 border border-[#1A1A1A] bg-[#FAF9F6] text-[#1A1A1A] text-[13px] font-medium hover:bg-[#F3F0EA] transition-colors inline-flex items-center justify-center gap-2"
              >
                <span>Apply to Sell a Brand</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
              </button>

              <button
                type="button"
                onClick={async () => {
                  await signOutSeller();
                  setProfile(null);
                  setBrand(null);
                  setWantsSellerOnboarding(false);
                }}
                className="min-h-[44px] px-5 py-2.5 bg-[#1A1A1A] text-[#FAF9F6] text-[13px] font-medium hover:bg-[#333333] inline-flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" strokeWidth={1.5} />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {profile?.role === 'admin' && onOpenAdminPanel && (
              <div className="border border-[#1A1A1A] bg-[#F3F0EA]/70 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-2.5 text-[13px] text-[#1A1A1A]">
                  <Shield className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                  <span>Signed in with marketplace Admin privileges.</span>
                </div>
                <button
                  type="button"
                  onClick={onOpenAdminPanel}
                  className="min-h-[40px] px-4 py-2 bg-[#1A1A1A] text-[#FAF9F6] text-[12px] font-medium hover:bg-[#333333] inline-flex items-center gap-1.5 shrink-0"
                >
                  <span>Open Admin Panel</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <SellerDashboardView
              key={brand?.id ?? profile?.id ?? 'seller'}
              profile={profile}
              brand={brand}
              products={products}
              onBrandUpdated={(updated) => setBrand(updated)}
              onSignedOut={() => {
                setProfile(null);
                setBrand(null);
                setWantsSellerOnboarding(false);
              }}
              onPreviewStorefront={onPreviewStorefront}
              onSelectProduct={onSelectProduct}
              onRefreshCatalog={onRefreshCatalog}
            />
          </div>
        )}
      </div>
    </section>
  );
};
