'use server';

import { revalidateTag } from 'next/cache';
import { after } from 'next/server';
import Stripe from 'stripe';
import { requireAdmin } from '@/server/auth-guard';
import { connectToDatabase } from '@/lib/db';
import { env } from '@/lib/env';
import { Order } from '@/server/models/Order';
import { User } from '@/server/models/User';
import { Coupon } from '@/server/models/Coupon';
import { Review } from '@/server/models/Review';
import { Product } from '@/server/models/Product';
import { Category } from '@/server/models/Category';
import { SearchLog } from '@/server/models/SearchLog';
import { couponValidationSchemaCompiled } from '@/types/domain';
import { validateOrderTransition } from '@/lib/order-state';
import { sendDeliveryConfirmationEmail, sendShippingNotificationEmail } from '@/lib/email';

const stripe = new Stripe(env.STRIPE_SECRET_KEY, {
  apiVersion: '2025-02-24.acacia' as any,
});

// 1. Order Management & One-Click Stripe Refunds
export async function getOrdersAction(page = 1, limit = 20, status?: string) {
  await requireAdmin();
  await connectToDatabase();

  const filter: any = {};
  if (status && status !== 'all') {
    filter.status = status;
  }

  const skip = (page - 1) * limit;
  const [orders, total] = await Promise.all([
    Order.find(filter)
      .populate('user', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Order.countDocuments(filter),
  ]);

  return { orders, total, totalPages: Math.ceil(total / limit) };
}

export async function updateOrderStatusAction(orderId: string, status: string, trackingNumber?: string, carrier?: string) {
  await requireAdmin();
  await connectToDatabase();

  const order = await Order.findById(orderId);
  if (!order) {
    return { success: false, error: 'Order not found' };
  }

  const transition = validateOrderTransition(order.status, status);
  if (!transition.valid) {
    return { success: false, error: transition.reason };
  }

  order.status = status as any;
  if (trackingNumber) order.trackingNumber = trackingNumber;
  if (carrier) order.carrier = carrier;
  await order.save();

  // Send status email notifications via Next.js after()
  try {
    const orderUser = order.user ? await User.findById(order.user).select('email').lean() as any : null;
    const recipientEmail = order.guestEmail || orderUser?.email;
    if (recipientEmail && (status === 'shipped' || status === 'delivered')) {
      after(async () => {
        if (status === 'shipped') {
          await sendShippingNotificationEmail({
            to: recipientEmail,
            orderId: String(order._id),
            trackingNumber: order.trackingNumber,
            carrier: order.carrier,
          });
        } else if (status === 'delivered') {
          await sendDeliveryConfirmationEmail({
            to: recipientEmail,
            orderId: String(order._id),
          });
        }
      });
    }
  } catch {
    // Outside request
  }

  return { success: true };
}

export async function refundOrderAction(orderId: string, reason?: string) {
  await requireAdmin();
  await connectToDatabase();

  const order = await Order.findById(orderId);
  if (!order) {
    return { success: false, error: 'Order not found' };
  }

  if (!order.stripePaymentIntentId) {
    return { success: false, error: 'No Stripe PaymentIntent attached to this order' };
  }

  try {
    // Trigger Stripe Refund API
    const refund = await stripe.refunds.create({
      payment_intent: order.stripePaymentIntentId,
      reason: (reason as any) || 'requested_by_customer',
    });

    order.paymentStatus = 'refunded';
    order.status = 'cancelled';
    await order.save();

    return { success: true, refundId: refund.id };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
}

// 2. User Management (Better Auth Admin API)
export async function getUsersAction(page = 1, limit = 20) {
  await requireAdmin();
  await connectToDatabase();

  const skip = (page - 1) * limit;
  const [users, total] = await Promise.all([
    User.find()
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    User.countDocuments(),
  ]);

  return { users, total };
}

export async function updateUserRoleAction(userId: string, newRole: 'customer' | 'admin' | 'superadmin') {
  await requireAdmin();
  await connectToDatabase();

  await User.findByIdAndUpdate(userId, { role: newRole });
  return { success: true };
}

// 3. Coupons CRUD
export async function getCouponsAction() {
  await requireAdmin();
  await connectToDatabase();
  return await Coupon.find().sort({ createdAt: -1 }).lean();
}

export async function createCouponAction(rawInput: unknown) {
  await requireAdmin();
  const parsed = couponValidationSchemaCompiled.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, errors: parsed.error.format() };
  }

  await connectToDatabase();
  const coupon = await Coupon.create(parsed.data);
  return { success: true, couponId: coupon._id.toString() };
}

