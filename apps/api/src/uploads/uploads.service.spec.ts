import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

const mocks = vi.hoisted(() => ({
  cloudinaryConfig: vi.fn(),
  uploadStream: vi.fn(),
  destroy: vi.fn(),
  fileTypeFromBuffer: vi.fn(),
}));

vi.mock('cloudinary', () => ({
  v2: {
    config: mocks.cloudinaryConfig,
    uploader: {
      upload_stream: mocks.uploadStream,
      destroy: mocks.destroy,
    },
  },
}));

vi.mock('file-type', () => ({
  fileTypeFromBuffer: mocks.fileTypeFromBuffer,
}));

import { UploadsService } from './uploads.service.js';

describe('UploadsService', () => {
  let service: UploadsService;

  const configMock = {
    getOrThrow: vi.fn((key: string) => {
      const values: Record<string, string> = {
        CLOUDINARY_CLOUD_NAME: 'test-cloud',
        CLOUDINARY_API_KEY: 'test-api-key',
        CLOUDINARY_API_SECRET: 'test-api-secret',
      };

      return values[key];
    }),
  };

  const file = {
    buffer: Buffer.from('test-image'),
    mimetype: 'image/png',
    originalname: 'product.png',
    size: 10,
  } as Express.Multer.File;

  beforeEach(() => {
    vi.clearAllMocks();

    service = new UploadsService(configMock as unknown as ConfigService);
  });

  describe('constructor', () => {
    it('should configure Cloudinary securely', () => {
      expect(mocks.cloudinaryConfig).toHaveBeenCalledWith({
        cloud_name: 'test-cloud',
        api_key: 'test-api-key',
        api_secret: 'test-api-secret',
        secure: true,
      });
    });
  });

  describe('uploadImage', () => {
    it('should reject a missing file', async () => {
      await expect(
        service.uploadImage(undefined as unknown as Express.Multer.File),
      ).rejects.toThrow(BadRequestException);

      expect(mocks.fileTypeFromBuffer).not.toHaveBeenCalled();
    });

    it('should reject an empty file buffer', async () => {
      await expect(
        service.uploadImage({
          ...file,
          buffer: Buffer.alloc(0),
        }),
      ).rejects.toThrow('Image file is required.');
    });

    it('should reject unsupported image formats', async () => {
      mocks.fileTypeFromBuffer.mockResolvedValue({
        mime: 'application/pdf',
        ext: 'pdf',
      });

      await expect(service.uploadImage(file)).rejects.toThrow(
        'Unsupported image format',
      );

      expect(mocks.uploadStream).not.toHaveBeenCalled();
    });

    it('should reject content with a mismatched MIME type', async () => {
      mocks.fileTypeFromBuffer.mockResolvedValue({
        mime: 'image/jpeg',
        ext: 'jpg',
      });

      await expect(service.uploadImage(file)).rejects.toThrow(
        'File content does not match its declared MIME type.',
      );

      expect(mocks.uploadStream).not.toHaveBeenCalled();
    });

    it('should upload a valid image successfully', async () => {
      mocks.fileTypeFromBuffer.mockResolvedValue({
        mime: 'image/png',
        ext: 'png',
      });

      mocks.uploadStream.mockImplementation((_options, callback) => ({
        end: vi.fn(() => {
          callback(null, {
            secure_url: 'https://example.com/image.png',
            public_id: 'products/test-image',
            format: 'png',
            bytes: 1024,
          });
        }),
      }));

      await expect(service.uploadImage(file)).resolves.toEqual({
        imageUrl: 'https://example.com/image.png',
        publicId: 'products/test-image',
        format: 'png',
        size: 1024,
      });

      expect(mocks.uploadStream).toHaveBeenCalledTimes(1);
    });

    it('should convert Cloudinary upload errors into internal server errors', async () => {
      mocks.fileTypeFromBuffer.mockResolvedValue({
        mime: 'image/png',
        ext: 'png',
      });

      mocks.uploadStream.mockImplementation((_options, callback) => ({
        end: vi.fn(() => {
          callback(new Error('Cloudinary unavailable'), undefined);
        }),
      }));

      await expect(service.uploadImage(file)).rejects.toThrow(
        InternalServerErrorException,
      );
    });

    it('should reject when Cloudinary returns no upload result', async () => {
      mocks.fileTypeFromBuffer.mockResolvedValue({
        mime: 'image/png',
        ext: 'png',
      });

      mocks.uploadStream.mockImplementation((_options, callback) => ({
        end: vi.fn(() => {
          callback(null, undefined);
        }),
      }));

      await expect(service.uploadImage(file)).rejects.toThrow(
        InternalServerErrorException,
      );
    });
  });

  describe('deleteImage', () => {
    it('should delete an image successfully', async () => {
      mocks.destroy.mockResolvedValue({ result: 'ok' });

      await expect(
        service.deleteImage('products/test-image'),
      ).resolves.toBeUndefined();

      expect(mocks.destroy).toHaveBeenCalledWith('products/test-image', {
        resource_type: 'image',
        invalidate: true,
      });
    });

    it('should treat an already missing image as successfully deleted', async () => {
      mocks.destroy.mockResolvedValue({ result: 'not found' });

      await expect(
        service.deleteImage('products/missing-image'),
      ).resolves.toBeUndefined();
    });

    it('should reject unexpected Cloudinary deletion results', async () => {
      mocks.destroy.mockResolvedValue({ result: 'error' });

      await expect(service.deleteImage('products/test-image')).rejects.toThrow(
        InternalServerErrorException,
      );
    });

    it('should convert Cloudinary deletion failures into internal server errors', async () => {
      mocks.destroy.mockRejectedValue(new Error('Cloudinary unavailable'));

      await expect(service.deleteImage('products/test-image')).rejects.toThrow(
        InternalServerErrorException,
      );
    });
  });
});
