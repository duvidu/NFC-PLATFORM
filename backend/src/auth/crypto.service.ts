
import {
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';
import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from 'crypto';

@Injectable()
export class CryptoService {
  private readonly key: Buffer;

  constructor(config: ConfigService) {
    const key = config.getOrThrow<string>('MFA_ENCRYPTION_KEY');

    if (!/^[a-fA-F0-9]{64}$/.test(key)) {
      throw new InternalServerErrorException(
        'MFA_ENCRYPTION_KEY must be 64 hexadecimal characters',
      );
    }

    this.key = Buffer.from(key, 'hex');
  }

  encrypt(value: string): string {
    const iv = randomBytes(12);

    const cipher = createCipheriv(
      'aes-256-gcm',
      this.key,
      iv,
    );

    const encrypted = Buffer.concat([
      cipher.update(value, 'utf8'),
      cipher.final(),
    ]);

    const tag = cipher.getAuthTag();

    return [
      iv.toString('hex'),
      tag.toString('hex'),
      encrypted.toString('hex'),
    ].join(':');
  }

  decrypt(value: string): string {
    try {
      const [ivHex, tagHex, encryptedHex] = value.split(':');

      if (!ivHex || !tagHex || !encryptedHex) {
        throw new Error('Invalid encrypted value');
      }

      const decipher = createDecipheriv(
        'aes-256-gcm',
        this.key,
        Buffer.from(ivHex, 'hex'),
      );

      decipher.setAuthTag(Buffer.from(tagHex, 'hex'));

      return Buffer.concat([
        decipher.update(Buffer.from(encryptedHex, 'hex')),
        decipher.final(),
      ]).toString('utf8');

    } catch {
      throw new InternalServerErrorException(
        'Unable to decrypt authenticator secret',
      );
    }
  }
}
