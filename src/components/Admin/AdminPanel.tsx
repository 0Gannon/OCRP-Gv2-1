import React, { useState } from 'react';
import { 
  ShieldCheck, 
  Users, 
  Building2, 
  Settings, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle, 
  Star, 
  Eye, 
  Plus, 
  Edit3, 
  Trash2, 
  Check, 
  Sliders, 
  Sparkles, 
  Link, 
  Layers, 
  Save, 
  Compass,
  UserPlus,
  Search,
  Mail,
  Phone,
  UserCheck,
  X,
  Filter
} from 'lucide-react';
import { 
  UserProfile, 
  Property, 
  ReviewItem, 
  UserRole, 
  ReviewModerationStatus,
  VirtualTourData 
} from '../../types';

interface AdminPanelProps {
  users: UserProfile[];
  properties: Property[];
  reviews: ReviewItem[];
  currentUser: UserProfile;
  onUpdateUsers: (users: UserProfile[]) => void;
  onUpdateProperties: (properties: Property[]) => void;
  onUpdateReviews: (reviews: ReviewItem[]) => void;
  onOpenVirtualTour: (property: Property) => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  users,
  properties,
  reviews,
  currentUser,
  onUpdateUsers,
  onUpdateProperties,
  onUpdateReviews,
  onOpenVirtualTour
}) => {
  const [activeTab, setActiveTab] = useState<'reviews' | 'users' | 'properties' | 'settings'>('reviews');
  const [reviewFilter, setReviewFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending');

  // Virtual Tour editor state
  const [editingTourPropertyId, setEditingTourPropertyId] = useState<string | null>(null);
  const [tourEmbedUrl, setTourEmbedUrl] = useState('');
  const [tourTitle, setTourTitle] = useState('');

  // System settings state
  const [mgmtFee, setMgmtFee] = useState(15);
  const [worcesterTax, setWorcesterTax] = useState(5.0);
  const [mdSalesTax, setMdSalesTax] = useState(6.0);
  const [quietHoursStart, setQuietHoursStart] = useState('22:00');
  const [quietHoursEnd, setQuietHoursEnd] = useState('08:00');
  const [noiseThreshold, setNoiseThreshold] = useState(75);
  const [settingsSaved, setSettingsSaved] = useState(false);

  // Manual User Management state
  const [isAddUserModalOpen, setIsAddUserModalOpen] = useState(false);
  const [userSearchTerm, setUserSearchTerm] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | 'guest' | 'owner' | 'admin'>('all');
  const [userActionSuccess, setUserActionSuccess] = useState<string | null>(null);

  // New User Form State
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPhone, setNewUserPhone] = useState('');
  const [newUserRole, setNewUserRole] = useState<UserRole>('owner');
  const [newUserAvatar, setNewUserAvatar] = useState('https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80');
  const [customAvatarUrl, setCustomAvatarUrl] = useState('');
  const [newUserAssignedPropertyIds, setNewUserAssignedPropertyIds] = useState<string[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  const PRESET_AVATARS = [
    { id: 'av-1', label: 'Capt. Dan', url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80' },
    { id: 'av-2', label: 'Sarah J.', url: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=200&q=80' },
    { id: 'av-3', label: 'Alex M.', url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80' },
    { id: 'av-4', label: 'Marcus T.', url: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80' },
    { id: 'av-5', label: 'Elena V.', url: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=200&q=80' },
    { id: 'av-6', label: 'David M.', url: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=200&q=80' }
  ];

  const handleOpenAddUserModal = (defaultRole: UserRole = 'owner') => {
    setNewUserName('');
    setNewUserEmail('');
    setNewUserPhone('');
    setNewUserRole(defaultRole);
    setNewUserAvatar(PRESET_AVATARS[0].url);
    setCustomAvatarUrl('');
    setNewUserAssignedPropertyIds([]);
    setFormError(null);
    setIsAddUserModalOpen(true);
  };

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedName = newUserName.trim();
    const trimmedEmail = newUserEmail.trim().toLowerCase();

    if (!trimmedName) {
      setFormError('Please enter the user full name.');
      return;
    }

    if (!trimmedEmail || !trimmedEmail.includes('@') || !trimmedEmail.includes('.')) {
      setFormError('Please enter a valid email address.');
      return;
    }

    // Check email uniqueness
    const exists = users.some(u => u.email.toLowerCase() === trimmedEmail);
    if (exists) {
      setFormError(`A user with email "${trimmedEmail}" already exists.`);
      return;
    }

    const finalAvatar = customAvatarUrl.trim() || newUserAvatar || PRESET_AVATARS[0].url;
    const newUserId = `user-${newUserRole}-${Date.now().toString().slice(-6)}`;

    const newProfile: UserProfile = {
      id: newUserId,
      name: trimmedName,
      email: trimmedEmail,
      role: newUserRole,
      avatar: finalAvatar,
      phone: newUserPhone.trim() || '(410) 555-0199',
      assignedPropertyIds: newUserRole === 'owner' ? newUserAssignedPropertyIds : undefined,
      createdAt: new Date().toISOString().split('T')[0]
    };

    // If owner and assigned properties, update properties ownerId
    if (newUserRole === 'owner' && newUserAssignedPropertyIds.length > 0) {
      onUpdateProperties(
        properties.map(p => 
          newUserAssignedPropertyIds.includes(p.id) ? { ...p, ownerId: newUserId } : p
        )
      );
    }

    onUpdateUsers([newProfile, ...users]);
    setIsAddUserModalOpen(false);
    setUserActionSuccess(`Successfully created user "${newProfile.name}" with role "${newProfile.role}"!`);
    setTimeout(() => setUserActionSuccess(null), 4000);
  };

  const handleDeleteUser = (userId: string, userName: string) => {
    if (userId === currentUser.id) {
      alert('You cannot delete your own active administrator account.');
      return;
    }
    if (window.confirm(`Are you sure you want to remove user "${userName}"? This will revoke their platform access.`)) {
      onUpdateUsers(users.filter(u => u.id !== userId));
      setUserActionSuccess(`User "${userName}" has been removed.`);
      setTimeout(() => setUserActionSuccess(null), 3000);
    }
  };

  const toggleAssignedProperty = (propId: string) => {
    if (newUserAssignedPropertyIds.includes(propId)) {
      setNewUserAssignedPropertyIds(newUserAssignedPropertyIds.filter(id => id !== propId));
    } else {
      setNewUserAssignedPropertyIds([...newUserAssignedPropertyIds, propId]);
    }
  };

  // Review moderation actions
  const handleApproveReview = (reviewId: string) => {
    onUpdateReviews(
      reviews.map(r => r.id === reviewId ? {
        ...r,
        moderationStatus: 'approved',
        moderatedAt: new Date().toISOString().split('T')[0],
        moderatedBy: `${currentUser.name} (Admin)`
      } : r)
    );
  };

  const handleRejectReview = (reviewId: string) => {
    const reason = prompt('Enter rejection reason based on community guidelines:', 'Violates community guidelines (spam / off-topic)');
    if (!reason) return;

    onUpdateReviews(
      reviews.map(r => r.id === reviewId ? {
        ...r,
        moderationStatus: 'rejected',
        moderatedAt: new Date().toISOString().split('T')[0],
        moderatedBy: `${currentUser.name} (Admin)`,
        rejectionReason: reason
      } : r)
    );
  };

  // User role toggle
  const handleRoleChange = (userId: string, newRole: UserRole) => {
    onUpdateUsers(
      users.map(u => u.id === userId ? { ...u, role: newRole } : u)
    );
  };

  // Property active toggle
  const handleTogglePropertyActive = (propId: string) => {
    onUpdateProperties(
      properties.map(p => p.id === propId ? { ...p, isActive: !p.isActive } : p)
    );
  };

  // Save virtual tour embed
  const handleSaveVirtualTour = (propId: string) => {
    onUpdateProperties(
      properties.map(p => {
        if (p.id === propId) {
          const updatedTour: VirtualTourData = {
            type: tourEmbedUrl ? 'matterport' : 'interactive_360',
            embedUrl: tourEmbedUrl || undefined,
            title: tourTitle || `${p.title} 3D Tour`,
            rooms: p.virtualTour?.rooms || [
              {
                id: 'room-1',
                name: 'Main Living & Balcony View',
                description: 'Oceanfront views and coastal furnishings',
                panoramaUrl: p.featuredImage
              }
            ]
          };
          return { ...p, virtualTour: updatedTour };
        }
        return p;
      })
    );
    setEditingTourPropertyId(null);
    setTourEmbedUrl('');
    setTourTitle('');
    alert('3D Virtual Tour configured successfully for listing!');
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsSaved(true);
    setTimeout(() => setSettingsSaved(false), 3000);
  };

  const filteredReviews = reviews.filter(r => {
    if (reviewFilter === 'all') return true;
    return r.moderationStatus === reviewFilter;
  });

  const pendingCount = reviews.filter(r => r.moderationStatus === 'pending').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fadeIn">
      
      {/* Admin Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center space-x-2">
            <span className="text-xs font-bold uppercase tracking-wider text-rose-700 bg-rose-50 px-2.5 py-0.5 rounded-full border border-rose-200">
              Administrator Command
            </span>
            <span className="text-xs text-slate-400">• Full System Governance</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 font-['Outfit'] mt-1">
            OC Rental Pro Administration Panel
          </h1>
          <p className="text-slate-500 text-xs sm:text-sm">
            Review moderation queue, user role control, property 3D tour management, and Ocean City compliance settings.
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="flex bg-slate-100 p-1 rounded-2xl text-xs font-bold">
          <button
            onClick={() => setActiveTab('reviews')}
            className={`px-3.5 py-2 rounded-xl transition cursor-pointer flex items-center space-x-1.5 ${
              activeTab === 'reviews' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 text-teal-600" />
            <span>Review Moderation</span>
            {pendingCount > 0 && (
              <span className="w-4 h-4 rounded-full bg-[#cf7166] text-white text-[10px] flex items-center justify-center">
                {pendingCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('users')}
            className={`px-3.5 py-2 rounded-xl transition cursor-pointer flex items-center space-x-1.5 ${
              activeTab === 'users' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users className="w-3.5 h-3.5 text-teal-600" />
            <span>User Management</span>
          </button>

          <button
            onClick={() => setActiveTab('properties')}
            className={`px-3.5 py-2 rounded-xl transition cursor-pointer flex items-center space-x-1.5 ${
              activeTab === 'properties' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Building2 className="w-3.5 h-3.5 text-teal-600" />
            <span>Listings & 3D Tours</span>
          </button>

          <button
            onClick={() => setActiveTab('settings')}
            className={`px-3.5 py-2 rounded-xl transition cursor-pointer flex items-center space-x-1.5 ${
              activeTab === 'settings' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Settings className="w-3.5 h-3.5 text-teal-600" />
            <span>System Settings</span>
          </button>
        </div>
      </div>

      {/* TAB 1: REVIEW MODERATION QUEUE */}
      {activeTab === 'reviews' && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 gap-3">
              <div>
                <h3 className="font-bold text-base text-slate-900 font-['Outfit']">
                  Guest Reviews Moderation Queue
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Screen and approve guest reviews against Ocean City community standards before public listing.
                </p>
              </div>

              {/* Status Filter */}
              <div className="flex gap-1.5 text-xs">
                {(['pending', 'approved', 'rejected', 'all'] as const).map((status) => (
                  <button
                    key={status}
                    onClick={() => setReviewFilter(status)}
                    className={`px-3 py-1.5 rounded-xl font-bold capitalize transition cursor-pointer ${
                      reviewFilter === status
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {status} {status === 'pending' && pendingCount > 0 ? `(${pendingCount})` : ''}
                  </button>
                ))}
              </div>
            </div>

            {/* Reviews List */}
            <div className="mt-4 space-y-4">
              {filteredReviews.length > 0 ? (
                filteredReviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="p-5 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center space-x-2">
                          <span className="font-bold text-sm text-slate-900">{rev.guestName}</span>
                          <span className="text-xs text-slate-400">• {rev.guestOrigin}</span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            rev.moderationStatus === 'approved'
                              ? 'bg-emerald-100 text-emerald-800'
                              : rev.moderationStatus === 'pending'
                              ? 'bg-amber-100 text-amber-800 animate-pulse'
                              : 'bg-rose-100 text-rose-800'
                          }`}>
                            {rev.moderationStatus}
                          </span>
                        </div>
                        <p className="text-xs text-teal-700 font-medium mt-0.5">
                          Target Property: {rev.propertyTitle}
                        </p>
                      </div>

                      <div className="flex items-center space-x-1 text-amber-500">
                        {Array.from({ length: rev.rating }, (_, i) => (
                          <Star key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        ))}
                      </div>
                    </div>

                    <p className="text-xs text-slate-700 italic bg-white p-3 rounded-xl border border-slate-200">
                      "{rev.comment}"
                    </p>

                    {rev.rejectionReason && (
                      <p className="text-xs text-[#b8594e] font-semibold">
                        Rejection reason: {rev.rejectionReason}
                      </p>
                    )}

                    {/* Moderation Action Buttons */}
                    <div className="flex items-center justify-between pt-2 border-t border-slate-200/80">
                      <div className="text-[11px] text-slate-400">
                        Category Ratings: Cleanliness {rev.categoryRatings.cleanliness}★ • Location {rev.categoryRatings.location}★ • Accuracy {rev.categoryRatings.accuracy}★
                      </div>

                      <div className="flex items-center space-x-2">
                        {rev.moderationStatus !== 'approved' && (
                          <button
                            onClick={() => handleApproveReview(rev.id)}
                            className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl transition flex items-center space-x-1 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Approve Review</span>
                          </button>
                        )}

                        {rev.moderationStatus !== 'rejected' && (
                          <button
                            onClick={() => handleRejectReview(rev.id)}
                            className="px-3.5 py-1.5 bg-[#cf7166] hover:bg-[#bd6257] text-white font-bold text-xs rounded-xl transition flex items-center space-x-1 cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-8 text-center text-slate-400 text-xs">
                  No reviews matching status "{reviewFilter}".
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: USER MANAGEMENT */}
      {activeTab === 'users' && (
        <div className="space-y-6">
          {/* Success Banner */}
          {userActionSuccess && (
            <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-2xl flex items-center space-x-3 text-xs text-emerald-900 font-bold animate-fadeIn">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>{userActionSuccess}</span>
            </div>
          )}

          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200 space-y-5">
            {/* Header with Title and Add User Button */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 gap-3">
              <div>
                <div className="flex items-center space-x-2">
                  <h3 className="font-bold text-base text-slate-900 font-['Outfit']">
                    System User Accounts & Role Permissions
                  </h3>
                  <span className="text-xs font-bold text-slate-500 bg-slate-100 px-2.5 py-0.5 rounded-full">
                    {users.length} Total Users
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Manage platform access for Ocean City guests, local property owners, and administrators.
                </p>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  onClick={() => handleOpenAddUserModal('owner')}
                  className="px-4 py-2.5 bg-sky-700 hover:bg-sky-800 text-white font-bold text-xs rounded-xl shadow-sm transition flex items-center space-x-1.5 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4 text-white" />
                  <span>Add New User</span>
                </button>
              </div>
            </div>

            {/* Search and Role Filter Bar */}
            <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 pt-1">
              {/* Search Bar */}
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search by name, email, phone, or ID..."
                  value={userSearchTerm}
                  onChange={(e) => setUserSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500 font-medium"
                />
                {userSearchTerm && (
                  <button
                    onClick={() => setUserSearchTerm('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Role Filter Tabs */}
              <div className="flex bg-slate-100 p-1 rounded-xl text-xs font-semibold overflow-x-auto">
                <button
                  onClick={() => setUserRoleFilter('all')}
                  className={`px-3 py-1.5 rounded-lg transition cursor-pointer shrink-0 ${
                    userRoleFilter === 'all' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  All ({users.length})
                </button>
                <button
                  onClick={() => setUserRoleFilter('guest')}
                  className={`px-3 py-1.5 rounded-lg transition cursor-pointer shrink-0 ${
                    userRoleFilter === 'guest' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Guests ({users.filter(u => u.role === 'guest').length})
                </button>
                <button
                  onClick={() => setUserRoleFilter('owner')}
                  className={`px-3 py-1.5 rounded-lg transition cursor-pointer shrink-0 ${
                    userRoleFilter === 'owner' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Property Owners ({users.filter(u => u.role === 'owner').length})
                </button>
                <button
                  onClick={() => setUserRoleFilter('admin')}
                  className={`px-3 py-1.5 rounded-lg transition cursor-pointer shrink-0 ${
                    userRoleFilter === 'admin' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Admins ({users.filter(u => u.role === 'admin').length})
                </button>
              </div>
            </div>

            {/* Users Table */}
            <div className="overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 uppercase font-bold text-[10px] border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">User Profile</th>
                    <th className="px-4 py-3">Contact</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Assigned Ocean City Listings</th>
                    <th className="px-4 py-3">Joined</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users
                    .filter(u => {
                      const matchesRole = userRoleFilter === 'all' || u.role === userRoleFilter;
                      const q = userSearchTerm.toLowerCase().trim();
                      const matchesSearch = !q || 
                        u.name.toLowerCase().includes(q) || 
                        u.email.toLowerCase().includes(q) || 
                        (u.phone && u.phone.toLowerCase().includes(q)) ||
                        u.id.toLowerCase().includes(q);
                      return matchesRole && matchesSearch;
                    })
                    .map((u) => {
                      const userAssignedProps = properties.filter(
                        p => u.assignedPropertyIds?.includes(p.id) || p.ownerId === u.id
                      );

                      return (
                        <tr key={u.id} className="hover:bg-slate-50/80 transition">
                          <td className="px-4 py-3.5">
                            <div className="flex items-center space-x-3">
                              <img src={u.avatar} alt={u.name} className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0" />
                              <div>
                                <div className="flex items-center space-x-1.5">
                                  <span className="font-bold text-slate-900 block">{u.name}</span>
                                  {u.id === currentUser.id && (
                                    <span className="text-[9px] bg-teal-100 text-teal-800 font-bold px-1.5 py-0.2 rounded">
                                      You
                                    </span>
                                  )}
                                </div>
                                <span className="text-[10px] text-slate-400 font-mono">{u.id}</span>
                              </div>
                            </div>
                          </td>

                          <td className="px-4 py-3.5 text-slate-600">
                            <div className="space-y-0.5">
                              <span className="flex items-center space-x-1 text-slate-800 font-medium">
                                <Mail className="w-3 h-3 text-slate-400" />
                                <span>{u.email}</span>
                              </span>
                              <span className="flex items-center space-x-1 text-[11px] text-slate-500">
                                <Phone className="w-3 h-3 text-slate-400" />
                                <span>{u.phone || 'No phone'}</span>
                              </span>
                            </div>
                          </td>

                          <td className="px-4 py-3.5">
                            <div className="flex flex-col space-y-1">
                              <span className={`inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider w-fit ${
                                u.role === 'admin'
                                  ? 'bg-rose-100 text-rose-800 border border-rose-200'
                                  : u.role === 'owner'
                                  ? 'bg-teal-100 text-teal-800 border border-teal-200'
                                  : 'bg-sky-100 text-sky-800 border border-sky-200'
                              }`}>
                                <span>{u.role}</span>
                              </span>
                              <select
                                value={u.role}
                                onChange={(e) => handleRoleChange(u.id, e.target.value as UserRole)}
                                className="bg-slate-50 text-slate-700 font-medium text-[11px] px-2 py-0.5 rounded border border-slate-200 focus:outline-none cursor-pointer w-fit"
                              >
                                <option value="guest">Switch to Guest</option>
                                <option value="owner">Switch to Owner</option>
                                <option value="admin">Switch to Admin</option>
                              </select>
                            </div>
                          </td>

                          <td className="px-4 py-3.5 text-slate-700">
                            {u.role === 'owner' ? (
                              userAssignedProps.length > 0 ? (
                                <div className="space-y-1">
                                  {userAssignedProps.map(p => (
                                    <div key={p.id} className="flex items-center space-x-1.5 text-[11px] text-teal-800 font-medium bg-teal-50 px-2 py-0.5 rounded-md border border-teal-100 w-fit">
                                      <Building2 className="w-3 h-3 text-teal-600 shrink-0" />
                                      <span className="truncate max-w-[200px]">{p.title}</span>
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <span className="text-[11px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                                  No listings assigned
                                </span>
                              )
                            ) : u.role === 'admin' ? (
                              <span className="text-[11px] text-slate-500 font-medium bg-slate-100 px-2 py-0.5 rounded">
                                Full Portfolio Access ({properties.length} Units)
                              </span>
                            ) : (
                              <span className="text-[11px] text-slate-400">
                                Guest / Vacationer Booking Access
                              </span>
                            )}
                          </td>

                          <td className="px-4 py-3.5 text-slate-400 font-mono text-[11px]">
                            {u.createdAt}
                          </td>

                          <td className="px-4 py-3.5 text-right">
                            {u.id !== currentUser.id ? (
                              <button
                                onClick={() => handleDeleteUser(u.id, u.name)}
                                className="p-1.5 text-slate-400 hover:text-[#b8594e] hover:bg-[#fbf1ef] rounded-lg transition cursor-pointer"
                                title={`Delete user ${u.name}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            ) : (
                              <span className="text-[10px] text-slate-400 italic">Active Self</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Add User Modal */}
          {isAddUserModalOpen && (
            <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-fadeIn">
              <div className="relative bg-white rounded-3xl max-w-xl w-full shadow-2xl border border-slate-200 overflow-hidden">
                
                {/* Modal Header */}
                <div className="bg-slate-900 px-6 py-5 text-white flex items-center justify-between border-b border-slate-800">
                  <div className="flex items-center space-x-2.5">
                    <div className="w-9 h-9 rounded-xl bg-teal-500/20 border border-teal-500/30 flex items-center justify-center text-teal-400">
                      <UserPlus className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-base font-['Outfit']">Add New User Account</h3>
                      <p className="text-xs text-slate-400">
                        Create manual guest, property owner, or administrator account
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() => setIsAddUserModalOpen(false)}
                    className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Form Body */}
                <form onSubmit={handleCreateUser} className="p-6 space-y-4 text-xs">
                  {formError && (
                    <div className="p-3 bg-[#fbf1ef] border border-[#f2d1cb] text-[#8e3c33] rounded-xl text-xs font-semibold flex items-center space-x-2">
                      <AlertTriangle className="w-4 h-4 text-[#b8594e] shrink-0" />
                      <span>{formError}</span>
                    </div>
                  )}

                  {/* Role Selector Cards */}
                  <div>
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-700 block mb-1.5">
                      Select Role & Permissions *
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => setNewUserRole('owner')}
                        className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                          newUserRole === 'owner'
                            ? 'bg-teal-50/80 border-teal-500 text-teal-950 ring-2 ring-teal-500/20 shadow-xs'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <Building2 className={`w-4 h-4 mb-1.5 ${newUserRole === 'owner' ? 'text-teal-600' : 'text-slate-400'}`} />
                        <span className="font-bold block text-xs">Property Owner</span>
                        <span className="text-[10px] text-slate-500 block leading-tight mt-0.5">Host portal & listings</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setNewUserRole('guest')}
                        className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                          newUserRole === 'guest'
                            ? 'bg-sky-50/80 border-sky-500 text-sky-950 ring-2 ring-sky-500/20 shadow-xs'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <Users className={`w-4 h-4 mb-1.5 ${newUserRole === 'guest' ? 'text-sky-600' : 'text-slate-400'}`} />
                        <span className="font-bold block text-xs">Guest</span>
                        <span className="text-[10px] text-slate-500 block leading-tight mt-0.5">Vacationer booking</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setNewUserRole('admin')}
                        className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                          newUserRole === 'admin'
                            ? 'bg-[#fbf1ef] border-[#cf7166] text-[#632018] ring-2 ring-[#cf7166]/20 shadow-xs'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <ShieldCheck className={`w-4 h-4 mb-1.5 ${newUserRole === 'admin' ? 'text-[#b8594e]' : 'text-slate-400'}`} />
                        <span className="font-bold block text-xs">Administrator</span>
                        <span className="text-[10px] text-slate-500 block leading-tight mt-0.5">Full governance</span>
                      </button>
                    </div>
                  </div>

                  {/* Name and Email */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-bold text-slate-700 block mb-1">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Capt. Travis Higgins"
                        value={newUserName}
                        onChange={(e) => setNewUserName(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500 font-medium"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-slate-700 block mb-1">
                        Email Address *
                      </label>
                      <input
                        type="email"
                        required
                        placeholder="e.g. travis@higginsoc.com"
                        value={newUserEmail}
                        onChange={(e) => setNewUserEmail(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500 font-medium"
                      />
                    </div>
                  </div>

                  {/* Phone */}
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">
                      Phone Number (For Stay/Host Dispatch SMS)
                    </label>
                    <input
                      type="tel"
                      placeholder="e.g. (410) 555-0199"
                      value={newUserPhone}
                      onChange={(e) => setNewUserPhone(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500 font-medium"
                    />
                  </div>

                  {/* If Owner: Assign Properties */}
                  {newUserRole === 'owner' && (
                    <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-bold text-slate-800 uppercase tracking-wider block">
                          Assign Managed Properties
                        </label>
                        <span className="text-[10px] text-teal-700 font-semibold">
                          {newUserAssignedPropertyIds.length} Selected
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Select which Ocean City properties this host owns. They will manage bookings, view payouts, and respond to reviews for these units.
                      </p>

                      <div className="space-y-1.5 max-h-36 overflow-y-auto pt-1">
                        {properties.map((prop) => {
                          const isChecked = newUserAssignedPropertyIds.includes(prop.id);
                          return (
                            <label
                              key={prop.id}
                              onClick={() => toggleAssignedProperty(prop.id)}
                              className={`flex items-center justify-between p-2 rounded-xl border cursor-pointer transition text-xs ${
                                isChecked
                                  ? 'bg-teal-50 border-teal-500 text-teal-950 font-bold'
                                  : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                              }`}
                            >
                              <div className="flex items-center space-x-2 truncate">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => {}}
                                  className="rounded text-teal-600 focus:ring-teal-500 cursor-pointer"
                                />
                                <span className="truncate">{prop.title}</span>
                              </div>
                              <span className="text-[10px] text-slate-400 font-normal shrink-0 ml-2">
                                {prop.neighborhood}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Avatar Picker */}
                  <div>
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-700 block mb-1.5">
                      Select Avatar
                    </label>
                    <div className="flex items-center space-x-2.5 overflow-x-auto pb-1">
                      {PRESET_AVATARS.map((av) => (
                        <button
                          key={av.id}
                          type="button"
                          onClick={() => {
                            setNewUserAvatar(av.url);
                            setCustomAvatarUrl('');
                          }}
                          className={`relative rounded-full p-0.5 border-2 transition cursor-pointer shrink-0 ${
                            newUserAvatar === av.url && !customAvatarUrl
                              ? 'border-teal-500 scale-110 shadow-md ring-2 ring-teal-500/30'
                              : 'border-transparent opacity-70 hover:opacity-100'
                          }`}
                        >
                          <img src={av.url} alt={av.label} className="w-10 h-10 rounded-full object-cover" />
                        </button>
                      ))}
                    </div>

                    <div className="mt-2">
                      <input
                        type="url"
                        placeholder="Or enter custom image URL (optional)"
                        value={customAvatarUrl}
                        onChange={(e) => setCustomAvatarUrl(e.target.value)}
                        className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-[11px] text-slate-700 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="pt-3 border-t border-slate-200 flex items-center justify-end space-x-2">
                    <button
                      type="button"
                      onClick={() => setIsAddUserModalOpen(false)}
                      className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 font-bold transition cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2.5 bg-teal-500 hover:bg-teal-400 text-slate-950 font-black rounded-xl shadow-md transition flex items-center space-x-1.5 cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4 text-slate-950" />
                      <span>Create User & Grant Role</span>
                    </button>
                  </div>
                </form>

              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: LISTINGS & 3D TOUR MANAGER */}
      {activeTab === 'properties' && (
        <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200 space-y-6">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 className="font-bold text-base text-slate-900 font-['Outfit']">
                Ocean City Property Listings & 3D Virtual Showcases
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Toggle listings, assign owners, and embed Matterport / Kuula / 360 virtual tours.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {properties.map((prop) => (
              <div
                key={prop.id}
                className="p-4 rounded-2xl border border-slate-200 bg-slate-50 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="flex items-center space-x-3.5">
                  <img
                    src={prop.featuredImage}
                    alt={prop.title}
                    className="w-16 h-14 object-cover rounded-xl shrink-0"
                  />
                  <div>
                    <div className="flex items-center space-x-2">
                      <h4 className="font-bold text-sm text-slate-900">{prop.title}</h4>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        prop.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                      }`}>
                        {prop.isActive ? 'Active Listing' : 'Disabled'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{prop.streetAddress}</p>
                    <div className="flex items-center space-x-3 text-xs text-slate-600 mt-1">
                      <span>${prop.summerPrice}/nt peak</span>
                      <span>•</span>
                      <span className="text-teal-700 font-semibold flex items-center space-x-1">
                        <Compass className="w-3.5 h-3.5" />
                        <span>{prop.virtualTour ? '3D Tour Active' : 'No 3D Tour'}</span>
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center space-x-2 shrink-0">
                  <button
                    onClick={() => onOpenVirtualTour(prop)}
                    className="px-3.5 py-2 bg-slate-900 hover:bg-teal-600 text-white font-bold text-xs rounded-xl transition flex items-center space-x-1 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 text-teal-400" />
                    <span>Preview 3D Tour</span>
                  </button>

                  <button
                    onClick={() => {
                      setEditingTourPropertyId(prop.id);
                      setTourEmbedUrl(prop.virtualTour?.embedUrl || '');
                      setTourTitle(prop.virtualTour?.title || '');
                    }}
                    className="px-3.5 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs rounded-xl transition flex items-center space-x-1 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Configure 3D Showcase</span>
                  </button>

                  <button
                    onClick={() => handleTogglePropertyActive(prop.id)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                      prop.isActive ? 'bg-[#fbf1ef] text-[#b8594e] hover:bg-[#f6dfdc]' : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                    }`}
                  >
                    {prop.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Virtual Tour Embed Config Modal / Drawer */}
          {editingTourPropertyId && (
            <div className="p-6 bg-slate-900 text-white rounded-3xl border border-slate-700 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div className="flex items-center space-x-2">
                  <Compass className="w-5 h-5 text-teal-400" />
                  <h4 className="font-bold text-sm font-['Outfit'] text-white">
                    Embed Virtual Tour / 3D Showcase
                  </h4>
                </div>
                <button
                  onClick={() => setEditingTourPropertyId(null)}
                  className="text-slate-400 hover:text-white text-xs"
                >
                  Cancel
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="text-[11px] font-bold text-teal-400 block mb-1">
                    Virtual Tour Title
                  </label>
                  <input
                    type="text"
                    value={tourTitle}
                    onChange={(e) => setTourTitle(e.target.value)}
                    placeholder="e.g. The Atlantic Pearl 3D Virtual Walkthrough"
                    className="w-full px-3.5 py-2.5 bg-slate-800 rounded-xl border border-slate-700 text-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-teal-400 block mb-1">
                    Matterport / Kuula / 3D Model Embed URL
                  </label>
                  <input
                    type="url"
                    value={tourEmbedUrl}
                    onChange={(e) => setTourEmbedUrl(e.target.value)}
                    placeholder="e.g. https://my.matterport.com/show/?m=SAMPLE or leave blank for interactive 360 panorama"
                    className="w-full px-3.5 py-2.5 bg-slate-800 rounded-xl border border-slate-700 text-white focus:outline-none"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">
                    Compatible with Matterport 3D showcase links, Kuula 360, Google Street View spheres, or direct 3D model links.
                  </p>
                </div>

                <div className="pt-2 flex justify-end space-x-2">
                  <button
                    onClick={() => setEditingTourPropertyId(null)}
                    className="px-4 py-2 rounded-xl text-slate-400 hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => handleSaveVirtualTour(editingTourPropertyId)}
                    className="px-5 py-2 bg-teal-400 hover:bg-teal-300 text-slate-950 font-bold rounded-xl shadow cursor-pointer"
                  >
                    Save & Publish 3D Tour
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: SYSTEM SETTINGS */}
      {activeTab === 'settings' && (
        <form onSubmit={handleSaveSettings} className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-200 space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div>
              <h3 className="font-bold text-base text-slate-900 font-['Outfit']">
                Ocean City System & Compliance Settings
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Configure platform fee schedules, local Worcester County tax rates, and noise sensor thresholds.
              </p>
            </div>
            {settingsSaved && (
              <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-3 py-1 rounded-full animate-fadeIn">
                Settings Saved Successfully!
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
            <div className="space-y-4">
              <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                Commission & Financial Rates
              </h4>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  OC Rental Pro Host Management Fee (%)
                </label>
                <input
                  type="number"
                  value={mgmtFee}
                  onChange={(e) => setMgmtFee(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    Worcester County Room Tax (%)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={worcesterTax}
                    onChange={(e) => setWorcesterTax(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 font-bold"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    Maryland State Sales Tax (%)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={mdSalesTax}
                    onChange={(e) => setMdSalesTax(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 font-bold"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                Town Ordinances & Noise Sensor Thresholds
              </h4>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    Town Quiet Hours Start
                  </label>
                  <input
                    type="time"
                    value={quietHoursStart}
                    onChange={(e) => setQuietHoursStart(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 font-bold"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    Town Quiet Hours End
                  </label>
                  <input
                    type="time"
                    value={quietHoursEnd}
                    onChange={(e) => setQuietHoursEnd(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Decibel Alert Trigger Threshold ({noiseThreshold} dB)
                </label>
                <input
                  type="range"
                  min="60"
                  max="90"
                  value={noiseThreshold}
                  onChange={(e) => setNoiseThreshold(Number(e.target.value))}
                  className="w-full accent-teal-600 cursor-pointer"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  Automated SMS alert dispatched to guest phone if noise exceeds {noiseThreshold}dB during quiet hours.
                </p>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 flex justify-end">
            <button
              type="submit"
              className="px-6 py-3 bg-slate-900 hover:bg-teal-600 text-white font-bold text-xs rounded-xl shadow transition flex items-center space-x-2 cursor-pointer"
            >
              <Save className="w-4 h-4 text-teal-400" />
              <span>Save System Settings</span>
            </button>
          </div>
        </form>
      )}

    </div>
  );
};
