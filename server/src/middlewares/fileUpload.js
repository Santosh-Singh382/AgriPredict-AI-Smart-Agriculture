import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const IMAGE_DIR = path.join(__dirname, '../../public/uploads/crop-images');
fs.mkdirSync(IMAGE_DIR, { recursive: true });

const imageStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, IMAGE_DIR),
  filename: (req, file, cb) => {
    const extension = path.extname(file.originalname);
    const base = path
      .basename(file.originalname, extension)
      .replace(/[^a-zA-Z0-9-_]/g, '-')
      .toLowerCase();
    cb(null, `${Date.now()}-${base}${extension}`);
  },
});

const imageFilter = (req, file, cb) => {
  if (file.mimetype.startsWith('image/')) {
    return cb(null, true);
  }
  cb(new AppError('Only image files are allowed (JPEG, PNG, GIF, WEBP).', 400), false);
};

const csvFilter = (req, file, cb) => {
  const extension = path.extname(file.originalname).toLowerCase();
  const isCsv =
    file.mimetype === 'text/csv' ||
    file.mimetype === 'application/vnd.ms-excel' ||
    extension === '.csv';
  if (isCsv) {
    return cb(null, true);
  }
  cb(new AppError('Only CSV files are allowed.', 400), false);
};

export const uploadCropImage = multer({
  storage: imageStorage,
  fileFilter: imageFilter,
  limits: { fileSize: 5 * 1024 * 1024 },
}).single('image');

const CSV_TMP_DIR = path.join(__dirname, '../../tmp/csv-uploads');
fs.mkdirSync(CSV_TMP_DIR, { recursive: true });

const csvStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, CSV_TMP_DIR),
  filename: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase() || '.csv';
    cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${extension}`);
  },
});

export const uploadCsv = multer({
  storage: csvStorage,
  fileFilter: csvFilter,
  limits: { fileSize: env.csv.maxFileSizeMb * 1024 * 1024 },
}).single('file');
