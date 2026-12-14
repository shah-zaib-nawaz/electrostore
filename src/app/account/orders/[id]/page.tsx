import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { notFound, redirect } from 'next/navigation';
import mongoose from 'mongoose';
import { getSession } from '@/server/auth-guard';
import { connectToDatabase } from '@/lib/db';
import { Order } from '@/server/models/Order';
import { StorefrontShell } from '@/components/layout/storefront-shell';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { CancelOrderButton } from '@/components/account/cancel-order-button';
import { ArrowLeft, CheckCircle2, Clock, Download, Package, Truck, XCircle } from 'lucide-react';

const TIMELINE_STEPS = [
  { key: 'pending', label: 'Order Placed', icon: Clock },
  { key: 'processing', label: 'Processing', icon: Package },
  { key: 'shipped', label: 'Shipped', icon: Truck },
  { key: 'delivered', label: 'Delivered', icon: CheckCircle2 },
] as const;

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getSession();
  if (!session) {
    redirect(`/sign-in?callbackUrl=/account/orders/${id}`);
  }

  if (!mongoose.Types.ObjectId.isValid(id)) {
    notFound();
  }

  await connectToDatabase();
  const order = await Order.findById(id).lean() as any;

  if (!order) {
    notFound();
  }

  if (
    String(order.user) !== session.user.id &&
    session.user.role !== 'admin' &&
    session.user.role !== 'superadmin'
  ) {
    redirect('/account/orders');
  }

  const currentStepIndex = TIMELINE_STEPS.findIndex((s) => s.key === order.status);
  const canCancel = order.status === 'pending' || order.status === 'processing';

  return (
    <StorefrontShell>
      <div className="container mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <Button variant="ghost" size="sm" asChild className="-ml-2 h-8 text-xs">
              <Link href="/account/orders" className="gap-1.5">
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to Orders</span>
              </Link>
            </Button>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-extrabold tracking-tight font-mono">
                Order #{String(order._id).slice(-8).toUpperCase()}
              </h1>
              <Badge variant={order.status === 'cancelled' ? 'destructive' : 'default'} className="uppercase text-xs">
                {order.status}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              Placed on {new Date(order.createdAt).toLocaleString()} • Payment: {order.paymentStatus}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {canCancel && <CancelOrderButton orderId={String(order._id)} />}
            <Button variant="outline" size="sm" asChild className="h-8 text-xs gap-1.5">
              <a href={`/api/orders/${String(order._id)}/invoice`} target="_blank" rel="noopener noreferrer">
                <Download className="h-3.5 w-3.5" />
                <span>PDF Invoice</span>
              </a>
            </Button>
          </div>
        </div>

        {/* Status Timeline */}
        <div className="rounded-2xl border border-border/60 bg-card p-6">
          <h2 className="text-sm font-bold mb-4">Fulfillment Timeline</h2>
          {order.status === 'cancelled' ? (
            <div className="flex items-center gap-3 rounded-xl bg-destructive/10 border border-destructive/20 p-4 text-sm text-destructive">
              <XCircle className="h-5 w-5 shrink-0" />
              <span>This order has been cancelled.</span>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {TIMELINE_STEPS.map((step, index) => {
                const Icon = step.icon;
                const completed = index <= currentStepIndex;
                return (
                  <div
                    key={step.key}
                    className={`flex items-center gap-3 rounded-xl border p-3 ${
                      completed
                        ? 'border-primary/40 bg-primary/5 text-foreground'
                        : 'border-border/50 bg-muted/20 text-muted-foreground'
                    }`}
                  >
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                        completed ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="text-xs font-semibold">{step.label}</div>
                  </div>
                );
              })}
            </div>
          )}

          {order.trackingNumber && (
            <div className="mt-4 flex items-center gap-2 rounded-lg bg-primary/10 border border-primary/20 px-3 py-2 text-xs text-primary">
              <Truck className="h-4 w-4 shrink-0" />
              <span>
                {order.carrier || 'Carrier'} Tracking: <strong className="font-mono">{order.trackingNumber}</strong>
              </span>
            </div>
          )}
        </div>

        {/* Items & Totals */}
        <div className="rounded-2xl border border-border/60 bg-card p-6 space-y-4">
          <h2 className="text-sm font-bold">Order Items</h2>
          <div className="space-y-3">
            {order.items?.map((item: any, idx: number) => (
              <div key={idx} className="flex items-center justify-between p-3 rounded-xl bg-muted/20 border border-border/40">
                <div className="flex items-center gap-3">
                  <div className="relative h-12 w-12 shrink-0 rounded-lg bg-muted overflow-hidden border border-border/40">
                    {item.image ? (
                      <Image src={item.image} alt={item.name} fill sizes="48px" className="object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[10px] text-muted-foreground">Tech</div>
                    )}
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-foreground">{item.name}</p>
                    <p className="text-[11px] text-muted-foreground">
                      Qty: {item.quantity} × ${Number(item.price || 0).toFixed(2)}
                    </p>
                  </div>
                </div>
                <span className="font-mono text-xs font-bold">
                  ${(Number(item.price || 0) * Number(item.quantity || 1)).toFixed(2)}
                </span>
              </div>
            ))}
          </div>

          <div className="border-t border-border/60 pt-4 space-y-1.5 text-xs">
            <div className="flex justify-between text-muted-foreground">
              <span>Subtotal</span>
              <span>${Number(order.subtotal || 0).toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>Shipping</span>
              <span>${Number(order.shippingCost || 0).toFixed(2)}</span>
            </div>
            {Number(order.discount || 0) > 0 && (
              <div className="flex justify-between text-emerald-500">
                <span>Discount</span>
                <span>-${Number(order.discount).toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm font-bold pt-2 border-t border-border/60">
              <span>Total</span>
              <span className="font-mono">${Number(order.total || 0).toFixed(2)}</span>
            </div>
          </div>
        </div>
      </div>
    </StorefrontShell>
  );
}
