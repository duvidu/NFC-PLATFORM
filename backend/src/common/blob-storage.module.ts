
import { Module } from '@nestjs/common';
import { BlobStorageService } from './blob-storage.js';

@Module({
  providers: [BlobStorageService],
  exports: [BlobStorageService],
})
export class BlobStorageModule {}
