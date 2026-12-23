const User = require('../models/User');
const Wallet = require('../models/Wallet');
const Transaction = require('../models/Transaction');
const Message = require('../models/Message');
const AuditLog = require('../models/AuditLog');
const SystemSetting = require('../models/SystemSetting');
const { generateAccessToken } = require('../utils/jwt');

// @desc    Get Super Admin Platform Stats & Overview
// @route   GET /api/admin/stats
exports.getAdminStats = async (req, res, next) => {
  try {
    const totalUsers = await User.countDocuments();
    const activeUsers = await User.countDocuments({ status: 'Active' });
    const totalSMS = await Message.countDocuments();

    const wallets = await Wallet.find();
    const totalWalletBalance = wallets.reduce((acc, w) => acc + (w.balance || 0), 0);

    const successfulTrx = await Transaction.find({ status: 'Successful' });
    const totalRevenue = successfulTrx.reduce((acc, t) => acc + (t.amount || 0), 0);

    const recentUsers = await User.find().sort({ createdAt: -1 }).limit(5).select('-password');
    const recentTransactions = await Transaction.find().sort({ createdAt: -1 }).limit(5).populate('userId', 'name email');

    res.status(200).json({
      success: true,
      data: {
        totalUsers,
        activeUsers,
        totalSMS,
        totalWalletBalance,
        totalRevenue,
        recentUsers,
        recentTransactions,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get All Platform Users
// @route   GET /api/admin/users
exports.getUsers = async (req, res, next) => {
  try {
    const users = await User.find().sort({ createdAt: -1 }).select('-password');
    const userWallets = await Wallet.find();
    const walletMap = {};
    userWallets.forEach((w) => {
      walletMap[w.userId.toString()] = w;
    });

    const data = users.map((u) => ({
      ...u.toObject(),
      wallet: walletMap[u._id.toString()] || { balance: 0, smsCredit: 0 },
    }));

    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

// @desc    Impersonate User ("Login as User")
// @route   POST /api/admin/impersonate/:id
exports.impersonateUser = async (req, res, next) => {
  try {
    const targetUser = await User.findById(req.params.id);
    if (!targetUser) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const impersonationToken = generateAccessToken({
      id: targetUser._id,
      role: targetUser.role,
      isImpersonating: true,
      impersonatorAdminId: req.user._id,
    });

    await AuditLog.create({
      userId: req.user._id,
      action: 'ADMIN_IMPERSONATION',
      details: `Super Admin impersonated user '${targetUser.email}'`,
    });

    res.status(200).json({
      success: true,
      message: `Impersonation token generated for ${targetUser.name}`,
      data: { token: impersonationToken, targetUser },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin Adjust User Wallet
// @route   POST /api/admin/wallet/adjust
exports.adjustUserWallet = async (req, res, next) => {
  try {
    const { userId, amount, smsUnits, action } = req.body;

    const wallet = await Wallet.findOne({ userId });
    if (!wallet) {
      return res.status(404).json({ success: false, message: 'User wallet not found' });
    }

    const numAmount = Number(amount) || 0;
    const numUnits = Number(smsUnits) || 0;

    if (numAmount < 0 || numUnits < 0) {
      return res.status(400).json({ success: false, message: 'Amount and SMS units must be non-negative.' });
    }

    const isCredit = action === 'credit';
    const updatedWallet = await Wallet.findOneAndUpdate(
      { userId },
      isCredit
        ? { $inc: { balance: numAmount, smsCredit: numUnits } }
        : { $inc: { balance: -numAmount, smsCredit: -numUnits } },
      { new: true }
    );

    if (!isCredit && (updatedWallet.balance < 0 || updatedWallet.smsCredit < 0)) {
      updatedWallet.balance = Math.max(0, updatedWallet.balance);
      updatedWallet.smsCredit = Math.max(0, updatedWallet.smsCredit);
      await updatedWallet.save();
    }

    const clientIp = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip || 'unknown';
    const targetUser = await User.findById(userId).select('email name');

    await Transaction.create({
      userId,
      reference: `ADM_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      amount: numAmount,
      type: isCredit ? 'Admin Credit' : 'Admin Debit',
      status: 'Successful',
      unitsAdded: isCredit ? numUnits : -numUnits,
      description: `Manual admin adjustment by ${req.user.email} (${req.user.name}) from IP ${clientIp}`,
    });

    await AuditLog.create({
      userId: req.user._id,
      action: isCredit ? 'ADMIN_WALLET_CREDIT' : 'ADMIN_WALLET_DEBIT',
      details: `${req.user.email} ${isCredit ? 'credited' : 'debited'} ${targetUser?.email || userId} (GHS ${numAmount.toFixed(2)}, ${numUnits} SMS units) from IP ${clientIp}`,
    });

    res.status(200).json({ success: true, message: `Wallet successfully ${action}ed!`, data: updatedWallet });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin Reset User Password
// @route   POST /api/admin/users/:id/reset-password
exports.resetUserPassword = async (req, res, next) => {
  try {
    const { newPassword } = req.body;
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    user.password = newPassword || 'Password123!';
    await user.save();

    await AuditLog.create({
      userId: req.user._id,
      action: 'ADMIN_PASSWORD_RESET',
      details: `Password reset performed for user '${user.email}'`,
    });

    res.status(200).json({ success: true, message: `Password for ${user.email} reset successfully!` });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin Delete User Account
// @route   DELETE /api/admin/users/:id
exports.deleteUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (user.role === 'Super Admin') {
      return res.status(403).json({ success: false, message: 'Cannot delete Super Admin account' });
    }

    await User.findByIdAndDelete(req.params.id);
    await Wallet.findOneAndDelete({ userId: req.params.id });

    res.status(200).json({ success: true, message: 'User account permanently deleted' });
  } catch (error) {
    next(error);
  }
};

// @desc    Toggle Maintenance Mode
// @route   POST /api/admin/maintenance
exports.toggleMaintenance = async (req, res, next) => {
  try {
    let setting = await SystemSetting.findOne({ key: 'MAINTENANCE_MODE' });
    if (!setting) {
      setting = await SystemSetting.create({ key: 'MAINTENANCE_MODE', value: true });
    } else {
      setting.value = !setting.value;
      await setting.save();
    }

    res.status(200).json({
      success: true,
      message: `System Maintenance Mode is now ${setting.value ? 'ENABLED' : 'DISABLED'}`,
      data: setting,
    });
  } catch (error) {
    next(error);
  }
};

// Helper to mask keys for security
const maskKey = (key) => {
  if (!key) return '';
  if (key.length <= 8) return '********';
  return `${key.substring(0, 4)}${'*'.repeat(16)}${key.substring(key.length - 4)}`;
};

// @desc    Get API Gateway Credentials
// @route   GET /api/admin/gateway-keys
exports.getGatewayKeys = async (req, res, next) => {
  try {
    const keys = await SystemSetting.find({
      key: { $in: ['ARKESEL_API_KEY', 'PAYSTACK_SECRET_KEY', 'PAYSTACK_PUBLIC_KEY', 'HUBTEL_CLIENT_ID', 'HUBTEL_CLIENT_SECRET'] },
    });

    const keyMap = {};
    keys.forEach((k) => {
      keyMap[k.key] = k.value;
    });

    res.status(200).json({
      success: true,
      data: {
        ARKESEL_API_KEY: maskKey(keyMap.ARKESEL_API_KEY || process.env.ARKESEL_API_KEY || ''),
        PAYSTACK_SECRET_KEY: maskKey(keyMap.PAYSTACK_SECRET_KEY || process.env.PAYSTACK_SECRET_KEY || ''),
        PAYSTACK_PUBLIC_KEY: maskKey(keyMap.PAYSTACK_PUBLIC_KEY || process.env.PAYSTACK_PUBLIC_KEY || ''),
        HUBTEL_CLIENT_ID: maskKey(keyMap.HUBTEL_CLIENT_ID || process.env.HUBTEL_CLIENT_ID || ''),
        HUBTEL_CLIENT_SECRET: maskKey(keyMap.HUBTEL_CLIENT_SECRET || process.env.HUBTEL_CLIENT_SECRET || ''),
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Save API Gateway Credentials (with automatic .trim() for clean keys)
// @route   POST /api/admin/gateway-keys
exports.saveGatewayKeys = async (req, res, next) => {
  try {
    const { ARKESEL_API_KEY, PAYSTACK_SECRET_KEY, PAYSTACK_PUBLIC_KEY, HUBTEL_CLIENT_ID, HUBTEL_CLIENT_SECRET } = req.body;

    const updates = [];
    if (ARKESEL_API_KEY && !ARKESEL_API_KEY.includes('***')) {
      updates.push({ key: 'ARKESEL_API_KEY', value: String(ARKESEL_API_KEY).trim() });
    }
    if (PAYSTACK_SECRET_KEY && !PAYSTACK_SECRET_KEY.includes('***')) {
      updates.push({ key: 'PAYSTACK_SECRET_KEY', value: String(PAYSTACK_SECRET_KEY).trim() });
    }
    if (PAYSTACK_PUBLIC_KEY && !PAYSTACK_PUBLIC_KEY.includes('***')) {
      updates.push({ key: 'PAYSTACK_PUBLIC_KEY', value: String(PAYSTACK_PUBLIC_KEY).trim() });
    }
    if (HUBTEL_CLIENT_ID && !HUBTEL_CLIENT_ID.includes('***')) {
      updates.push({ key: 'HUBTEL_CLIENT_ID', value: String(HUBTEL_CLIENT_ID).trim() });
    }
    if (HUBTEL_CLIENT_SECRET && !HUBTEL_CLIENT_SECRET.includes('***')) {
      updates.push({ key: 'HUBTEL_CLIENT_SECRET', value: String(HUBTEL_CLIENT_SECRET).trim() });
    }

    for (const item of updates) {
      await SystemSetting.findOneAndUpdate(
        { key: item.key },
        { key: item.key, value: item.value },
        { upsert: true, new: true }
      );
    }

    await AuditLog.create({
      userId: req.user._id,
      action: 'ADMIN_GATEWAY_KEYS_UPDATED',
      details: 'Super Admin updated gateway API keys (Arkesel / Paystack / Hubtel)',
    });

    res.status(200).json({ success: true, message: 'Gateway API credentials saved & trimmed successfully!' });
  } catch (error) {
    next(error);
  }
};

// @desc    Reset Demo Accounts & Clean Up Old Balances in Atlas
// @route   POST /api/admin/reset-demo-balances
exports.resetDemoBalances = async (req, res, next) => {
  try {
    const superAdmin = await User.findOne({ email: 'admin@bulksms.com' });
    if (superAdmin) {
      await Wallet.findOneAndUpdate({ userId: superAdmin._id }, { balance: 0.0, smsCredit: 0 });
    }

    const demoUser = await User.findOne({ email: 'user@bulksms.com' });
    if (demoUser) {
      await Wallet.findOneAndUpdate({ userId: demoUser._id }, { balance: 0.0, smsCredit: 10 });
    }

    res.status(200).json({
      success: true,
      message: 'Demo accounts reset to clean zero cash balances in MongoDB Atlas!',
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get All Promo Coupons
// @route   GET /api/admin/coupons
exports.getCoupons = async (req, res, next) => {
  try {
    const Coupon = require('../models/Coupon');
    const coupons = await Coupon.find().sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: coupons });
  } catch (error) {
    next(error);
  }
};

// @desc    Create New Promo Coupon
// @route   POST /api/admin/coupons
exports.createCoupon = async (req, res, next) => {
  try {
    const Coupon = require('../models/Coupon');
    const { code, bonusUnits, maxUses } = req.body;

    if (!code || !bonusUnits) {
      return res.status(400).json({ success: false, message: 'Coupon code and bonus units are required' });
    }

    const cleanCode = String(code).trim().toUpperCase();
    const existing = await Coupon.findOne({ code: cleanCode });
    if (existing) {
      return res.status(400).json({ success: false, message: `Coupon code '${cleanCode}' already exists` });
    }

    const coupon = await Coupon.create({
      code: cleanCode,
      bonusUnits: Number(bonusUnits),
      maxUses: Number(maxUses) || 100,
      status: 'Active',
    });

    res.status(201).json({ success: true, message: `Promo coupon '${cleanCode}' created! (+${coupon.bonusUnits} SMS units)`, data: coupon });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete Promo Coupon
// @route   DELETE /api/admin/coupons/:id
exports.deleteCoupon = async (req, res, next) => {
  try {
    const Coupon = require('../models/Coupon');
    const coupon = await Coupon.findByIdAndDelete(req.params.id);
    if (!coupon) {
      return res.status(404).json({ success: false, message: 'Coupon not found' });
    }

    res.status(200).json({ success: true, message: `Promo coupon '${coupon.code}' deleted` });
  } catch (error) {
    next(error);
  }
};

// @desc    Get Security Audit Logs
// @route   GET /api/admin/audit-logs
exports.getAuditLogs = async (req, res, next) => {
  try {
    const logs = await AuditLog.find().sort({ createdAt: -1 }).limit(100).populate('userId', 'name email role');
    res.status(200).json({ success: true, data: logs });
  } catch (error) {
    next(error);
  }
};

// @desc    Get System Contact & Social Settings (Public/Admin)
// @route   GET /api/admin/contact-settings
exports.getContactSettings = async (req, res, next) => {
  try {
    let setting = await SystemSetting.findOne({ key: 'CONTACT_SETTINGS' });
    const defaultContact = {
      phone: '+233 24 111 2233',
      whatsapp: '+233 24 111 2233',
      email: 'support@fasreach.com',
      instagram: 'https://instagram.com/fasreach',
      facebook: 'https://facebook.com/fasreach',
      twitter: 'https://x.com/fasreach',
      address: 'Accra, Ghana',
    };

    if (!setting) {
      setting = await SystemSetting.create({
        key: 'CONTACT_SETTINGS',
        value: defaultContact,
        description: 'Official Support Phone, Email & Social Media Handles',
      });
    }

    res.status(200).json({ success: true, data: { ...defaultContact, ...(setting.value || {}) } });
  } catch (error) {
    next(error);
  }
};

// @desc    Save/Update System Contact & Social Settings (Super Admin / Admin)
// @route   POST /api/admin/contact-settings
exports.saveContactSettings = async (req, res, next) => {
  try {
    const { phone, whatsapp, email, instagram, facebook, twitter, address } = req.body;

    const contactData = {
      phone: phone || '+233 24 111 2233',
      whatsapp: whatsapp || '+233 24 111 2233',
      email: email || 'support@fasreach.com',
      instagram: instagram || 'https://instagram.com/fasreach',
      facebook: facebook || 'https://facebook.com/fasreach',
      twitter: twitter || 'https://x.com/fasreach',
      address: address || 'Accra, Ghana',
    };

    const setting = await SystemSetting.findOneAndUpdate(
      { key: 'CONTACT_SETTINGS' },
      { value: contactData, description: 'Official Support Phone, Email & Social Media Handles' },
      { new: true, upsert: true }
    );

    await AuditLog.create({
      userId: req.user._id,
      action: 'UPDATE_CONTACT_SETTINGS',
      details: `Admin updated platform support phone (${contactData.phone}) & email (${contactData.email})`,
    });

    res.status(200).json({ success: true, message: 'Support channels and social settings updated live!', data: setting.value });
  } catch (error) {
    next(error);
  }
};

// @desc    Get Account Verification OTP Setting (EMAIL, SMS, or BOTH)
// @route   GET /api/admin/otp-setting
exports.getOtpSetting = async (req, res, next) => {
  try {
    let setting = await SystemSetting.findOne({ key: 'OTP_DELIVERY_METHOD' });
    if (!setting) {
      setting = await SystemSetting.create({
        key: 'OTP_DELIVERY_METHOD',
        value: 'EMAIL',
        description: 'Account verification OTP delivery channel (EMAIL, SMS, or BOTH)',
      });
    }
    res.status(200).json({
      success: true,
      data: { method: setting.value },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Set Account Verification OTP Setting (EMAIL, SMS, or BOTH)
// @route   POST /api/admin/otp-setting
exports.setOtpSetting = async (req, res, next) => {
  try {
    const { method } = req.body;
    const validMethods = ['EMAIL', 'SMS', 'BOTH'];
    if (!validMethods.includes(method)) {
      return res.status(400).json({
        success: false,
        message: `Invalid method. Must be one of: ${validMethods.join(', ')}`,
      });
    }

    const setting = await SystemSetting.findOneAndUpdate(
      { key: 'OTP_DELIVERY_METHOD' },
      {
        value: method,
        description: 'Account verification OTP delivery channel (EMAIL, SMS, or BOTH)',
      },
      { new: true, upsert: true }
    );

    await AuditLog.create({
      userId: req.user._id,
      action: 'UPDATE_OTP_SETTING',
      details: `Admin changed OTP delivery method to '${method}'`,
    });

    const channelDescriptions = {
      EMAIL: 'Email OTP Only (Zero SMS cost)',
      SMS: 'SMS OTP Only (Direct to phone)',
      BOTH: 'Both Email & SMS OTP',
    };

    res.status(200).json({
      success: true,
      message: `OTP verification delivery changed to ${channelDescriptions[method] || method}`,
      data: { method: setting.value },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get Current SMS Unit Pricing
// @route   GET /api/admin/sms-pricing
exports.getSmsPricing = async (req, res, next) => {
  try {
    let setting = await SystemSetting.findOne({ key: 'SMS_UNIT_RATE' });
    if (!setting) {
      setting = await SystemSetting.create({
        key: 'SMS_UNIT_RATE',
        value: 0.04,
        description: 'Price per standard SMS unit in GHS',
      });
    }
    res.status(200).json({
      success: true,
      data: { ratePerUnit: Number(setting.value) },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update SMS Unit Pricing
// @route   POST /api/admin/sms-pricing
exports.setSmsPricing = async (req, res, next) => {
  try {
    const { ratePerUnit } = req.body;
    const numRate = Number(ratePerUnit);
    if (isNaN(numRate) || numRate <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid rate. Please provide a valid positive number for price per unit.',
      });
    }

    const setting = await SystemSetting.findOneAndUpdate(
      { key: 'SMS_UNIT_RATE' },
      { value: Number(numRate.toFixed(4)), description: 'Price per standard SMS unit in GHS' },
      { new: true, upsert: true }
    );

    await AuditLog.create({
      userId: req.user._id,
      action: 'UPDATE_SMS_PRICING',
      details: `Admin changed SMS unit rate to GHS ${setting.value}`,
    });

    res.status(200).json({
      success: true,
      message: `SMS Unit Price updated to GHS ${setting.value} per unit!`,
      data: { ratePerUnit: Number(setting.value) },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get All Platform Delivery Reports with Filtering, Grouping & Live Sync (Admin)
// @route   GET /api/admin/delivery-reports
exports.getAdminDeliveryReports = async (req, res, next) => {
  try {
    const { status, senderId, search, page = 1, limit = 50 } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(200, Math.max(10, parseInt(limit, 10) || 50));
    const skip = (pageNum - 1) * limitNum;

    const query = {};

    // Filter by normalized status group if provided
    if (status && status !== 'All') {
      if (status === 'Delivered') {
        query.status = { $in: ['Delivered', 'Success', 'Approved'] };
      } else if (status === 'Pending') {
        query.status = { $in: ['Pending', 'Submitted', 'Processing', 'Queued', 'Sent', 'Active'] };
      } else if (status === 'Failed') {
        query.status = { $in: ['Failed', 'Undelivered', 'Rejected'] };
      } else if (status === 'Scheduled') {
        query.status = 'Scheduled';
      } else {
        query.status = status;
      }
    }

    if (senderId && senderId.trim()) {
      query.senderId = { $regex: senderId.trim(), $options: 'i' };
    }

    if (search && search.trim()) {
      const s = search.trim();
      query.$or = [
        { recipientPhone: { $regex: s, $options: 'i' } },
        { senderId: { $regex: s, $options: 'i' } },
        { content: { $regex: s, $options: 'i' } },
        { gatewayResponseId: { $regex: s, $options: 'i' } },
      ];
    }

    const [messages, totalCount, deliveredCount, pendingCount, failedCount, scheduledCount] = await Promise.all([
      Message.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .populate('userId', 'name email phone companyName role'),
      Message.countDocuments(query),
      Message.countDocuments({ status: { $in: ['Delivered', 'Success', 'Approved'] } }),
      Message.countDocuments({ status: { $in: ['Pending', 'Submitted', 'Processing', 'Queued', 'Sent', 'Active'] } }),
      Message.countDocuments({ status: { $in: ['Failed', 'Undelivered', 'Rejected'] } }),
      Message.countDocuments({ status: 'Scheduled' }),
    ]);

    const totalAll = await Message.countDocuments();
    const deliveryRate = totalAll > 0 ? ((deliveredCount / totalAll) * 100).toFixed(1) : '100.0';

    res.status(200).json({
      success: true,
      data: {
        messages,
        pagination: {
          total: totalCount,
          page: pageNum,
          limit: limitNum,
          pages: Math.ceil(totalCount / limitNum),
        },
        counts: {
          all: totalAll,
          delivered: deliveredCount,
          pending: pendingCount,
          failed: failedCount,
          scheduled: scheduledCount,
          deliveryRate,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

