import React, { useState } from 'react';
import { 
  Building2, 
  Calendar, 
  DollarSign, 
  MessageSquare, 
  RefreshCw, 
  BarChart3, 
  Search, 
  ShieldCheck, 
  Home, 
  PlusCircle,
  Menu,
  X,
  Waves,
  User,
  Shield,
  ChevronDown,
  Sparkles,
  Compass,
  FolderKanban,
  FileText,
  Wrench
} from 'lucide-react';
import { UserProfile, UserRole } from '../types';
import { useGoogleWorkspace } from '../context/GoogleWorkspaceContext';
import { useOps } from '../context/OpsContext';
import { GoogleSignInButton } from './Workspace/GoogleSignInButton';

export type ActiveTab = 
  | 'booking' 
  | 'owner_dashboard' 
  | 'workspace'
  | 'operations'
  | 'staff_portal'
  | 'dynamic_pricing' 
  | 'guest_automation' 
  | 'channel_sync' 
  | 'analytics'
  | 'guest_portal'
  | 'admin_panel';

interface NavbarProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  onOpenAppraisal: () => void;
  onOpenGuestPortal: () => void;
  currentUser: UserProfile;
  allUsers: UserProfile[];
  onSwitchUser: (user: UserProfile) => void;
  pendingReviewsCount?: number;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  onOpenAppraisal,
  onOpenGuestPortal,
  currentUser,
  allUsers,
  onSwitchUser,
  pendingReviewsCount = 0
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const { googleUser, needsAuth, isLoggingIn, signIn } = useGoogleWorkspace();
  const { opsAccount } = useOps();

  // Define nav items based on role
  const getNavItems = () => {
    if (currentUser.role === 'guest') {
      return [
        { id: 'booking', label: 'Explore Rentals', icon: Search, badge: 'Direct Rates' },
        { id: 'guest_portal', label: 'My Reservation', icon: ShieldCheck },
        { id: 'staff_portal', label: 'Staff Portal', icon: Wrench },
      ];
    } else if (currentUser.role === 'owner') {
      return [
        { id: 'owner_dashboard', label: 'Owner Portal', icon: Building2 },
        { id: 'workspace', label: 'Workspace', icon: FolderKanban, badge: !needsAuth ? 'Synced' : undefined },
        { id: 'dynamic_pricing', label: 'Pricing', icon: DollarSign },
        { id: 'guest_automation', label: 'Automation', icon: MessageSquare },
        { id: 'channel_sync', label: 'Channels', icon: RefreshCw },
        { id: 'analytics', label: 'Analytics', icon: BarChart3 },
        { id: 'booking', label: 'Guest View', icon: Search },
      ];
    } else {
      // Admin role
      return [
        { id: 'operations', label: 'Ops & Contracts', icon: FileText },
        { id: 'admin_panel', label: 'Admin', icon: Shield, badge: pendingReviewsCount > 0 ? `${pendingReviewsCount}` : undefined },
        { id: 'workspace', label: 'Workspace', icon: FolderKanban, badge: !needsAuth ? 'Synced' : undefined },
        { id: 'owner_dashboard', label: 'Owner Portal', icon: Building2 },
        { id: 'booking', label: 'Rentals', icon: Search },
        { id: 'dynamic_pricing', label: 'Pricing', icon: DollarSign },
        { id: 'analytics', label: 'Analytics', icon: BarChart3 },
      ];
    }
  };

  const navItems = getNavItems();

  const handleTabClick = (tabId: string) => {
    setActiveTab(tabId as ActiveTab);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md text-sky-950 shadow-sm border-b border-sky-100">
      
      {/* Top Banner Notice with Role Switcher Bar */}
      <div className="bg-sky-50/90 px-4 py-2 text-xs border-b border-sky-200/60 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center space-x-2 text-sky-950">
          <span className="inline-block w-2 h-2 rounded-full bg-[#cf7166]"></span>
          <span>
            <strong className="text-sky-950">Ocean City, MD Local Office:</strong> 128th St & Coastal Hwy • Dispatch: <span className="font-semibold text-[#b8594e]">(410) 289-PROS</span>
          </span>
        </div>

        {/* User Session Switcher & Google Workspace Connect */}
        <div className="relative flex flex-wrap items-center gap-2.5">
          {needsAuth ? (
            <GoogleSignInButton onClick={signIn} loading={isLoggingIn} compact />
          ) : (
            <button
              onClick={() => setActiveTab('workspace')}
              className="flex items-center space-x-1.5 bg-white hover:bg-sky-50 px-2.5 py-1 rounded-full border border-emerald-300 text-[11px] font-bold text-emerald-800 cursor-pointer transition"
              title="Open Google Workspace Hub"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              <span className="hidden md:inline">Google:</span>
              <span className="max-w-[130px] truncate">{googleUser?.email || 'Connected'}</span>
            </button>
          )}
          <button
            onClick={() => setActiveTab('staff_portal')}
            className={`flex items-center space-x-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold cursor-pointer transition ${
              activeTab === 'staff_portal'
                ? 'bg-sky-700 text-white border-sky-700'
                : 'bg-white hover:bg-sky-50 border-sky-200 text-sky-900'
            }`}
            title="Cleaner & Maintenance Technician Login Portal"
          >
            <Wrench className="w-3 h-3" />
            <span>
              {opsAccount && opsAccount.role !== 'admin'
                ? `Staff: ${opsAccount.name.split(' ')[0]}`
                : 'Staff Login'}
            </span>
          </button>
          <span className="text-[11px] text-sky-800/80 font-medium hidden sm:inline">Active Role:</span>
          <div className="relative">
            <button
              onClick={() => setUserDropdownOpen(!userDropdownOpen)}
              className="flex items-center space-x-2 bg-white hover:bg-sky-50 px-3 py-1.5 rounded-full border border-sky-200 text-xs text-sky-950 shadow-xs transition cursor-pointer"
            >
              <img
                src={currentUser.avatar}
                alt={currentUser.name}
                className="w-5 h-5 rounded-full object-cover ring-1 ring-sky-300"
              />
              <span className="font-bold">{currentUser.name}</span>
              <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full ${
                currentUser.role === 'admin'
                  ? 'bg-[#fbf1ef] text-[#b8594e] border border-[#f2d1cb]'
                  : currentUser.role === 'owner'
                  ? 'bg-sky-100 text-sky-800 border border-sky-200'
                  : 'bg-amber-100 text-amber-800 border border-amber-200'
              }`}>
                {currentUser.role}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-sky-600" />
            </button>

            {/* Dropdown Menu */}
            {userDropdownOpen && (
              <div className="absolute right-0 top-full mt-1.5 w-64 bg-white rounded-2xl shadow-xl border border-sky-200 p-2 z-50 animate-fadeIn">
                <span className="text-[10px] font-bold uppercase tracking-wider text-sky-700 px-2 py-1 block">
                  Switch Active Role & Account
                </span>
                <div className="space-y-1">
                  {allUsers.map((u) => (
                    <button
                      key={u.id}
                      onClick={() => {
                        onSwitchUser(u);
                        setUserDropdownOpen(false);
                        if (u.role === 'owner') setActiveTab('owner_dashboard');
                        else if (u.role === 'admin') setActiveTab('admin_panel');
                        else setActiveTab('booking');
                      }}
                      className={`w-full text-left p-2 rounded-xl transition flex items-center justify-between text-xs cursor-pointer ${
                        currentUser.id === u.id ? 'bg-sky-100 text-sky-950 font-semibold border border-sky-200' : 'hover:bg-sky-50 text-slate-700'
                      }`}
                    >
                      <div className="flex items-center space-x-2">
                        <img src={u.avatar} alt={u.name} className="w-6 h-6 rounded-full object-cover" />
                        <div>
                          <span className="font-bold block leading-tight">{u.name}</span>
                          <span className="text-[10px] text-sky-700 capitalize">{u.role}</span>
                        </div>
                      </div>
                      {currentUser.id === u.id && (
                        <span className="w-2 h-2 rounded-full bg-[#cf7166]"></span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Navbar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          
          {/* Logo */}
          <div 
            onClick={() => setActiveTab(currentUser.role === 'owner' ? 'owner_dashboard' : currentUser.role === 'admin' ? 'admin_panel' : 'booking')}
            className="flex items-center space-x-3 cursor-pointer group"
          >
            <div className="w-11 h-11 rounded-2xl bg-sky-700 flex items-center justify-center text-white font-black shadow-md shadow-sky-900/10 group-hover:scale-105 transition-transform">
              <Waves className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="flex items-center space-x-1.5">
                <span className="text-xl sm:text-2xl font-black tracking-tight text-sky-950 font-['Outfit']">
                  OC RENTAL <span className="text-[#cf7166]">PRO</span>
                </span>
                <span className="bg-sky-50 text-sky-800 text-[10px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider border border-sky-200">
                  MD
                </span>
              </div>
              <p className="text-[11px] text-sky-800/80 font-medium tracking-wide">
                Ocean City Short-Term Property Management & Direct Bookings
              </p>
            </div>
          </div>

          {/* Desktop Nav Items */}
          <nav className="hidden xl:flex items-center space-x-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleTabClick(item.id)}
                  className={`relative px-3.5 py-2 rounded-xl text-sm font-semibold transition-all duration-150 flex items-center space-x-2 cursor-pointer ${
                    isActive 
                      ? 'bg-sky-100 text-sky-950 border border-sky-200/80 shadow-xs'
                      : 'text-sky-900/75 hover:text-sky-950 hover:bg-sky-50'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-sky-700' : 'text-sky-600'}`} />
                  <span>{item.label}</span>
                  {item.badge && (
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      isActive ? 'bg-[#cf7166] text-white' : 'bg-[#fbf1ef] text-[#b8594e] border border-[#f2d1cb]'
                    }`}>
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Header Action Buttons */}
          <div className="hidden sm:flex items-center space-x-3">
            {currentUser.role === 'guest' && (
              <button
                onClick={onOpenGuestPortal}
                className="px-3.5 py-2 text-xs font-semibold rounded-xl text-sky-900 hover:text-sky-950 bg-sky-50 hover:bg-sky-100 border border-sky-200 transition flex items-center space-x-1.5 cursor-pointer shadow-xs"
              >
                <ShieldCheck className="w-4 h-4 text-sky-600" />
                <span>My Booking</span>
              </button>
            )}

            <button
              onClick={onOpenAppraisal}
              className="px-4 py-2 text-xs font-bold rounded-xl bg-[#cf7166] hover:bg-[#bd6257] text-white shadow-sm transition transform hover:-translate-y-0.5 flex items-center space-x-1.5 cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>List Your Property</span>
            </button>
          </div>

          {/* Mobile menu trigger */}
          <div className="flex xl:hidden items-center space-x-2">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-xl bg-sky-50 text-sky-900 hover:bg-sky-100 border border-sky-200 focus:outline-none"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="xl:hidden bg-white border-b border-sky-100 px-4 pt-2 pb-6 space-y-2 shadow-lg">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleTabClick(item.id)}
                className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-base font-semibold ${
                  isActive
                    ? 'bg-sky-100 text-sky-950 border border-sky-200'
                    : 'text-sky-900 hover:bg-sky-50'
                }`}
              >
                <div className="flex items-center space-x-3">
                  <Icon className="w-5 h-5 text-sky-700" />
                  <span>{item.label}</span>
                </div>
                {item.badge && (
                  <span className="text-xs bg-[#cf7166] text-white px-2 py-0.5 rounded-full font-bold">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}

          <div className="pt-4 border-t border-sky-100 grid grid-cols-2 gap-2">
            <button
              onClick={() => {
                onOpenGuestPortal();
                setMobileMenuOpen(false);
              }}
              className="py-2.5 px-3 rounded-xl bg-sky-50 text-sky-900 text-sm font-semibold border border-sky-200 flex items-center justify-center space-x-2"
            >
              <ShieldCheck className="w-4 h-4 text-sky-600" />
              <span>My Booking</span>
            </button>
            <button
              onClick={() => {
                onOpenAppraisal();
                setMobileMenuOpen(false);
              }}
              className="py-2.5 px-3 rounded-xl bg-[#cf7166] hover:bg-[#bd6257] text-white text-sm font-bold flex items-center justify-center space-x-1 shadow-sm"
            >
              <PlusCircle className="w-4 h-4" />
              <span>List Property</span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
