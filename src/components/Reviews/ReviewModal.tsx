import React, { useState } from 'react';
import { 
  X, 
  Star, 
  Sparkles, 
  ShieldCheck, 
  Send, 
  CheckCircle2, 
  AlertCircle 
} from 'lucide-react';
import { Property, ReviewItem, UserProfile } from '../../types';

interface ReviewModalProps {
  property: Property;
  currentUser: UserProfile;
  onClose: () => void;
  onSubmitReview: (review: ReviewItem) => void;
}

export const ReviewModal: React.FC<ReviewModalProps> = ({
  property,
  currentUser,
  onClose,
  onSubmitReview
}) => {
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [cleanliness, setCleanliness] = useState(5);
  const [location, setLocation] = useState(5);
  const [accuracy, setAccuracy] = useState(5);
  const [value, setValue] = useState(5);

  const [guestName, setGuestName] = useState(currentUser.name || 'Alex Morgan');
  const [guestOrigin, setGuestOrigin] = useState('Baltimore, MD');
  const [comment, setComment] = useState('');
  const [isSubmitted, setIsSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) {
      alert('Please provide a written review of your stay.');
      return;
    }

    const newReview: ReviewItem = {
      id: `rev-${Date.now()}`,
      propertyId: property.id,
      propertyTitle: property.title,
      guestName,
      guestEmail: currentUser.email,
      guestOrigin,
      rating,
      categoryRatings: {
        cleanliness,
        location,
        accuracy,
        value
      },
      date: new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
      comment,
      verified: true,
      moderationStatus: 'pending' // Enters admin moderation queue!
    };

    onSubmitReview(newReview);
    setIsSubmitted(true);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 animate-fadeIn">
      <div className="relative bg-white rounded-3xl max-w-xl w-full shadow-2xl border border-slate-200 overflow-hidden">
        
        {/* Header */}
        <div className="bg-slate-900 px-6 py-5 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-teal-500/20 border border-teal-500/30 flex items-center justify-center text-teal-400">
              <Star className="w-4 h-4 fill-teal-400" />
            </div>
            <div>
              <h3 className="font-bold text-base font-['Outfit']">Review Your Ocean City Stay</h3>
              <p className="text-xs text-slate-400 truncate max-w-[280px]">
                {property.title}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!isSubmitted ? (
          <form onSubmit={handleSubmit} className="p-6 space-y-5 text-xs">
            {/* Overall Star Rating */}
            <div className="text-center pb-4 border-b border-slate-100">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-2">
                Overall Experience Rating
              </span>
              <div className="flex items-center justify-center space-x-2">
                {[1, 2, 3, 4, 5].map((star) => {
                  const currentDisplay = hoverRating !== null ? hoverRating : rating;
                  const isFilled = star <= currentDisplay;
                  return (
                    <button
                      key={star}
                      type="button"
                      onMouseEnter={() => setHoverRating(star)}
                      onMouseLeave={() => setHoverRating(null)}
                      onClick={() => setRating(star)}
                      className="p-1 transition-transform hover:scale-110 cursor-pointer"
                    >
                      <Star
                        className={`w-8 h-8 ${
                          isFilled
                            ? 'text-amber-400 fill-amber-400 drop-shadow'
                            : 'text-slate-300'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
              <span className="text-xs font-bold text-slate-800 mt-1 block">
                {rating === 5 ? 'Exceptional 5-Star Stay!' : rating === 4 ? 'Very Good Stay' : `${rating} Stars`}
              </span>
            </div>

            {/* Category Sub-ratings */}
            <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-2xl border border-slate-100">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Cleanliness: {cleanliness}★</label>
                <input
                  type="range"
                  min="1"
                  max="5"
                  value={cleanliness}
                  onChange={(e) => setCleanliness(Number(e.target.value))}
                  className="w-full accent-teal-600 cursor-pointer"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Location: {location}★</label>
                <input
                  type="range"
                  min="1"
                  max="5"
                  value={location}
                  onChange={(e) => setLocation(Number(e.target.value))}
                  className="w-full accent-teal-600 cursor-pointer"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Accuracy: {accuracy}★</label>
                <input
                  type="range"
                  min="1"
                  max="5"
                  value={accuracy}
                  onChange={(e) => setAccuracy(Number(e.target.value))}
                  className="w-full accent-teal-600 cursor-pointer"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Value: {value}★</label>
                <input
                  type="range"
                  min="1"
                  max="5"
                  value={value}
                  onChange={(e) => setValue(Number(e.target.value))}
                  className="w-full accent-teal-600 cursor-pointer"
                />
              </div>
            </div>

            {/* Guest Info */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Your Name</label>
                <input
                  type="text"
                  required
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500 font-medium"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Hometown / Origin</label>
                <input
                  type="text"
                  required
                  value={guestOrigin}
                  onChange={(e) => setGuestOrigin(e.target.value)}
                  placeholder="e.g. Philadelphia, PA"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500 font-medium"
                />
              </div>
            </div>

            {/* Written Review */}
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                Your Written Review & Advice for Future Guests
              </label>
              <textarea
                required
                rows={4}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share details about the sunrise views, keyless lock convenience, beach proximity, nearby crab shacks, or unit cleanliness..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500 leading-relaxed"
              />
            </div>

            {/* Moderation policy notice */}
            <div className="p-3 bg-sky-50 rounded-xl border border-sky-100 flex items-start space-x-2 text-sky-900">
              <ShieldCheck className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
              <p className="text-[11px] leading-relaxed">
                <strong>Community Review Standards:</strong> To preserve integrity for local hosts and guests, all reviews are submitted to our Admin Moderation queue to screen for profanity or spam before going live.
              </p>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              className="w-full py-3.5 bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold rounded-xl shadow-md transition flex items-center justify-center space-x-2 text-xs cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>Submit Review for Moderation</span>
            </button>
          </form>
        ) : (
          <div className="p-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 font-['Outfit']">
              Review Submitted for Moderation!
            </h3>
            <p className="text-xs text-slate-600 max-w-sm mx-auto">
              Thank you, {guestName}! Your {rating}-star review for <strong>{property.title}</strong> has been forwarded to the OC Rental Pro admin queue. Once verified against community guidelines, it will appear publicly on the property page.
            </p>
            <button
              onClick={onClose}
              className="px-6 py-2.5 bg-slate-900 hover:bg-teal-600 text-white font-bold text-xs rounded-xl transition cursor-pointer"
            >
              Back to Property
            </button>
          </div>
        )}

      </div>
    </div>
  );
};
