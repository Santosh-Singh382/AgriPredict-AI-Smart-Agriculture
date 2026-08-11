import path from 'path';
import fs from 'fs/promises';
import { fileURLToPath } from 'url';
import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env.js';
import { AppError } from './AppError.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const UPLOADS_ROOT = path.join(__dirname, '../../public/uploads');

export const isCloudinaryConfigured = Boolean(
  env.cloudinary.cloudName && env.cloudinary.apiKey && env.cloudinary.apiSecret
);

if (isCloudinaryConfigured) {
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
    secure: true,
  });
}

export async function uploadImage(file, { folder = env.cloudinary.folder, subfolder = '', transformation = [] } = {}) {
  if (!file) {
    throw new AppError('Please provide an image.', 400);
  }

  if (isCloudinaryConfigured) {
    try {
      const result = await cloudinary.uploader.upload(file.path, {
        folder,
        resource_type: 'image',
        overwrite: true,
        transformation,
      });
      return { url: result.secure_url, publicId: result.public_id, provider: 'cloudinary' };
    } catch (error) {
      throw new AppError('Failed to upload image. Please try again.', 500);
    }
  }

  return {
    url: `/uploads/${subfolder}/${file.filename}`,
    publicId: '',
    provider: 'local',
  };
}

export async function uploadAvatar(file) {
  return uploadImage(file, {
    folder: env.cloudinary.folder,
    subfolder: 'profile-images',
    transformation: [{ width: 512, height: 512, crop: 'limit', quality: 'auto' }],
  });
}

export async function uploadCropImage(file) {
  return uploadImage(file, {
    folder: `${env.cloudinary.folder.replace(/\/?$/, '')}/crops`,
    subfolder: 'crop-images',
    transformation: [{ width: 800, height: 600, crop: 'limit', quality: 'auto' }],
  });
}

export async function deleteImage(relativePathOrUrl, provider, publicId = '', subfolder = '') {
  if (!relativePathOrUrl) return;

  if (provider === 'cloudinary' || relativePathOrUrl.startsWith('http')) {
    if (!isCloudinaryConfigured) return;
    const resolvedPublicId = publicId || decodePathToPublicId(relativePathOrUrl);
    if (resolvedPublicId) {
      await cloudinary.uploader.destroy(resolvedPublicId).catch(() => {});
    }
    return;
  }

  const basePath = subfolder ? path.join(UPLOADS_ROOT, subfolder) : UPLOADS_ROOT;
  const filePath = path.join(basePath, path.basename(relativePathOrUrl));
  await fs.unlink(filePath).catch(() => {});
}

export const deleteAvatar = (relativePathOrUrl, provider, publicId = '') =>
  deleteImage(relativePathOrUrl, provider, publicId, 'profile-images');

export const deleteCropImage = (relativePathOrUrl, provider, publicId = '') =>
  deleteImage(relativePathOrUrl, provider, publicId, 'crop-images');

function decodePathToPublicId(url) {
  try {
    const parsed = new URL(url);
    const uploadIdx = parsed.pathname.indexOf('/upload/');
    const relative = uploadIdx === -1 ? parsed.pathname : parsed.pathname.slice(uploadIdx + 8);
    const segments = relative.split('/').filter(Boolean).filter((segment) => !/^v\d+$/.test(segment));
    return segments.join('/').replace(/\.\w+$/, '');
  } catch {
    return '';
  }
}

export function localUploadPath(subfolder, filename) {
  return path.join(UPLOADS_ROOT, subfolder, filename);
}

export default { uploadImage, uploadAvatar, uploadCropImage, deleteImage, deleteAvatar, deleteCropImage, isCloudinaryConfigured };