export async function deleteCouponAction(couponId: string) {
  await requireAdmin();
  await connectToDatabase();
  await Coupon.findByIdAndDelete(couponId);
  return { success: true };
}

// 4. Review Moderation & Atomic Rating Recalculation
export async function getReviewsAction(status?: string) {
  await requireAdmin();
  await connectToDatabase();

  const filter: any = {};
  if (status && status !== 'all') {
    filter.status = status;
  }

  return await Review.find(filter)
    .populate('user', 'name email')
    .populate('product', 'name slug')
    .sort({ createdAt: -1 })
    .lean();
}

export async function moderateReviewAction(reviewId: string, newStatus: 'approved' | 'rejected') {
  await requireAdmin();
  await connectToDatabase();

  const review = await Review.findByIdAndUpdate(
    reviewId,
    { status: newStatus },
    { new: true }
  );

  if (!review) {
    return { success: false, error: 'Review not found' };
  }

  // Recalculate product aggregate ratings via Mongoose aggregation
  const stats = await Review.aggregate([
    { $match: { product: review.product, status: 'approved' } },
    {
      $group: {
        _id: '$product',
        avgRating: { $avg: '$rating' },
        reviewCount: { $sum: 1 },
      },
    },
  ]);

  const avg = stats[0]?.avgRating ? Math.round(stats[0].avgRating * 10) / 10 : 0;
  const count = stats[0]?.reviewCount || 0;

  await Product.findByIdAndUpdate(review.product, {
    ratings: { avg, count },
  });

  revalidateTag('products', 'default');
  return { success: true, avgRating: avg, reviewCount: count };
}

