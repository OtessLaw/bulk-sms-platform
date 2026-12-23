const User = require('../models/User');
const Wallet = require('../models/Wallet');

const autoSeed = async () => {
  try {
    // 1. Super Admin — only create on first boot if none exists; NEVER reset password on restart!
    const superAdmin = await User.findOne({ email: 'admin@bulksms.com' });
    if (!superAdmin) {
      const initialAdminPassword = process.env.ADMIN_SEED_PASSWORD;
      if (!initialAdminPassword) {
        console.warn('[AutoSeed] No Super Admin found and ADMIN_SEED_PASSWORD is not set. Skipping auto-creation.');
      } else {
        console.log('[AutoSeed] Creating initial Super Admin account...');
        const createdAdmin = await User.create({
          name: 'Super Admin',
          email: 'admin@bulksms.com',
          phone: process.env.ADMIN_OTP_PHONE || '+233240000000',
          password: initialAdminPassword,
          role: 'Super Admin',
          status: 'Active',
          isEmailVerified: true,
        });
        await Wallet.create({ userId: createdAdmin._id, balance: 0.0, smsCredit: 0 });
      }
    }

    // 2. Demo User — only create if missing; never overwrite password on restart
    if (process.env.NODE_ENV !== 'production') {
      const demoUser = await User.findOne({ email: 'user@bulksms.com' });
      if (!demoUser) {
        console.log('[AutoSeed] Creating Demo Client account...');
        const createdDemo = await User.create({
          name: 'Demo Client',
          email: 'user@bulksms.com',
          phone: '+233541112233',
          password: process.env.DEMO_USER_PASSWORD || 'UserPass123!',
          role: 'Regular User',
          status: 'Active',
          isEmailVerified: true,
        });
        await Wallet.create({ userId: createdDemo._id, balance: 0.0, smsCredit: 10 });
      }
    }

    console.log('[AutoSeed] ✅ Seed check complete (existing passwords preserved).');
  } catch (err) {
    console.error('[AutoSeed Error]', err.message);
  }
};

module.exports = autoSeed;
