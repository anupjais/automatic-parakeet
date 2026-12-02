import {
  Injectable,
  InternalServerErrorException,
  Logger,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary } from 'cloudinary';
import { fileTypeFromBuffer } from 'file-type';

const ALLOWED_IMAGE_TYPES = {
  'image/jpeg': ['jpg', 'jpeg'],
  'image/png': ['png'],
  'image/webp': ['webp'],
  'image/avif': ['avif'],
  'image/gif': ['gif'],
  'image/tiff': ['tif', 'tiff'],
} as const;

@Injectable()
export class UploadsService {
  private readonly logger = new Logger(UploadsService.name);

  constructor(private readonly configService: ConfigService) {
    cloudinary.config({
      cloud_name: this.configService.getOrThrow<string>(
        'CLOUDINARY_CLOUD_NAME',
      ),
      api_key: this.configService.getOrThrow<string>('CLOUDINARY_API_KEY'),
      api_secret: this.configService.getOrThrow<string>(
        'CLOUDINARY_API_SECRET',
      ),
      secure: true,
    });
  }

  async uploadImage(file: Express.Multer.File) {
    if (!file?.buffer?.length) {
      throw new BadRequestException('Image file is required.');
    }

    const detectedType = await fileTypeFromBuffer(file.buffer);

    if (!detectedType || !(detectedType.mime in ALLOWED_IMAGE_TYPES)) {
      throw new BadRequestException(
        'Unsupported image format. Allowed formats: JPEG, PNG, WebP, AVIF, GIF and TIFF.',
      );
    }

    const detectedMime = detectedType.mime as keyof typeof ALLOWED_IMAGE_TYPES;

    if (file.mimetype !== detectedMime) {
      throw new BadRequestException(
        'File content does not match its declared MIME type.',
      );
    }

    try {
      const result = await new Promise<{
        secure_url: string;
        public_id: string;
        format: string;
        bytes: number;
      }>((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
          {
            folder: 'automatic-parakeet/products',
            resource_type: 'image',
            allowed_formats: [
              ...new Set(Object.values(ALLOWED_IMAGE_TYPES).flat()),
            ],
          },
          (error, uploadResult) => {
            if (error || !uploadResult) {
              reject(error ?? new Error('Cloudinary upload failed'));
              return;
            }

            resolve({
              secure_url: uploadResult.secure_url,
              public_id: uploadResult.public_id,
              format: uploadResult.format,
              bytes: uploadResult.bytes,
            });
          },
        );

        uploadStream.end(file.buffer);
      });

      return {
        imageUrl: result.secure_url,
        publicId: result.public_id,
        format: result.format,
        size: result.bytes,
      };
    } catch (error) {
      this.logger.error(
        'Cloudinary image upload failed',
        error instanceof Error ? error.stack : undefined,
      );

      throw new InternalServerErrorException(
        'Unable to upload image. Please try again.',
      );
    }
  }

  async deleteImage(publicId: string): Promise<void> {
    try {
      const result = await cloudinary.uploader.destroy(publicId, {
        resource_type: 'image',
        invalidate: true,
      });

      if (result.result !== 'ok' && result.result !== 'not found') {
        throw new Error(`Cloudinary deletion failed: ${result.result}`);
      }
    } catch (error) {
      this.logger.error(
        `Failed to delete Cloudinary image: ${publicId}`,
        error instanceof Error ? error.stack : undefined,
      );

      throw new InternalServerErrorException(
        'Unable to delete image from Cloudinary.',
      );
    }
  }
}
