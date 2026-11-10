import React from 'react';
import { NavLink } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Building2, 
  Calculator, 
  UserCheck, 
  QrCode, 
  Info, 
  HelpCircle,
  AlertCircle 
} from 'lucide-react';
import { useAuthStore } from '../../supabase/store/AuthStore';

const OwnerSidebar = ({ isMobile, onClose, onOpenUpiModal }) => {
  const profile = useAuthStore((state) => state.profile);
  const hasUpi = Boolean(profile?.upi_id);

  const linkStyle = ({ isActive }) =>
    `w-full flex items-center space-x-3 px-4 py-3 rounded-xl transition-all font-medium text-sm ${
      isActive
        ? 'bg-app-accent-glow border border-app-accent-border text-app-accent shadow-xs'
        : 'text-app-text-secondary hover:bg-app-card-to hover:text-app-text-primary border border-transparent'
    }`;

  const containerClass = isMobile
    ? "flex flex-col h-full justify-between"
    : "w-70 sticky top-19 h-full bg-app-sidebar-bg border-r border-app-sidebar-border py-6 pl-10 pr-4 flex flex-col justify-between shrink-0 overflow-y-auto custom-scrollbar transition-colors";

  return (
    <div className={containerClass}>
      <div className="space-y-2">
        <NavLink 
          to="/owner-dashboard" 
          end 
          className={linkStyle} 
          onClick={isMobile ? onClose : undefined}
        >
          <LayoutDashboard className="w-4 h-4 shrink-0" />
          <span>Dashboard Overview</span>
        </NavLink>

        <NavLink 
          to="/owner-dashboard/properties" 
          className={linkStyle} 
          onClick={isMobile ? onClose : undefined}
        >
          <Building2 className="w-4 h-4 shrink-0" />
          <span>Manage Properties</span>
        </NavLink>

        <NavLink 
          to="/owner-dashboard/pending-requests" 
          className={linkStyle} 
          onClick={isMobile ? onClose : undefined}
        >
          <UserCheck className="w-4 h-4 shrink-0" />
          <span>Pending Requests</span>
        </NavLink>

        <NavLink 
          to="/owner-dashboard/calculator" 
          className={linkStyle} 
          onClick={isMobile ? onClose : undefined}
        >
          <Calculator className="w-4 h-4 shrink-0" />
          <span>Rent Calculator</span>
        </NavLink>

        {/* Dedicated UPI Settings Button */}
        <button
          type="button"
          onClick={() => {
            if (isMobile && onClose) onClose();
            if (onOpenUpiModal) onOpenUpiModal();
          }}
          className={`w-full flex items-center justify-between px-4 py-3 rounded-xl font-medium text-sm transition-all border cursor-pointer ${
            hasUpi
              ? 'text-app-text-secondary hover:bg-app-card-to hover:text-app-text-primary border-transparent'
              : 'bg-amber-500/10 text-amber-500 border-amber-500/30 hover:bg-amber-500/20'
          }`}
        >
          <div className="flex items-center space-x-3 truncate">
            <QrCode className="w-4 h-4 shrink-0" />
            <span className="truncate">{hasUpi ? 'UPI Settings' : 'Add UPI ID'}</span>
          </div>

          {!hasUpi && (
            <span className="relative flex h-2 w-2 shrink-0 ml-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
            </span>
          )}
        </button>

        <NavLink 
          to="/owner-dashboard/about" 
          className={linkStyle} 
          onClick={isMobile ? onClose : undefined}
        >
          <Info className="w-4 h-4 shrink-0" />
          <span>About</span>
        </NavLink>

        <NavLink 
          to="/owner-dashboard/contact" 
          className={linkStyle} 
          onClick={isMobile ? onClose : undefined}
        >
          <HelpCircle className="w-4 h-4 shrink-0" />
          <span>Help</span>
        </NavLink>
      </div>
    </div>
  );
};

export default OwnerSidebar;