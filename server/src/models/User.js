const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const UserSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, required: true },
    password: { type: String, required: true },
    role: {
      type: String,
      enum: ['Super Admin', 'Admin', 'Manager', 'Support Staff', 'Agent', 'Regular User'],
      default: 'Regular User',
    },
    status: {
      type: String,
      enum: ['Active', 'Suspended', 'Pending Verification'],
      default: 'Active',
    },
    isEmailVerified: { type: Boolean, default: false },
    emailVerificationCode: { type: String, default: null },
    emailVerificationExpires: { type: Date, default: null },
    passwordResetToken: { type: String, default: null },
    passwordResetExpires: { type: Date, default: null },
    walletFrozen: { type: Boolean, default: false },
    twoFactorEnabled: { type: Boolean, default: false },
    adminOtpHash: { type: String, default: null },
    adminOtpExpires: { type: Date, default: null },
    adminOtpAttempts: { type: Number, default: 0 },
    tokenVersion: { type: Number, default: 0 },
    lastLoginIp: { type: String, default: '127.0.0.1' },
    lastLoginAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

UserSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

UserSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', UserSchema);
