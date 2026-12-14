'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { cancelMyOrderAction } from '@/actions/customer-orders';
import { Loader2, XCircle } from 'lucide-react';
import { toast } from 'sonner';

export function CancelOrderButton({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleCancel = async () => {
    if (!confirm('Are you sure you want to cancel this order and restore items to stock?')) {
      return;
    }
    setLoading(true);
    try {
      const res = await cancelMyOrderAction(orderId);
      if (res.success) {
        toast.success('Order cancelled successfully.');
        router.refresh();
      } else {
        toast.error(res.error || 'Unable to cancel order.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button
      variant="destructive"
      size="sm"
      onClick={handleCancel}
      disabled={loading}
      className="h-8 text-xs gap-1.5"
    >
      {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <XCircle className="h-3.5 w-3.5" />}
      <span>Cancel Order</span>
    </Button>
  );
}
