import React, { useState } from 'react';
import Footer from '../components/Footer';
import { Outlet } from 'react-router-dom';
import OwnerHeader from '../components/header/OwnerHeader';
import OwnerSidebar from '../components/sidebar/OwnerSidebar';
import { useAuthStore } from '../supabase/store/AuthStore';
import { AlertTriangle, ArrowRight, QrCode, X } from 'lucide-react';
import UpiSettingsModal from '../pages/owner/UpiSettingsModal';

const OwnerLayout = () => {
  const profile = useAuthStore((state) => state.profile);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isUpiModalOpen, setIsUpiModalOpen] = useState(false);
  const [dismissToast, setDismissToast] = useState(false);

  // Show banner toast if profile exists and upi_id is empty/null
  const showUpiWarningToast = Boolean(profile && !profile.upi_id && !dismissToast);

  return (
    <div className="min-h-screen flex flex-col bg-app-bg text-app-text-primary antialiased selection:bg-app-accent-glow selection:text-app-accent transition-colors">
      <OwnerHeader onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)} />

      <div className="grow flex w-full items-stretch relative">
        <div className="absolute top-10 left-64 -z-10 w-96 h-96 bg-blue-500/5 blur-[120px] rounded-full pointer-events-none hidden lg:block" />

        {/* Desktop Sidebar */}
        <div className="hidden lg:block self-stretch shrink-0">
          <OwnerSidebar onOpenUpiModal={() => setIsUpiModalOpen(true)} />
        </div>

        {/* Mobile Sidebar Backdrop */}
        {isSidebarOpen && (
          <div 
            className="fixed inset-0 z-50 lg:hidden bg-black/60 backdrop-blur-xs transition-opacity duration-300"
            onClick={() => setIsSidebarOpen(false)}
          />
        )}

        {/* Mobile Sidebar Sliding Drawer */}
        <div className={`fixed inset-y-0 left-0 z-50 w-70 bg-app-sidebar-bg border-r border-app-sidebar-border p-6 flex flex-col justify-between transform transition-transform duration-300 ease-in-out lg:hidden ${
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}>
          <OwnerSidebar 
            isMobile 
            onClose={() => setIsSidebarOpen(false)} 
            onOpenUpiModal={() => setIsUpiModalOpen(true)}
          />
        </div>

        <main className="grow px-4 sm:px-10 py-6 bg-linear-to-b from-app-bg-from via-app-bg-from to-app-bg-to flex flex-col space-y-3 overflow-x-hidden transition-all">
          <div className="w-full max-w-7xl mx-auto grow flex flex-col">
            
            {/* Missing UPI Warning Toast */}
            {showUpiWarningToast && (
              <div className="mb-5 p-4 bg-amber-500/10 border border-amber-500/30 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-amber-500/20 text-amber-500 rounded-xl shrink-0">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-app-text-primary">
                      Please add your UPI ID
                    </h4>
                    <p className="text-[11px] text-app-text-muted mt-0.5">
                      Tenants cannot transfer direct monthly rent payments until you configure your UPI address.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-auto">
                  <button
                    type="button"
                    onClick={() => setIsUpiModalOpen(true)}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold transition shadow-sm cursor-pointer"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>Add UPI ID</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDismissToast(true)}
                    title="Dismiss for now"
                    className="p-2 text-app-text-muted hover:text-app-text-primary rounded-lg transition cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            <p className="text-app-text-primary mb-4 text-md sm:text-lg font-bold capitalize">
              Welcome back, {profile?.full_name || 'Owner'}!
            </p>
            <Outlet /> 
          </div>
        </main>
      </div>

      <Footer />

      {/* Conditionally rendered so hooks only run when modal is open */}
      {isUpiModalOpen && (
        <UpiSettingsModal
          isOpen={isUpiModalOpen}
          onClose={() => setIsUpiModalOpen(false)}
        />
      )}
    </div>
  );
};

export default OwnerLayout;