import * as React from 'react';
import { Resend } from 'resend';
import { env } from '@/lib/env';
import { WelcomeEmail } from '@/emails/WelcomeEmail';
import { OrderConfirmationEmail } from '@/emails/OrderConfirmation';
import { VerifyEmail } from '@/emails/VerifyEmail';
import { ResetPassword } from '@/emails/ResetPassword';
import { ShippingNotificationEmail } from '@/emails/ShippingNotification';
import { DeliveryConfirmationEmail } from '@/emails/DeliveryConfirmation';
import { PostPurchaseReviewRequestEmail } from '@/emails/PostPurchaseReviewRequest';

export const resend = new Resend(env.RESEND_API_KEY);

const FROM_EMAIL = 'ElectroStore AI <onboarding@resend.dev>';

async function dispatchEmail({
  to,
  subject,
  react,
  label,
}: {
  to: string;
  subject: string;
  react: React.ReactElement;
  label: string;
}) {
  try {
    if (!env.RESEND_API_KEY || env.RESEND_API_KEY.includes('mock')) {
      console.log(`[Email Mock] Skipping ${label} to ${to}`);
      return { success: true, mocked: true };
    }

    const { data, error } = await resend.emails.send({
      from: FROM_EMAIL,
      to,
      subject,
      react,
    });

    if (error) {
      console.error(`[Email] ${label} error:`, error);
      return { success: false, error };
    }

    return { success: true, data };
  } catch (err: any) {
    console.error(`[Email] Failed to send ${label}:`, err);
    return { success: false, error: err.message };
  }
}

export async function sendWelcomeEmail({ to, name }: { to: string; name: string }) {
  return dispatchEmail({
    to,
    subject: 'Welcome to ElectroStore AI ⚡',
    react: React.createElement(WelcomeEmail, { name }),
    label: 'welcome email',
  });
}

export async function sendVerificationEmail({
  to,
  name,
  url,
}: {
  to: string;
  name?: string;
  url: string;
}) {
  return dispatchEmail({
    to,
    subject: 'Verify your ElectroStore AI email address',
    react: React.createElement(VerifyEmail, { name, url }),
    label: 'verification email',
  });
}

export async function sendPasswordResetEmail({
  to,
  name,
  url,
}: {
  to: string;
  name?: string;
  url: string;
}) {
  return dispatchEmail({
    to,
    subject: 'Reset your ElectroStore AI password',
    react: React.createElement(ResetPassword, { name, url }),
    label: 'password reset email',
  });
}

export async function sendOrderConfirmationEmail({
  to,
  orderId,
  customerName,
  items,
  total,
}: {
  to: string;
  orderId: string;
  customerName: string;
  items: Array<{ name: string; quantity: number; price: number }>;
  total: number;
}) {
  const shortId = orderId.slice(-8).toUpperCase();
  return dispatchEmail({
    to,
    subject: `Order Confirmation #${shortId} — ElectroStore AI`,
    react: React.createElement(OrderConfirmationEmail, {
      orderId: shortId,
      customerName,
      items,
      total,
    }),
    label: 'order confirmation email',
  });
}

export async function sendShippingNotificationEmail({
  to,
  orderId,
  trackingNumber,
  carrier = 'Express Courier',
}: {
  to: string;
  orderId: string;
  trackingNumber?: string;
  carrier?: string;
}) {
  const shortId = orderId.slice(-8).toUpperCase();
  return dispatchEmail({
    to,
    subject: `Order #${shortId} Has Shipped! 📦`,
    react: React.createElement(ShippingNotificationEmail, {
      orderId: shortId,
      trackingNumber: trackingNumber || 'PENDING-SCAN',
      carrier,
    }),
    label: 'shipping notification email',
  });
}

export async function sendDeliveryConfirmationEmail({
  to,
  orderId,
}: {
  to: string;
  orderId: string;
}) {
  const shortId = orderId.slice(-8).toUpperCase();
  return dispatchEmail({
    to,
    subject: `Order #${shortId} Delivered! 🎉`,
    react: React.createElement(DeliveryConfirmationEmail, { orderId: shortId }),
    label: 'delivery confirmation email',
  });
}

export async function sendReviewRequestEmail({
  to,
  productName,
  productSlug,
}: {
  to: string;
  productName: string;
  productSlug: string;
}) {
  return dispatchEmail({
    to,
    subject: `How are you liking your ${productName}? ⭐`,
    react: React.createElement(PostPurchaseReviewRequestEmail, { productName, productSlug }),
    label: 'review request email',
  });
}
