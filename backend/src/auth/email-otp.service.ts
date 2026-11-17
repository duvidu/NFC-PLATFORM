
import {
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

@Injectable()
export class EmailOtpService {
  private readonly transporter: nodemailer.Transporter;

  private readonly fromEmail: string;

  constructor(private readonly config: ConfigService) {
    const port = Number(
      this.config.get<string>('SMTP_PORT', '587'),
    );

    this.fromEmail =
      this.config.getOrThrow<string>('SMTP_FROM');

    this.transporter = nodemailer.createTransport({
      host: this.config.getOrThrow<string>('SMTP_HOST'),
      port,
      secure:
        this.config.get<string>('SMTP_SECURE') === 'true',
      auth: {
        user: this.config.getOrThrow<string>('SMTP_USER'),
        pass: this.config.getOrThrow<string>('SMTP_PASS'),
      },
    });
  }

  // --------------------------------------------------
  // COMMON EMAIL SENDER
  // --------------------------------------------------

  private async sendEmail(
    email: string,
    subject: string,
    text: string,
    html: string,
  ) {
    try {
      await this.transporter.sendMail({
        from: this.fromEmail,
        to: email,
        subject,
        text,
        html,
      });
    } catch {
      throw new InternalServerErrorException(
        'Unable to send verification email. Please try again.',
      );
    }
  }

  // --------------------------------------------------
  // LOGIN TWO-FACTOR AUTHENTICATION OTP
  // --------------------------------------------------

  async sendOtp(email: string, code: string) {
    const subject =
      'NFC PLATFORM - Security Verification Code';

    const text = `
Your NFC PLATFORM verification code is:

${code}

This code expires in 5 minutes.

If you did not request this code, please ignore this email.
`;

    const html = `
      <div style="
        font-family: Arial, sans-serif;
        max-width: 500px;
        margin: auto;
        padding: 25px;
        background: #101827;
        color: white;
        border-radius: 12px;
      ">
        <h2 style="color: #ffffff;">
          NFC PLATFORM
        </h2>

        <p>Your security verification code is:</p>

        <h1 style="
          letter-spacing: 8px;
          color: #3b82f6;
          font-size: 32px;
        ">
          ${code}
        </h1>

        <p>This code expires in 5 minutes.</p>

        <p style="color: #9ca3af; font-size: 13px;">
          If you did not request this code,
          please ignore this email.
        </p>
      </div>
    `;

    await this.sendEmail(
      email,
      subject,
      text,
      html,
    );
  }

  // --------------------------------------------------
  // FORGOT PASSWORD OTP
  // --------------------------------------------------

  async sendPasswordResetOtp(
    email: string,
    code: string,
  ) {
    const subject =
      'NFC PLATFORM - Password Reset Verification';

    const text = `
You requested to reset your NFC PLATFORM account password.

Your six-digit password reset verification code is:

${code}

This code expires in 5 minutes.

If you did not request a password reset,
please ignore this email.

For security reasons, do not share this code with anyone.
`;

    const html = `
      <div style="
        font-family: Arial, sans-serif;
        max-width: 500px;
        margin: auto;
        padding: 30px;
        background: #101827;
        color: white;
        border-radius: 12px;
      ">

        <h2 style="
          color: #ffffff;
          margin-bottom: 25px;
        ">
          NFC PLATFORM
        </h2>

        <h3 style="color: #e5e7eb;">
          Password Reset Request
        </h3>

        <p style="
          color: #cbd5e1;
          line-height: 1.6;
        ">
          You requested to reset your NFC PLATFORM
          account password.
        </p>

        <p style="color: #cbd5e1;">
          Your verification code is:
        </p>

        <div style="
          background: #0b1220;
          padding: 20px;
          text-align: center;
          border-radius: 10px;
          margin: 20px 0;
        ">
          <h1 style="
            letter-spacing: 10px;
            color: #3b82f6;
            font-size: 34px;
            margin: 0;
          ">
            ${code}
          </h1>
        </div>

        <p style="color: #cbd5e1;">
          This verification code expires in
          <strong>5 minutes</strong>.
        </p>

        <p style="
          color: #f87171;
          font-size: 13px;
          margin-top: 25px;
        ">
          Never share this verification code
          with anyone.
        </p>

        <p style="
          color: #9ca3af;
          font-size: 13px;
        ">
          If you did not request a password reset,
          please ignore this email.
        </p>

        <hr style="
          border: 0;
          border-top: 1px solid #374151;
          margin: 25px 0;
        ">

        <p style="
          color: #6b7280;
          font-size: 11px;
          text-align: center;
        ">
          NFC PLATFORM - Secure Digital Business Identity
        </p>

      </div>
    `;

    await this.sendEmail(
      email,
      subject,
      text,
      html,
    );
  }
}
