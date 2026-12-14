'use server';

import { requireAuth } from '@/server/auth-guard';
import { connectToDatabase } from '@/lib/db';
import { User } from '@/server/models/User';
import { Order } from '@/server/models/Order';
import { Review } from '@/server/models/Review';
import { Cart } from '@/server/models/Cart';
import { Conversation } from '@/server/models/Conversation';

export async function exportMyDataAction() {
  const session = await requireAuth();
  await connectToDatabase();

  const userId = session.user.id;
  const [user, orders, reviews, conversations] = await Promise.all([
    User.findById(userId).select('-password').lean(),
    Order.find({ user: userId }).lean(),
    Review.find({ user: userId }).lean(),
    Conversation.find({ userId }).lean(),
  ]);

  return {
    exportedAt: new Date().toISOString(),
    profile: user || session.user,
    orders,
    reviews,
    conversations,
  };
}

export async function deleteMyAccountAction() {
  const session = await requireAuth();
  await connectToDatabase();

  const userId = session.user.id;

  // Anonymize completed/existing orders to preserve financial audit records (SRS 3.6)
  await Order.updateMany(
    { user: userId },
    {
      $unset: { user: '', guestEmail: '' },
      $set: {
        'shippingAddress.name': 'Deleted User',
        'shippingAddress.phone': '',
      },
    }
  );

  // Delete personal records
  await Promise.all([
    Cart.deleteMany({ userId }),
    Review.deleteMany({ user: userId }),
    Conversation.deleteMany({ userId }),
    User.findByIdAndDelete(userId),
  ]);

  return { success: true };
}
