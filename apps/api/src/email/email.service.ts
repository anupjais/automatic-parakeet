import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly resend: Resend | null;
  private readonly emailFrom: string;
  private readonly frontendOrigin: string;
  private readonly isTestEnvironment: boolean;
  private readonly isDevelopmentEnvironment: boolean;

  constructor(private readonly configService: ConfigService) {
    this.isTestEnvironment =
      this.configService.get<string>('NODE_ENV') === 'test';

    this.emailFrom = this.configService.get<string>('EMAIL_FROM', '');
    this.frontendOrigin =
      this.configService.getOrThrow<string>('FRONTEND_ORIGIN');

    this.resend = this.isTestEnvironment
      ? null
      : new Resend(this.configService.getOrThrow<string>('RESEND_API_KEY'));

    this.isDevelopmentEnvironment =
      this.configService.get<string>('NODE_ENV') === 'development';
  }

  private escapeHtml(value: string): string {
    return value.replace(/[&<>"']/g, (character) => {
      const entities: Record<string, string> = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      };

      return entities[character];
    });
  }

  async sendVerificationEmail(email: string, token: string): Promise<void> {
    if (this.isTestEnvironment) {
      this.logger.debug(
        `Email delivery skipped in test environment for ${email}`,
      );
      return;
    }

    if (this.isDevelopmentEnvironment) {
      const verificationUrl = new URL('/verify-email', this.frontendOrigin);

      verificationUrl.searchParams.set('token', token);

      this.logger.log(
        `Development verification URL for ${email}: ${verificationUrl.toString()}`,
      );

      return;
    }

    const verificationUrl = new URL('/verify-email', this.frontendOrigin);

    verificationUrl.searchParams.set('token', token);

    try {
      const { error } = await this.resend!.emails.send({
        from: this.emailFrom,
        to: email,
        subject: 'Verify your Premium Store account',
        html: `
          <div>
            <h2>Welcome to Premium Store!</h2>
            <p>Please verify your email address to activate your account.</p>
            <p>
              <a href="${verificationUrl.toString()}">
                Verify Email Address
              </a>
            </p>
            <p>This verification link expires in 24 hours.</p>
            <p>If you did not create this account, you can ignore this email.</p>
          </div>
        `,
      });

      if (error) {
        this.logger.error(
          `Failed to send verification email: ${error.message}`,
        );
        throw new InternalServerErrorException(
          'Unable to send verification email',
        );
      }
    } catch (error) {
      if (error instanceof InternalServerErrorException) {
        throw error;
      }

      this.logger.error('Email delivery failed', error);
      throw new InternalServerErrorException(
        'Unable to send verification email',
      );
    }
  }

  async sendPasswordResetEmail(email: string, token: string): Promise<void> {
    if (this.isTestEnvironment) {
      this.logger.debug(
        `Password reset email skipped in test environment for ${email}`,
      );
      return;
    }

    const resetUrl = new URL('/reset-password', this.frontendOrigin);
    resetUrl.searchParams.set('token', token);

    if (this.isDevelopmentEnvironment) {
      this.logger.log(
        `Development password reset URL for ${email}: ${resetUrl.toString()}`,
      );
      return;
    }

    try {
      const { error } = await this.resend!.emails.send({
        from: this.emailFrom,
        to: email,
        subject: 'Reset your Premium Store password',
        html: `
        <div>
          <h2>Password reset request</h2>
          <p>We received a request to reset your password.</p>
          <p>
            <a href="${resetUrl.toString()}">Reset Password</a>
          </p>
          <p>This link expires in 30 minutes.</p>
          <p>If you did not request this, you can ignore this email.</p>
        </div>
      `,
      });

      if (error) {
        this.logger.error(`Password reset email failed: ${error.message}`);
        throw new InternalServerErrorException(
          'Unable to send password reset email',
        );
      }
    } catch (error) {
      if (error instanceof InternalServerErrorException) {
        throw error;
      }

      this.logger.error('Password reset email delivery failed', error);
      throw new InternalServerErrorException(
        'Unable to send password reset email',
      );
    }
  }

  async sendOrderConfirmationEmail(
    email: string,
    order: {
      orderNumber: string;
      total: { toString(): string };
      currency: string;
      items: {
        productName: string;
        variantName: string;
        quantity: number;
        lineTotal: { toString(): string };
      }[];
    },
  ): Promise<void> {
    if (this.isTestEnvironment) {
      this.logger.debug(
        `Order confirmation email skipped in test environment for ${email}`,
      );
      return;
    }

    try {
      const { error } = await this.resend!.emails.send({
        from: this.emailFrom,
        to: email,
        subject: `Order confirmation - ${order.orderNumber}`,
        html: `
        <div>
          <h2>Thank you for your order!</h2>
          <p>
            Your order
            <strong>${this.escapeHtml(order.orderNumber)}</strong>
            has been placed successfully.
          </p>
          <h3>Order Summary</h3>
          <ul>
            ${order.items
              .map(
                (item) => `
                  <li>
                    ${this.escapeHtml(item.productName)} -
                    ${this.escapeHtml(item.variantName)}
                    (Qty: ${item.quantity})
                    - ${this.escapeHtml(order.currency)}
                    ${this.escapeHtml(item.lineTotal.toString())}
                  </li>
                `,
              )
              .join('')}
          </ul>
          <p>
            <strong>
              Total: ${this.escapeHtml(order.currency)}
              ${this.escapeHtml(order.total.toString())}
            </strong>
          </p>
        </div>
      `,
      });

      if (error) {
        this.logger.error(
          `Failed to send order confirmation email: ${error.message}`,
        );
      }
    } catch (error) {
      this.logger.error('Order confirmation email delivery failed', error);
    }
  }

  async sendShipmentNotificationEmail(
    email: string,
    order: {
      orderNumber: string;
      trackingNumber: string | null;
      carrier: string | null;
      trackingUrl: string | null;
      estimatedDeliveryAt: Date | null;
    },
  ): Promise<void> {
    if (this.isTestEnvironment) {
      return;
    }

    const trackingNumber = order.trackingNumber
      ? this.escapeHtml(order.trackingNumber)
      : null;

    const carrier = order.carrier ? this.escapeHtml(order.carrier) : null;

    const estimatedDelivery = order.estimatedDeliveryAt
      ? order.estimatedDeliveryAt.toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })
      : null;

    const trackingLink = order.trackingUrl
      ? `<a href="${this.escapeHtml(order.trackingUrl)}">Track your shipment</a>`
      : null;

    const details = [
      carrier ? `<p><strong>Carrier:</strong> ${carrier}</p>` : '',
      trackingNumber
        ? `<p><strong>Tracking number:</strong> ${trackingNumber}</p>`
        : '',
      estimatedDelivery
        ? `<p><strong>Estimated delivery:</strong> ${estimatedDelivery}</p>`
        : '',
      trackingLink ? `<p>${trackingLink}</p>` : '',
    ]
      .filter(Boolean)
      .join('');

    try {
      const { error } = await this.resend!.emails.send({
        from: this.emailFrom,
        to: email,
        subject: `Your order ${this.escapeHtml(order.orderNumber)} has been shipped`,
        html: `
        <h2>Your order is on its way!</h2>
        <p>Good news! Your order
          <strong>${this.escapeHtml(order.orderNumber)}</strong>
          has been shipped.
        </p>
        ${details}
        <p>Thank you for shopping with us!</p>
      `,
      });

      if (error) {
        this.logger.error(
          `Failed to send shipment notification: ${error.message}`,
        );
      }
    } catch (error) {
      this.logger.error('Shipment notification email failed', error);
    }
  }

  async sendDeliveryNotificationEmail(
    email: string,
    order: {
      orderNumber: string;
      deliveredAt: Date | null;
    },
  ): Promise<void> {
    if (this.isTestEnvironment) {
      this.logger.debug(
        `Delivery notification skipped in test environment for ${email}`,
      );
      return;
    }

    const deliveredDate = order.deliveredAt
      ? order.deliveredAt.toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })
      : null;

    try {
      const { error } = await this.resend!.emails.send({
        from: this.emailFrom,
        to: email,
        subject: `Your order ${this.escapeHtml(order.orderNumber)} has been delivered`,
        html: `
        <div>
          <h2>Your order has been delivered!</h2>
          <p>
            Your order
            <strong>${this.escapeHtml(order.orderNumber)}</strong>
            has been successfully delivered.
          </p>
          ${
            deliveredDate
              ? `<p><strong>Delivered on:</strong> ${this.escapeHtml(deliveredDate)}</p>`
              : ''
          }
          <p>We hope you enjoy your purchase!</p>
          <p>Thank you for shopping with Premium Store.</p>
        </div>
      `,
      });

      if (error) {
        this.logger.error(
          `Failed to send delivery notification: ${error.message}`,
        );
      }
    } catch (error) {
      this.logger.error('Delivery notification email failed', error);
    }
  }
}
