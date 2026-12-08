import React, { useEffect, useState } from 'react';
import { Check, Flag, X } from 'lucide-react';
import { submitListingReport } from '../services/marketplaceService';

interface ReportListingModalProps {
  productId: string;
  productName: string;
  brandName: string;
  onClose: () => void;
}

const REPORT_REASONS = [
  'Counterfeit or non-independent mass item',
  'Inaccurate fabric or sizing description',
  'Inappropriate or misleading imagery',
  'Unresponsive or suspicious seller behaviour',
  'Pricing or availability mismatch',
  'Other issue',
];

export const ReportListingModal: React.FC<ReportListingModalProps> = ({
  productId,
  productName,
  brandName,
  onClose,
}) => {
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [submitting, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await submitListingReport({
        productId,
        reason,
        comment: comment.trim(),
      });
      setSubmitted(true);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to submit report right now.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
      onClick={() => !submitting && onClose()}
    >
      <div
        className="w-full max-w-md bg-[#FAF9F6] border border-[#E5E2DC] p-6 sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#E5E2DC] mb-5">
          <div>
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#5C5852] mb-1">
              Moderation &amp; Trust
            </p>
            <h2
              id="report-modal-title"
              className="font-serif text-2xl text-[#1A1A1A] leading-tight"
            >
              Report Listing
            </h2>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close report modal"
            className="min-w-[40px] min-h-[40px] -mr-2 -mt-1 flex items-center justify-center text-[#5C5852] hover:text-[#1A1A1A]"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        {submitted ? (
          <div className="space-y-5">
            <div className="border border-[#1A1A1A] bg-[#F3F0EA]/70 p-4 flex items-start gap-3">
              <div className="w-6 h-6 bg-[#1A1A1A] text-[#FAF9F6] flex items-center justify-center shrink-0 mt-0.5">
                <Check className="w-3.5 h-3.5" strokeWidth={2} />
              </div>
              <div className="text-[13px] text-[#1A1A1A] leading-relaxed">
                <p className="font-medium mb-1">Report submitted for review</p>
                <p className="text-[#5C5852]">
                  Thank you. Our editorial &amp; trust team will review{' '}
                  <strong className="text-[#1A1A1A] font-medium">{productName}</strong> by{' '}
                  {brandName} shortly.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[44px] bg-[#1A1A1A] text-[#FAF9F6] text-[13px] font-medium hover:bg-[#333333] transition-colors"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <p className="text-[13px] text-[#5C5852] leading-relaxed">
              Flagging <strong className="text-[#1A1A1A] font-medium">{productName}</strong>{' '}
              ({brandName}).
            </p>

            {errorMsg && (
              <div
                role="alert"
                className="border border-[#8C6239] bg-[#F3F0EA] px-3.5 py-2.5 text-[13px] text-[#1A1A1A]"
              >
                {errorMsg}
              </div>
            )}

            <div>
              <label
                htmlFor="report-reason-select"
                className="block text-[12px] font-medium uppercase tracking-[0.08em] text-[#5C5852] mb-1.5"
              >
                Reason *
              </label>
              <select
                id="report-reason-select"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full min-h-[44px] px-3.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm text-[#1A1A1A]"
              >
                {REPORT_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="report-comment-input"
                className="block text-[12px] font-medium uppercase tracking-[0.08em] text-[#5C5852] mb-1.5"
              >
                Additional Details (Optional)
              </label>
              <textarea
                id="report-comment-input"
                rows={3}
                maxLength={400}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share any context that can help our curation team..."
                className="w-full p-3.5 bg-[#FAF9F6] border border-[#E5E2DC] focus:border-[#1A1A1A] focus:outline-none text-sm leading-relaxed"
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="min-h-[42px] px-4 py-2 border border-[#E5E2DC] text-[13px] font-medium text-[#1A1A1A] hover:border-[#1A1A1A]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[42px] px-5 py-2 bg-[#1A1A1A] text-[#FAF9F6] text-[13px] font-medium hover:bg-[#333333] inline-flex items-center gap-2 disabled:opacity-50"
              >
                <Flag className="w-3.5 h-3.5" strokeWidth={1.5} />
                <span>{submitting ? 'Submitting...' : 'Submit Report'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
