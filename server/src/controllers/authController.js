const User = require('../models/User');
const Wallet = require('../models/Wallet');
const AuditLog = require('../models/AuditLog');
const { generateAccessToken } = require('../utils/jwt');
const crypto = require('crypto');
const emailService = require('../services/emailService');

// @desc    Register new user
// @route   POST /api/auth/register
exports.register = async (req, res, next) => {
  try {
    const { name, email, phone, password } = req.body;
    const { formatPhoneForArkesel } = require('../utils/phoneFormatter');

    const cleanEmail = (email || '').toLowerCase().trim();
    const rawPhone = (phone || '').trim();
    const cleanPhone = formatPhoneForArkesel(rawPhone);
    const digitsOnly = rawPhone.replace(/[^0-9]/g, '');

    // 1. Check duplicate Email
    const existingEmail = await User.findOne({ email: cleanEmail });
    if (existingEmail) {
      return res.status(400).json({ success: false, message: 'An account with this email address already exists.' });
    }

    // 2. Check duplicate Phone Number across formats (e.g. 0241112233, 233241112233, +233241112233)
    if (rawPhone) {
      const phoneQueries = [{ phone: rawPhone }];
      if (cleanPhone) phoneQueries.push({ phone: cleanPhone });
      if (digitsOnly) phoneQueries.push({ phone: digitsOnly });

      const existingPhone = await User.findOne({ $or: phoneQueries });
      if (existingPhone) {
        return res.status(400).json({
          success: false,
          message: 'An account with this phone number already exists. Please Sign In instead.',
        });
      }
    }

    const user = await User.create({
      name,
      email: email.toLowerCase(),
      phone,
      password,
      role: 'Regular User',
      status: 'Pending Verification',
    });

    const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();
    user.emailVerificationCode = verificationCode;
    user.emailVerificationExpires = new Date(Date.now() + 15 * 60 * 1000); // 15 mins
    await user.save();

    // Check system setting for OTP delivery channel ('EMAIL', 'SMS', or 'BOTH')
    const SystemSetting = require('../models/SystemSetting');
    let otpSettingDoc = null;
    try {
      otpSettingDoc = await SystemSetting.findOne({ key: 'OTP_DELIVERY_METHOD' });
    } catch (e) {
      // Fallback if DB lookup fails
    }
    const otpMethod = otpSettingDoc?.value || 'EMAIL'; // Default to EMAIL (saves SMS costs)

    // 1. Deliver via Email if EMAIL or BOTH
    if (otpMethod === 'EMAIL' || otpMethod === 'BOTH') {
      try {
        await emailService.sendVerificationEmail(user.email, user.name, verificationCode);
      } catch(err) {
        console.error('Failed to send verification email:', err);
      }
    }

    // 2. Deliver via SMS if SMS or BOTH
    if (otpMethod === 'SMS' || otpMethod === 'BOTH') {
      try {
        if (user.phone) {
          const multiSmsService = require('../services/multiSmsService');
          await multiSmsService.sendMultiSms({
            senderId: 'FASREACH',
            recipientPhone: user.phone,
            content: `Your FasReach verification code is ${verificationCode}. Valid for 15 minutes.`,
          });
        }
      } catch (smsErr) {
        console.error('Failed to send verification SMS:', smsErr);
      }
    }

    // Create Initial Wallet with 10 free SMS units
    const wallet = await Wallet.create({
      userId: user._id,
      balance: 0.0,
      smsCredit: 10,
    });

    const token = generateAccessToken({ id: user._id, role: user.role });

    await AuditLog.create({
      userId: user._id,
      action: 'USER_REGISTERED',
      details: `New account registered for ${user.email}`,
    });

    let regMessage = 'Registration successful. Verification code sent to your email.';
    if (otpMethod === 'SMS') {
      regMessage = 'Registration successful. Verification code sent to your phone via SMS.';
    } else if (otpMethod === 'BOTH') {
      regMessage = 'Registration successful. Verification code sent to your email and phone.';
    }

    res.status(201).json({
      success: true,
      message: regMessage,
      data: {
        token,
        user: { id: user._id, name: user.name, email: user.email, role: user.role, isEmailVerified: user.isEmailVerified },
        wallet,
        otpMethod,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Login user
// @route   POST /api/auth/login
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Please provide email/phone and password.' });
    }

    const cleanInput = String(email).trim().toLowerCase();
    const rawInput = String(email).trim();
    const { formatPhoneForArkesel } = require('../utils/phoneFormatter');
    const formattedPhone = formatPhoneForArkesel(rawInput);
    const digitsOnly = rawInput.replace(/[^0-9]/g, '');

    const userQueries = [
      { email: cleanInput },
      { phone: rawInput },
    ];
    if (formattedPhone) userQueries.push({ phone: formattedPhone });
    if (digitsOnly) userQueries.push({ phone: digitsOnly });

    const user = await User.findOne({ $or: userQueries });
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid credentials. Check your email/phone and password.' });
    }

    const isMatch = await user.matchPassword(String(password).trim());
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid credentials. Check your email/phone and password.' });
    }

    if (user.status === 'Suspended') {
      return res.status(403).json({ success: false, message: 'Your account has been suspended' });
    }

    if (!user.isEmailVerified && !['Super Admin', 'Admin'].includes(user.role)) {
      const token = generateAccessToken({ id: user._id, role: user.role });
      return res.status(200).json({ 
        success: true, 
        needsVerification: true, 
        message: 'Please verify your email address',
        data: {
          token,
          user: { id: user._id, name: user.name, email: user.email, role: user.role, isEmailVerified: user.isEmailVerified }
        }
      });
    }

    const clientIp = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip || '127.0.0.1';

    // Admin / Super Admin 2FA Gate (prefers ADMIN_OTP_EMAIL on Render, falls back to ADMIN_OTP_PHONE)
    const isAdminRole = ['Super Admin', 'Admin'].includes(user.role);
    const adminOtpEmail = (process.env.ADMIN_OTP_EMAIL || '').trim();
    const adminOtpPhone = (process.env.ADMIN_OTP_PHONE || '').trim();
    const userAgent = String(req.headers['user-agent'] || 'Unknown device').slice(0, 120);

    if (isAdminRole && (adminOtpEmail || adminOtpPhone)) {
      const otpCode = crypto.randomInt(100000, 1000000).toString();
      const otpHash = crypto.createHash('sha256').update(otpCode).digest('hex');

      user.adminOtpHash = otpHash;
      user.adminOtpExpires = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes
      user.adminOtpAttempts = 0;
      await user.save();

      let otpChannel = 'email';
      let maskedTarget = '';

      if (adminOtpEmail) {
        try {
          await emailService.sendAdminOtpEmail(adminOtpEmail, otpCode, { ip: clientIp, userAgent });
        } catch (emailErr) {
          console.error('[Admin 2FA Email Error]', emailErr.message);
          return res.status(500).json({
            success: false,
            message: 'Failed to send Admin verification email. Please try again.',
          });
        }
        const [localPart, domainPart] = adminOtpEmail.split('@');
        const visibleLocal = localPart.length > 2 ? localPart.slice(0, 2) : localPart.slice(0, 1);
        maskedTarget = domainPart ? `${visibleLocal}***@${domainPart}` : '***';
        otpChannel = 'email';
      } else {
        const multiSmsService = require('../services/multiSmsService');
        const smsRes = await multiSmsService.sendMultiSms({
          senderId: 'FASREACH',
          recipientPhone: adminOtpPhone,
          content: `FasReach Admin Login Code: ${otpCode}. Valid for 5 minutes. If you did not try to sign in, change your password immediately.`,
        });
        if (!smsRes || smsRes.success === false) {
          return res.status(500).json({
            success: false,
            message: 'Failed to send Admin verification SMS. Please try again.',
          });
        }
        maskedTarget = adminOtpPhone.length > 4
          ? `${'*'.repeat(Math.max(4, adminOtpPhone.length - 4))}${adminOtpPhone.slice(-4)}`
          : '****';
        otpChannel = 'sms';
      }

      const tempToken = generateAccessToken({
        id: user._id,
        role: user.role,
        purpose: 'admin_2fa',
      });

      await AuditLog.create({
        userId: user._id,
        action: 'ADMIN_OTP_SENT',
        details: `Admin 2FA ${otpChannel.toUpperCase()} code sent to ${maskedTarget} (IP: ${clientIp}, UA: ${userAgent})`,
      });

      return res.status(200).json({
        success: true,
        requiresAdminOtp: true,
        message: `Verification code sent via ${otpChannel === 'email' ? 'email' : 'SMS'} to ${maskedTarget}.`,
        data: {
          tempToken,
          maskedPhone: maskedTarget,
          maskedTarget,
          otpChannel,
        },
      });
    } else if (isAdminRole) {
      console.warn('[Security Warning] Neither ADMIN_OTP_EMAIL nor ADMIN_OTP_PHONE is set — Admin 2FA is currently bypassed.');
    }

    user.lastLoginIp = clientIp;
    user.lastLoginAt = new Date();
    await user.save();

    let wallet = await Wallet.findOne({ userId: user._id });
    if (!wallet) {
      wallet = await Wallet.create({ userId: user._id, balance: 0.0, smsCredit: 10 });
    }

    const token = generateAccessToken({ id: user._id, role: user.role, tv: user.tokenVersion || 0 });

    await AuditLog.create({
      userId: user._id,
      action: 'USER_LOGIN',
      details: `User logged in from ${clientIp}`,
    });

    res.status(200).json({
      success: true,
      data: {
        token,
        user: { id: user._id, name: user.name, email: user.email, role: user.role },
        wallet,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Verify Admin SMS OTP and issue real session token
// @route   POST /api/auth/verify-admin-otp
exports.verifyAdminOtp = async (req, res, next) => {
  try {
    const { tempToken, code } = req.body;
    const cleanCode = String(code || '').trim();

    if (!tempToken || !cleanCode) {
      return res.status(400).json({ success: false, message: 'Verification token and 6-digit code are required.' });
    }

    const { verifyAccessToken } = require('../utils/jwt');
    let decoded;
    try {
      decoded = verifyAccessToken(tempToken);
    } catch (err) {
      return res.status(401).json({ success: false, message: 'Login session expired. Please sign in again.' });
    }

    if (decoded.purpose !== 'admin_2fa') {
      return res.status(401).json({ success: false, message: 'Invalid verification token.' });
    }

    const user = await User.findById(decoded.id);
    if (!user || !['Super Admin', 'Admin'].includes(user.role)) {
      return res.status(403).json({ success: false, message: 'Unauthorized admin verification.' });
    }

    if (!user.adminOtpHash || !user.adminOtpExpires || user.adminOtpExpires < new Date()) {
      user.adminOtpHash = null;
      user.adminOtpExpires = null;
      user.adminOtpAttempts = 0;
      await user.save();
      return res.status(400).json({ success: false, message: 'Verification code expired. Please sign in again to request a new code.' });
    }

    if ((user.adminOtpAttempts || 0) >= 5) {
      user.adminOtpHash = null;
      user.adminOtpExpires = null;
      user.adminOtpAttempts = 0;
      await user.save();
      return res.status(429).json({ success: false, message: 'Too many invalid attempts. Please sign in again.' });
    }

    const providedHash = crypto.createHash('sha256').update(cleanCode).digest('hex');
    const hashBufA = Buffer.from(providedHash, 'hex');
    const hashBufB = Buffer.from(user.adminOtpHash, 'hex');
    const isValid = hashBufA.length === hashBufB.length && crypto.timingSafeEqual(hashBufA, hashBufB);

    const clientIp = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip || '127.0.0.1';

    if (!isValid) {
      user.adminOtpAttempts = (user.adminOtpAttempts || 0) + 1;
      await user.save();
      await AuditLog.create({
        userId: user._id,
        action: 'ADMIN_OTP_FAILED',
        details: `Invalid Admin SMS OTP attempt (${user.adminOtpAttempts}/5) from IP ${clientIp}`,
      });
      return res.status(401).json({
        success: false,
        message: `Invalid verification code. ${Math.max(0, 5 - user.adminOtpAttempts)} attempt(s) remaining.`,
      });
    }

    // Success — clear OTP and issue full session token
    user.adminOtpHash = null;
    user.adminOtpExpires = null;
    user.adminOtpAttempts = 0;
    user.lastLoginIp = clientIp;
    user.lastLoginAt = new Date();
    await user.save();

    let wallet = await Wallet.findOne({ userId: user._id });
    if (!wallet) {
      wallet = await Wallet.create({ userId: user._id, balance: 0.0, smsCredit: 0 });
    }

    const token = generateAccessToken({ id: user._id, role: user.role, tv: user.tokenVersion || 0 });

    await AuditLog.create({
      userId: user._id,
      action: 'USER_LOGIN',
      details: `Admin logged in with SMS 2FA from ${clientIp}`,
    });

    res.status(200).json({
      success: true,
      data: {
        token,
        user: { id: user._id, name: user.name, email: user.email, role: user.role },
        wallet,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get Current Logged in User & Wallet
// @route   GET /api/auth/me
exports.getMe = async (req, res, next) => {
  try {
    const wallet = await Wallet.findOne({ userId: req.user._id });
    res.status(200).json({
      success: true,
      data: {
        user: req.user,
        wallet,
        isImpersonating: req.isImpersonating || false,
        impersonatorAdmin: req.impersonatorAdmin || null,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Verify email
// @route   POST /api/auth/verify-email
exports.verifyEmail = async (req, res, next) => {
  try {
    const { email, code } = req.body;
    
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (user.isEmailVerified) {
      return res.status(400).json({ success: false, message: 'Email is already verified' });
    }

    if (user.emailVerificationCode !== code || user.emailVerificationExpires < new Date()) {
      return res.status(400).json({ success: false, message: 'Invalid or expired verification code' });
    }

    user.isEmailVerified = true;
    user.emailVerificationCode = null;
    user.emailVerificationExpires = null;
    user.status = 'Active';
    await user.save();

    let wallet = await Wallet.findOne({ userId: user._id });
    if (!wallet) {
      wallet = await Wallet.create({ userId: user._id, balance: 0.0, smsCredit: 10 });
    }

    const token = generateAccessToken({ id: user._id, role: user.role });

    try {
      await emailService.sendWelcomeEmail(user.email, user.name);
    } catch(err) {
      console.error('Failed to send welcome email:', err);
    }

    res.status(200).json({
      success: true,
      message: 'Email successfully verified',
      data: {
        token,
        user: { id: user._id, name: user.name, email: user.email, role: user.role, isEmailVerified: true },
        wallet,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Resend verification code
// @route   POST /api/auth/resend-verification
exports.resendVerificationCode = async (req, res, next) => {
  try {
    const { email } = req.body;
    
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (user.isEmailVerified) {
      return res.status(400).json({ success: false, message: 'Email is already verified' });
    }

    const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();
    user.emailVerificationCode = verificationCode;
    user.emailVerificationExpires = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();

    // Check system setting for OTP delivery channel ('EMAIL', 'SMS', or 'BOTH')
    const SystemSetting = require('../models/SystemSetting');
    let otpSettingDoc = null;
    try {
      otpSettingDoc = await SystemSetting.findOne({ key: 'OTP_DELIVERY_METHOD' });
    } catch (e) {
      // Fallback if DB lookup fails
    }
    const otpMethod = otpSettingDoc?.value || 'EMAIL';

    // 1. Deliver via Email if EMAIL or BOTH
    if (otpMethod === 'EMAIL' || otpMethod === 'BOTH') {
      try {
        await emailService.sendVerificationEmail(user.email, user.name, verificationCode);
      } catch(err) {
        console.error('Failed to resend verification email:', err);
      }
    }

    // 2. Deliver via SMS if SMS or BOTH
    if (otpMethod === 'SMS' || otpMethod === 'BOTH') {
      try {
        if (user.phone) {
          const multiSmsService = require('../services/multiSmsService');
          await multiSmsService.sendMultiSms({
            senderId: 'FASREACH',
            recipientPhone: user.phone,
            content: `Your new FasReach verification code is ${verificationCode}. Valid for 15 minutes.`,
          });
        }
      } catch (smsErr) {
        console.error('Failed to resend verification SMS:', smsErr);
      }
    }

    let resendMessage = 'Verification code sent to your email!';
    if (otpMethod === 'SMS') {
      resendMessage = 'Verification code sent to your phone via SMS!';
    } else if (otpMethod === 'BOTH') {
      resendMessage = 'Verification code sent to your email and phone number!';
    }

    res.status(200).json({ success: true, message: resendMessage, data: { otpMethod } });
  } catch (error) {
    next(error);
  }
};

// @desc    Forgot password
// @route   POST /api/auth/forgot-password
exports.forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    user.passwordResetToken = resetToken;
    user.passwordResetExpires = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();

    const resetUrl = `${process.env.FRONTEND_URL || 'https://fasreach.com'}/reset-password/${resetToken}`;

    try {
      await emailService.sendPasswordResetEmail(user.email, user.name, resetToken, resetUrl);
    } catch(err) {
      console.error('Failed to send reset email:', err);
      return res.status(500).json({ success: false, message: 'Error sending email' });
    }

    res.status(200).json({ success: true, message: 'Password reset email sent' });
  } catch (error) {
    next(error);
  }
};

// @desc    Reset password
// @route   POST /api/auth/reset-password
exports.resetPassword = async (req, res, next) => {
  try {
    const { token, newPassword } = req.body;
    
    const user = await User.findOne({ 
      passwordResetToken: token,
      passwordResetExpires: { $gt: Date.now() }
    });

    if (!user) {
      return res.status(400).json({ success: false, message: 'Invalid or expired reset token' });
    }

    user.password = newPassword;
    user.passwordResetToken = null;
    user.passwordResetExpires = null;
    await user.save();

    res.status(200).json({ success: true, message: 'Password has been successfully reset' });
  } catch (error) {
    next(error);
  }
};

// @desc    Get current public OTP verification method
// @route   GET /api/auth/otp-method
exports.getPublicOtpMethod = async (req, res, next) => {
  try {
    const SystemSetting = require('../models/SystemSetting');
    let setting = null;
    try {
      setting = await SystemSetting.findOne({ key: 'OTP_DELIVERY_METHOD' });
    } catch (e) {
      // Fallback
    }
    const method = setting?.value || 'EMAIL';
    res.status(200).json({
      success: true,
      data: { method },
    });
  } catch (error) {
    res.status(200).json({
      success: true,
      data: { method: 'EMAIL' },
    });
  }
};
