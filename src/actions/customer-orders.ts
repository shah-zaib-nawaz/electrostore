'use server';

import mongoose from 'mongoose';
import { revalidatePath } from 'next/cache';
import { requireAuth } from '@/server/auth-guard';
import { connectToDatabase } from '@/lib/db';
import { Order } from '@/server/models/Order';
import { Product } from '@/server/models/Product';
import { validateOrderTransition } from '@/lib/order-state';

export async function cancelMyOrderAction(orderId: string) {
  const session = await requireAuth();
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(orderId)) {
    return { success: false, error: 'Invalid order ID' };
  }

  const mongoSession = await mongoose.startSession();
  try {
    let result: { success: boolean; error?: string } = { success: false };

    await mongoSession.withTransaction(async () => {
      const order = await Order.findById(orderId).session(mongoSession);
      if (!order) {
        result = { success: false, error: 'Order not found' };
        return;
      }

      if (String(order.user) !== session.user.id) {
        result = { success: false, error: 'FORBIDDEN: You do not own this order' };
        return;
      }

      if (order.status !== 'pending' && order.status !== 'processing') {
        result = {
          success: false,
          error: `Orders in '${order.status}' status cannot be cancelled online. Please contact support.`,
        };
        return;
      }

      const check = validateOrderTransition(order.status, 'cancelled');
      if (!check.valid) {
        result = { success: false, error: check.reason };
        return;
      }

      order.status = 'cancelled';
      await order.save({ session: mongoSession });

      for (const item of order.items) {
        await Product.findByIdAndUpdate(
          item.productId,
          { $inc: { stock: item.quantity } },
          { session: mongoSession }
        );
      }

      result = { success: true };
    });

    if (result.success) {
      revalidatePath('/account/orders');
      revalidatePath(`/account/orders/${orderId}`);
    }

    return result;
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to cancel order' };
  } finally {
    await mongoSession.endSession();
  }
}
