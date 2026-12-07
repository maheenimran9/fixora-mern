import React, { useState, useEffect } from 'react';
import { Star, X } from 'lucide-react';
import { bookingService } from '../../services/bookingService';

const RATING_LABELS = {
  1: 'Poor',
  2: 'Fair',
  3: 'Good',
  4: 'Very Good',
  5: 'Excellent'
};

export const ReviewModal = ({ isOpen, booking, onClose, onSubmitted }) => {
  const [rating, setRating] = useState(5);
  const [hovered, setHovered] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setRating(5);
      setHovered(0);
      setComment('');
      setError('');
    }
  }, [isOpen, booking?.id]);

  if (!isOpen || !booking) return null;

  const activeRating = hovered || rating;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await bookingService.createReview(booking.id, {
        rating,
        comment: comment.trim()
      });
      if (onSubmitted) onSubmitted(res);
      onClose();
    } catch (err) {
      setError(err.message || 'Could not submit your review.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="review-modal-title"
        className="bg-white rounded-2xl max-w-md w-full border border-[#e6eae8] shadow-2xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-[#e6eae8] flex items-center justify-between">
          <div>
            <div className="font-mono text-xs font-bold text-[#185c37]">{booking.trackingId}</div>
            <h3 id="review-modal-title" className="text-base font-bold text-slate-900 font-heading">
              Rate Service Experience
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close review modal"
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          <div className="p-3.5 rounded-xl bg-[#f4f6f5] border border-[#e6eae8]">
            <div className="font-bold text-slate-900">{booking.serviceTitle}</div>
            <div className="text-slate-600 mt-0.5">
              Provider: <strong className="text-slate-900">{booking.providerBusinessName || booking.providerName}</strong>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-medium">
              {error}
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="font-semibold text-slate-700">Your Rating</span>
              <span className="font-bold text-[#185c37]">
                {activeRating}/5 · {RATING_LABELS[activeRating]}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => {
                const filled = star <= activeRating;
                return (
                  <button
                    key={star}
                    type="button"
                    aria-label={`Rate ${star} star${star > 1 ? 's' : ''}`}
                    onMouseEnter={() => setHovered(star)}
                    onMouseLeave={() => setHovered(0)}
                    onClick={() => setRating(star)}
                    className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                      filled
                        ? 'bg-amber-50 border-amber-300 text-amber-500'
                        : 'bg-[#f4f6f5] border-[#e6eae8] text-slate-300'
                    }`}
                  >
                    <Star className={`w-5 h-5 ${filled ? 'fill-amber-400 text-amber-500' : ''}`} />
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="review-comment" className="block font-semibold text-slate-700 mb-1.5">
              Comment <span className="text-slate-400 font-normal">(Optional)</span>
            </label>
            <textarea
              id="review-comment"
              rows={3}
              maxLength={500}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share feedback about punctuality, workmanship, and pricing..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#d6deda] text-xs text-slate-900 focus:outline-hidden focus:border-[#185c37]"
            />
            <div className="text-right text-[10px] text-slate-400 mt-1 tabular-nums">
              {comment.length}/500
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#e6eae8]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#e6eae8] text-slate-700 font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl bg-[#185c37] hover:bg-[#12472b] disabled:opacity-60 text-white font-bold cursor-pointer"
            >
              {submitting ? 'Submitting...' : 'Submit Review'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
