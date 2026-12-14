export type OrderStatus = 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled';

/**
 * Strict finite-state machine for order lifecycle transitions (SDD Appendix A).
 */
export const VALID_ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered', 'cancelled'],
  delivered: ['cancelled'],
  cancelled: [],
};

export function validateOrderTransition(
  currentStatus: string,
  nextStatus: string
): { valid: boolean; reason?: string } {
  if (currentStatus === nextStatus) {
    return { valid: true };
  }

  const allowed = VALID_ORDER_TRANSITIONS[currentStatus as OrderStatus];
  if (!allowed) {
    return { valid: false, reason: `Unknown current order status: ${currentStatus}` };
  }

  if (!allowed.includes(nextStatus as OrderStatus)) {
    return {
      valid: false,
      reason: `Illegal order transition from '${currentStatus}' to '${nextStatus}'. Allowed: ${
        allowed.length > 0 ? allowed.join(', ') : 'none (terminal state)'
      }.`,
    };
  }

  return { valid: true };
}
