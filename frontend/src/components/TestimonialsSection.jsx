import React, { useState } from 'react';
import { Star, ChevronDown, ChevronUp } from 'lucide-react';
import { REVIEWS, FAQS } from '../data/mockData';

export const TestimonialsSection = () => {
  const [openFaqIndex, setOpenFaqIndex] = useState(0);

  return (
    <section id="testimonials" className="py-16 sm:py-20 bg-[#faf9f6] border-b border-stone-200/70">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-10 sm:mb-12">
          <div className="text-xs font-semibold tracking-wide text-emerald-800 mb-2">
            Word From Neighbors
          </div>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-stone-900 tracking-tight">
            Why Families &amp; Landlords Call Us Back
          </h2>
          <p className="mt-2.5 text-stone-600 text-sm sm:text-base leading-relaxed">
            Real notes from households across recent cleanings, AC tune-ups, and plumbing fixes.
          </p>
        </div>

        {/* Attributable Customer Reviews */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-16">
          {REVIEWS.map((review) => (
            <article
              key={review.id}
              className="surface-card bg-white rounded-2xl p-6 border border-stone-200/90 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-4">
                  <div className="flex items-center gap-0.5" aria-label={`${review.rating} out of 5 stars`}>
                    {[...Array(review.rating)].map((_, i) => (
                      <Star
                        key={i}
                        className="w-3.5 h-3.5 fill-amber-500 text-amber-500"
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                  <span className="text-xs text-stone-400 tabular-nums">{review.date}</span>
                </div>

                <p className="text-stone-700 text-sm leading-relaxed mb-6">
                  “{review.comment}”
                </p>
              </div>

              <div className="flex items-center gap-3 pt-4 border-t border-stone-200/70">
                <div
                  aria-hidden="true"
                  className="w-10 h-10 rounded-full bg-stone-900 text-white text-xs font-bold flex items-center justify-center shrink-0"
                >
                  {review.initials}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-stone-900 truncate">
                    {review.name}
                  </div>
                  <div className="text-xs text-stone-500 truncate">
                    {review.role} <span aria-hidden="true">·</span> {review.serviceUsed}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>

        {/* FAQ Accordion */}
        <div className="max-w-3xl mx-auto pt-4" id="faq">
          <div className="text-center mb-8">
            <h3 className="text-xl sm:text-2xl font-extrabold text-stone-900 tracking-tight">
              Straight Answers Before You Book
            </h3>
            <p className="text-stone-600 text-sm mt-1.5">
              Everything homeowners usually ask about arrival times, ID checks, and our 30-day rework promise.
            </p>
          </div>

          <div className="space-y-3">
            {FAQS.map((faq, index) => {
              const isOpen = openFaqIndex === index;
              return (
                <div
                  key={index}
                  className="border border-stone-200/90 rounded-xl overflow-hidden bg-white"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIndex(isOpen ? null : index)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left font-semibold text-stone-900 hover:bg-stone-50 transition-colors cursor-pointer"
                  >
                    <span className="text-sm sm:text-base">{faq.question}</span>
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-stone-700 shrink-0" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-stone-400 shrink-0" aria-hidden="true" />
                    )}
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 pt-1 text-sm text-stone-600 leading-relaxed border-t border-stone-100">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};