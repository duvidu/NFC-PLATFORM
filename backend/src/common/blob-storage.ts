
import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { put } from '@vercel/blob';
import { randomUUID } from 'crypto';

const ALLOWED_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

@Injectable()
export class BlobStorageService {
  async uploadImage(
    file: Express.Multer.File,
    folder: 'profiles' | 'covers',
  ): Promise<string> {
    if (!file || !file.buffer) {
      throw new InternalServerErrorException(
        'Image file is missing from memory storage',
      );
    }

    const extension = ALLOWED_TYPES[file.mimetype];

    if (!extension) {
      throw new InternalServerErrorException(
        'Unsupported image format',
      );
    }

    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      throw new InternalServerErrorException(
        'BLOB_READ_WRITE_TOKEN environment variable is missing',
      );
    }

    try {
      const filename = `${folder}/${randomUUID()}.${extension}`;

      const blob = await put(filename, file.buffer, {
        access: 'public',
        contentType: file.mimetype,
        token: process.env.BLOB_READ_WRITE_TOKEN,
      });

      return blob.url;
    } catch (error) {
      console.error('Vercel Blob upload failed:', error);

      throw new InternalServerErrorException(
        'Failed to upload image to cloud storage',
      );
    }
  }
}