// 5. Real-Time Dashboard & Search Telemetry Aggregations
export async function getAdminDashboardStatsAction() {
  await requireAdmin();
  await connectToDatabase();

  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
  sevenDaysAgo.setHours(0, 0, 0, 0);

  const [
    orderSummaryAgg,
    statusBreakdownAgg,
    dailyAgg,
    totalCustomers,
    totalSkus,
    vectorIndexedSkus,
    categoryAgg,
  ] = await Promise.all([
    Order.aggregate([
      {
        $group: {
          _id: null,
          totalOrders: { $sum: 1 },
          totalRevenue: {
            $sum: {
              $cond: [{ $ne: ['$status', 'cancelled'] }, '$total', 0],
            },
          },
          nonCancelledOrders: {
            $sum: {
              $cond: [{ $ne: ['$status', 'cancelled'] }, 1, 0],
            },
          },
        },
      },
    ]),
    Order.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Order.aggregate([
      { $match: { createdAt: { $gte: sevenDaysAgo }, status: { $ne: 'cancelled' } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          revenue: { $sum: '$total' },
          orders: { $sum: 1 },
        },
      },
    ]),
    User.countDocuments(),
    Product.countDocuments({ isActive: true }),
    Product.countDocuments({ isActive: true, 'embedding.0': { $exists: true } }),
    Product.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      {
        $lookup: {
          from: Category.collection.name,
          localField: '_id',
          foreignField: '_id',
          as: 'catDoc',
        },
      },
      { $unwind: { path: '$catDoc', preserveNullAndEmptyArrays: true } },
      { $sort: { count: -1 } },
      { $limit: 6 },
    ]),
  ]);

  const summary = orderSummaryAgg[0] || { totalOrders: 0, totalRevenue: 0, nonCancelledOrders: 0 };
  const fulfillmentRate =
    summary.totalOrders > 0
      ? Math.round((summary.nonCancelledOrders / summary.totalOrders) * 1000) / 10
      : 100;

  // Build 7-day contiguous time series
  const dailyMap = new Map<string, { revenue: number; orders: number }>(
    dailyAgg.map((d: any) => [d._id, { revenue: Math.round(d.revenue * 100) / 100, orders: d.orders }])
  );
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const timeSeries = Array.from({ length: 7 }, (_, i) => {
    const dt = new Date(sevenDaysAgo);
    dt.setDate(sevenDaysAgo.getDate() + i);
    const key = dt.toISOString().slice(0, 10);
    const entry = dailyMap.get(key) || { revenue: 0, orders: 0 };
    return {
      date: dayNames[dt.getDay()],
      revenue: entry.revenue,
      orders: entry.orders,
    };
  });

  const statusColors: Record<string, string> = {
    delivered: '#10b981',
    shipped: '#06b6d4',
    processing: '#3b82f6',
    pending: '#f59e0b',
    cancelled: '#ef4444',
  };

  const orderStatusData =
    summary.totalOrders > 0
      ? statusBreakdownAgg.map((s: any) => ({
          name: String(s._id || 'pending').replace(/^./, (c) => c.toUpperCase()),
          value: Math.round((s.count / summary.totalOrders) * 100),
          count: s.count,
          color: statusColors[s._id] || '#64748b',
        }))
      : [
          { name: 'Delivered', value: 0, count: 0, color: '#10b981' },
          { name: 'Processing', value: 0, count: 0, color: '#3b82f6' },
          { name: 'Pending', value: 0, count: 0, color: '#f59e0b' },
          { name: 'Cancelled', value: 0, count: 0, color: '#ef4444' },
        ];

  const categoryPalette = ['#2563eb', '#3b82f6', '#60a5fa', '#93c5fd', '#1d4ed8', '#bfdbfe'];
  const categoryData = categoryAgg.map((c: any, idx: number) => ({
    name: c.catDoc?.name || 'Uncategorized',
    count: c.count,
    fill: categoryPalette[idx % categoryPalette.length],
  }));

  const vectorCoverage = totalSkus > 0 ? Math.round((vectorIndexedSkus / totalSkus) * 100) : 0;

  return {
    totalRevenue: Math.round(summary.totalRevenue * 100) / 100,
    totalOrders: summary.totalOrders,
    fulfillmentRate,
    activeCustomers: totalCustomers,
    catalogSkus: totalSkus,
    vectorCoverage,
    timeSeries,
    orderStatusData,
    categoryData,
  };
}

export async function getSearchAnalyticsAction() {
  await requireAdmin();
  await connectToDatabase();

  const [aggStats, recentLogs] = await Promise.all([
    SearchLog.aggregate([
      {
        $group: {
          _id: null,
          totalSearches: { $sum: 1 },
          avgLatencyMs: { $avg: '$latencyMs' },
          semanticCount: { $sum: { $cond: ['$hasSemanticIntent', 1, 0] } },
          sub250Count: { $sum: { $cond: [{ $lt: ['$latencyMs', 250] }, 1, 0] } },
          matchedCount: { $sum: { $cond: [{ $gt: ['$resultsCount', 0] }, 1, 0] } },
        },
      },
    ]),
    SearchLog.find().sort({ createdAt: -1 }).limit(20).lean(),
  ]);

  const stats = aggStats[0] || {
    totalSearches: 0,
    avgLatencyMs: 0,
    semanticCount: 0,
    sub250Count: 0,
    matchedCount: 0,
  };

  const total = stats.totalSearches || 0;
  return {
    totalSearches: total,
    avgLatencyMs: total > 0 ? Math.round(stats.avgLatencyMs * 10) / 10 : 0,
    sub250Pct: total > 0 ? Math.round((stats.sub250Count / total) * 1000) / 10 : 100,
    semanticIntentPct: total > 0 ? Math.round((stats.semanticCount / total) * 1000) / 10 : 0,
    matchRatePct: total > 0 ? Math.round((stats.matchedCount / total) * 1000) / 10 : 100,
    logs: recentLogs.map((l: any) => ({
      id: String(l._id),
      query: l.query,
      latencyMs: l.latencyMs,
      count: l.resultsCount,
      hasSemanticIntent: Boolean(l.hasSemanticIntent),
      createdAt: l.createdAt ? new Date(l.createdAt).toISOString() : '',
    })),
  };
}
