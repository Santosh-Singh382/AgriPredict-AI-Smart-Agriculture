import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

export const ROLES = {
  FARMER: 'farmer',
  BUYER: 'buyer',
  ADMIN: 'admin',
};

export const GENDERS = ['', 'male', 'female', 'other'];

export const LANGUAGES = [
  'English',
  'Hindi',
  'Marathi',
  'Punjabi',
  'Gujarati',
  'Bengali',
  'Tamil',
  'Telugu',
  'Kannada',
  'Malayalam',
  'Odia',
  'Assamese',
  'Other',
];

export const SOIL_TYPES = [
  '',
  'Alluvial',
  'Black',
  'Red',
  'Laterite',
  'Arid',
  'Saline',
  'Peaty',
  'Forest',
  'Mixed',
  'Other',
];

export const IRRIGATION_TYPES = [
  '',
  'Rainfed',
  'Canal',
  'Well / Borewell',
  'Drip',
  'Sprinkler',
  'Tank',
  'Other',
];

export const LAND_UNITS = ['Acres', 'Hectares', 'Guntha', 'Bigha', 'Kanal', 'Are', 'Square Metres'];

const farmerProfileSchema = new mongoose.Schema(
  {
    landArea: { type: Number, min: 0, default: 0 },
    landUnit: { type: String, enum: LAND_UNITS, default: 'Acres' },
    soilType: { type: String, enum: SOIL_TYPES, default: '' },
    irrigationType: { type: String, enum: IRRIGATION_TYPES, default: '' },
    farmingExperience: { type: Number, min: 0, max: 100, default: 0 },
    primaryCrop: { type: String, trim: true, default: '' },
    secondaryCrop: { type: String, trim: true, default: '' },
    farmLatitude: { type: Number, min: -90, max: 90, default: null },
    farmLongitude: { type: Number, min: -180, max: 180, default: null },
  },
  { _id: false }
);

const buyerProfileSchema = new mongoose.Schema(
  {
    companyName: { type: String, trim: true, maxlength: 120, default: '' },
    gstNumber: {
      type: String,
      trim: true,
      uppercase: true,
      match: [/^[0-9A-Z]{15}$/, 'Please provide a valid 15-character GST number'],
      default: '',
    },
    businessType: { type: String, trim: true, maxlength: 80, default: '' },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [3, 'Full name must be at least 3 characters'],
      maxlength: [80, 'Full name cannot exceed 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
      index: true,
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
      match: [/^\+?[1-9]\d{9,14}$/, 'Please provide a valid phone number'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [8, 'Password must be at least 8 characters'],
      select: false,
    },
    role: {
      type: String,
      enum: {
        values: [ROLES.FARMER, ROLES.BUYER, ROLES.ADMIN],
        message: 'Role must be either farmer, buyer or admin',
      },
      default: ROLES.FARMER,
    },
    profileImage: {
      type: String,
      default: '',
    },
    profileImageProvider: {
      type: String,
      enum: { values: ['local', 'cloudinary'], message: 'Unknown image provider' },
      default: 'local',
    },
    profileImagePublicId: {
      type: String,
      default: '',
    },
    gender: {
      type: String,
      enum: {
        values: GENDERS,
        message: 'Gender must be male, female or other',
      },
      default: '',
    },
    dob: { type: Date, default: null },
    address: { type: String, trim: true, maxlength: 200, default: '' },
    state: { type: String, trim: true, default: '' },
    district: { type: String, trim: true, default: '' },
    village: { type: String, trim: true, default: '' },
    pincode: {
      type: String,
      trim: true,
      match: [/^\d{6}$/, 'Please provide a valid 6-digit pincode'],
      default: '',
    },
    language: { type: String, enum: LANGUAGES, default: 'English' },
    farmerProfile: { type: farmerProfileSchema, default: () => ({}) },
    buyerProfile: { type: buyerProfileSchema, default: () => ({}) },
    isVerified: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    emailVerificationToken: String,
    emailVerificationExpiresAt: Date,
    resetPasswordToken: String,
    resetPasswordExpiresAt: Date,
    refreshTokenHash: String,
    refreshTokenExpiresAt: Date,
  },
  {
    timestamps: true,
  }
);

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.comparePassword = function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.createEmailVerificationToken = function () {
  const token = crypto.randomBytes(32).toString('hex');
  this.emailVerificationToken = crypto
    .createHash('sha256')
    .update(token)
    .digest('hex');
  this.emailVerificationExpiresAt = Date.now() + 24 * 60 * 60 * 1000;
  return token;
};

userSchema.methods.createPasswordResetToken = function () {
  const token = crypto.randomBytes(32).toString('hex');
  this.resetPasswordToken = crypto
    .createHash('sha256')
    .update(token)
    .digest('hex');
  this.resetPasswordExpiresAt = Date.now() + 30 * 60 * 1000;
  return token;
};

userSchema.methods.setRefreshToken = function (refreshToken, expiresAt) {
  this.refreshTokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
  this.refreshTokenExpiresAt = expiresAt;
};

userSchema.methods.clearRefreshToken = function () {
  this.refreshTokenHash = undefined;
  this.refreshTokenExpiresAt = undefined;
};

const User = mongoose.model('User', userSchema);

export default User;
