"use client";

import { Star, MessageSquare, TrendingUp, TrendingDown, ThumbsUp, ThumbsDown } from "lucide-react";
import { motion } from "framer-motion";
import DemoBadge from "@/components/shared/DemoBadge";

export default function DashboardFeedback() {
  const feedbackStats = [
    { label: "Average Rating", value: "4.7", change: "+0.2", icon: Star, color: "text-amber-400" },
    { label: "Total Reviews", value: "284", change: "+18%", icon: MessageSquare, color: "text-[var(--primary)]" },
    { label: "Positive", value: "92%", change: "+5%", icon: ThumbsUp, color: "text-emerald-400" },
    { label: "Negative", value: "3%", change: "-2%", icon: ThumbsDown, color: "text-red-400" },
  ];

  const recentReviews = [
    { id: 1, name: "Ahmed Al-Fayed", rating: 5, comment: "Excellent service! The AI concierge made booking so easy.", date: "2 hours ago", sentiment: "positive" },
    { id: 2, name: "Sarah Johnson", rating: 4, comment: "Great food, but the wait time was a bit long.", date: "5 hours ago", sentiment: "neutral" },
    { id: 3, name: "Rajesh Kumar", rating: 5, comment: "Best biryani in Dubai! Will definitely come back.", date: "1 day ago", sentiment: "positive" },
    { id: 4, name: "Fatima Hassan", rating: 3, comment: "Food was good but service could be improved.", date: "1 day ago", sentiment: "neutral" },
    { id: 5, name: "Michael Chen", rating: 5, comment: "Amazing experience! The staff was very helpful.", date: "2 days ago", sentiment: "positive" },
  ];

  const renderStars = (rating: number) => {
    return Array.from({ length: 5 }).map((_, i) => (
      <Star
        key={i}
        className={`w-4 h-4 ${i < rating ? "text-amber-400 fill-amber-400" : "text-[var(--foreground-secondary)]"}`}
      />
    ));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[var(--foreground)]">Customer Feedback</h1>
          <p className="text-[var(--foreground-secondary)]">Track reviews and customer satisfaction</p>
        </div>
        <DemoBadge size="sm" />
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {feedbackStats.map((stat, i) => {
          const Icon = stat.icon;
          return (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              className="bg-[var(--surface)] p-6 rounded-2xl border border-[var(--border)]"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="w-12 h-12 rounded-xl bg-[var(--surface-low)] flex items-center justify-center">
                  <Icon className={`w-6 h-6 ${stat.color}`} />
                </div>
                <span className={`text-sm font-medium ${stat.change.startsWith('+') ? 'text-emerald-400' : 'text-red-400'}`}>
                  {stat.change}
                </span>
              </div>
              <div className="text-3xl font-bold text-[var(--foreground)] mb-1">{stat.value}</div>
              <div className="text-sm text-[var(--foreground-secondary)]">{stat.label}</div>
            </motion.div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Rating Distribution */}
        <div className="bg-[var(--surface)] rounded-2xl border border-[var(--border)] p-6">
          <h2 className="text-lg font-semibold text-[var(--foreground)] mb-6">Rating Distribution</h2>
          
          <div className="space-y-3">
            {[5, 4, 3, 2, 1].map((rating) => {
              const count = rating === 5 ? 156 : rating === 4 ? 78 : rating === 3 ? 32 : rating === 2 ? 12 : 6;
              const percentage = (count / 284) * 100;
              
              return (
                <div key={rating} className="flex items-center gap-3">
                  <div className="flex items-center gap-1 w-16">
                    <span className="text-sm text-[var(--foreground)]">{rating}</span>
                    <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                  </div>
                  <div className="flex-1 h-2 bg-[var(--surface-low)] rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${percentage}%` }}
                      transition={{ delay: rating * 0.1, duration: 0.5 }}
                      className="h-full rounded-full bg-amber-400"
                    />
                  </div>
                  <span className="text-sm text-[var(--foreground-secondary)] w-12 text-right">{count}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recent Reviews */}
        <div className="lg:col-span-2 bg-[var(--surface)] rounded-2xl border border-[var(--border)] overflow-hidden">
          <div className="p-6 border-b border-[var(--border)]">
            <h2 className="text-lg font-semibold text-[var(--foreground)]">Recent Reviews</h2>
          </div>
          
          <div className="divide-y divide-[var(--border)]">
            {recentReviews.map((review, i) => (
              <motion.div
                key={review.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className="p-4 hover:bg-[var(--surface-low)] transition-colors"
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[var(--primary)] to-[var(--accent)] flex items-center justify-center text-white font-semibold text-sm">
                      {review.name.split(' ').map(n => n[0]).join('')}
                    </div>
                    <div>
                      <div className="font-medium text-[var(--foreground)]">{review.name}</div>
                      <div className="text-xs text-[var(--foreground-secondary)]">{review.date}</div>
                    </div>
                  </div>
                  <div className="flex gap-0.5">
                    {renderStars(review.rating)}
                  </div>
                </div>
                <p className="text-sm text-[var(--foreground-secondary)] mt-2">{review.comment}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
