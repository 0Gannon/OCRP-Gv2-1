import React, { useState } from 'react';
import { 
  Star, 
  CheckCircle, 
  MessageSquare, 
  CornerDownRight, 
  Send, 
  Edit3, 
  ShieldCheck, 
  Plus 
} from 'lucide-react';
import { ReviewItem, Property, UserProfile } from '../../types';

interface PropertyReviewsListProps {
  property: Property;
  reviews: ReviewItem[];
  currentUser: UserProfile;
  onOpenReviewModal: () => void;
  onOwnerReply: (reviewId: string, replyText: string) => void;
}

export const PropertyReviewsList: React.FC<PropertyReviewsListProps> = ({
  property,
  reviews,
  currentUser,
  onOpenReviewModal,
  onOwnerReply
}) => {
  // Only display approved reviews on public property page
  const approvedReviews = reviews.filter(
    r => r.propertyId === property.id && r.moderationStatus === 'approved'
  );

  const [activeReplyId, setActiveReplyId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');

  // Check if current user is owner of this property or an admin
  const canRespond = currentUser.role === 'admin' || 
    (currentUser.role === 'owner' && (currentUser.assignedPropertyIds?.includes(property.id) || property.ownerId === currentUser.id));

  const handleSendReply = (reviewId: string) => {
    if (!replyText.trim()) return;
    onOwnerReply(reviewId, replyText.trim());
    setActiveReplyId(null);
    setReplyText('');
  };

  // Compute category averages
  const count = approvedReviews.length || 1;
  const avgClean = (approvedReviews.reduce((sum, r) => sum + r.categoryRatings.cleanliness, 0) / count).toFixed(1);
  const avgLoc = (approvedReviews.reduce((sum, r) => sum + r.categoryRatings.location, 0) / count).toFixed(1);
  const avgAcc = (approvedReviews.reduce((sum, r) => sum + r.categoryRatings.accuracy, 0) / count).toFixed(1);
  const avgVal = (approvedReviews.reduce((sum, r) => sum + r.categoryRatings.value, 0) / count).toFixed(1);

  return (
    <div className="space-y-6 pt-4 border-t border-slate-200">
      {/* Reviews Summary Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center space-x-2">
            <div className="flex items-center space-x-1">
              <Star className="w-5 h-5 fill-amber-400 text-amber-400" />
              <span className="text-xl font-black text-slate-900 font-['Outfit']">
                {property.rating.toFixed(2)}
              </span>
            </div>
            <span className="text-slate-300">•</span>
            <span className="text-sm font-bold text-slate-700">
              {approvedReviews.length} Verified Guest Reviews
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            100% verified Ocean City travelers • Screened via Admin Moderation
          </p>
        </div>

        <button
          onClick={onOpenReviewModal}
          className="px-4 py-2 bg-slate-900 hover:bg-teal-600 text-white font-bold text-xs rounded-xl shadow-sm transition flex items-center space-x-1.5 self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5 text-teal-400" />
          <span>Write a Review</span>
        </button>
      </div>

      {/* Category Breakdown Bars */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-slate-50 rounded-2xl border border-slate-200/80 text-xs">
        <div>
          <div className="flex justify-between font-bold text-slate-700 mb-1">
            <span>Cleanliness</span>
            <span className="text-teal-700">{avgClean}</span>
          </div>
          <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
            <div className="h-full bg-teal-600 rounded-full" style={{ width: `${(Number(avgClean) / 5) * 100}%` }}></div>
          </div>
        </div>

        <div>
          <div className="flex justify-between font-bold text-slate-700 mb-1">
            <span>Location</span>
            <span className="text-teal-700">{avgLoc}</span>
          </div>
          <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
            <div className="h-full bg-teal-600 rounded-full" style={{ width: `${(Number(avgLoc) / 5) * 100}%` }}></div>
          </div>
        </div>

        <div>
          <div className="flex justify-between font-bold text-slate-700 mb-1">
            <span>Accuracy</span>
            <span className="text-teal-700">{avgAcc}</span>
          </div>
          <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
            <div className="h-full bg-teal-600 rounded-full" style={{ width: `${(Number(avgAcc) / 5) * 100}%` }}></div>
          </div>
        </div>

        <div>
          <div className="flex justify-between font-bold text-slate-700 mb-1">
            <span>Value</span>
            <span className="text-teal-700">{avgVal}</span>
          </div>
          <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
            <div className="h-full bg-teal-600 rounded-full" style={{ width: `${(Number(avgVal) / 5) * 100}%` }}></div>
          </div>
        </div>
      </div>

      {/* Reviews List */}
      <div className="space-y-4">
        {approvedReviews.map((rev) => (
          <div
            key={rev.id}
            className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3"
          >
            {/* Top row: Guest info & rating */}
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center space-x-2">
                  <h5 className="font-bold text-sm text-slate-900">{rev.guestName}</h5>
                  {rev.verified && (
                    <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 flex items-center space-x-0.5">
                      <CheckCircle className="w-3 h-3 text-emerald-600" />
                      <span>Verified Stay</span>
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  {rev.guestOrigin} • {rev.date}
                </p>
              </div>

              <div className="flex items-center space-x-1 text-amber-500">
                {Array.from({ length: rev.rating }, (_, i) => (
                  <Star key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                ))}
              </div>
            </div>

            {/* Review comment */}
            <p className="text-xs text-slate-700 leading-relaxed">
              "{rev.comment}"
            </p>

            {/* Owner Response (if exists) */}
            {rev.ownerResponse && (
              <div className="p-3.5 bg-slate-50 rounded-xl border-l-4 border-teal-500 text-xs space-y-1">
                <div className="flex items-center space-x-2 font-bold text-teal-900">
                  <CornerDownRight className="w-3.5 h-3.5 text-teal-600" />
                  <span>Response from {rev.ownerResponse.responderName}</span>
                  <span className="text-slate-400 font-normal text-[11px]">• {rev.ownerResponse.respondedAt}</span>
                </div>
                <p className="text-slate-600 italic pl-5 leading-relaxed">
                  "{rev.ownerResponse.text}"
                </p>
              </div>
            )}

            {/* Owner Reply Button (if current user can respond and no response yet) */}
            {canRespond && !rev.ownerResponse && (
              <div className="pt-2">
                {activeReplyId === rev.id ? (
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                    <label className="text-[11px] font-bold text-slate-700 block">
                      Post Public Host Response:
                    </label>
                    <textarea
                      rows={3}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Thank the guest or address their stay feedback..."
                      className="w-full p-2.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                    <div className="flex justify-end space-x-2">
                      <button
                        onClick={() => {
                          setActiveReplyId(null);
                          setReplyText('');
                        }}
                        className="px-3 py-1.5 rounded-lg text-xs text-slate-600 hover:bg-slate-200"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={() => handleSendReply(rev.id)}
                        className="px-4 py-1.5 bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold rounded-lg text-xs flex items-center space-x-1"
                      >
                        <Send className="w-3 h-3" />
                        <span>Publish Host Response</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    onClick={() => setActiveReplyId(rev.id)}
                    className="text-xs text-teal-700 hover:text-teal-900 font-semibold flex items-center space-x-1 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Reply as Property Owner</span>
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
