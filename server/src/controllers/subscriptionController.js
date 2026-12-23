const Plan = require('../models/Plan');
const Subscription = require('../models/Subscription');
const Coupon = require('../models/Coupon');
const Invoice = require('../models/Invoice');
const Wallet = require('../models/Wallet');
const Transaction = require('../models/Transaction');

// @desc    Get Subscription Plans & Active User Subscription (Excludes Free Plan)
// @route   GET /api/subscriptions
exports.getSubscriptions = async (req, res, next) => {
  try {
    let plans = await Plan.find({ priceMonthly: { $gt: 0 } }).sort({ priceMonthly: 1 });

    if (plans.length === 0) {
      plans = await Plan.create([
        {
          name: 'Starter Business',
          slug: 'starter-business',
          priceMonthly: 150,
          priceYearly: 1500,
          smsCreditsIncluded: 4000,
          maxContacts: 10000,
          maxSenderIds: 3,
          features: ['4,000 Monthly SMS Units', '3 Custom Sender IDs', 'AI SMS Generator', 'CSV Contacts Import'],
        },
        {
          name: 'Enterprise Agency',
          slug: 'enterprise-agency',
          priceMonthly: 450,
          priceYearly: 4500,
          smsCreditsIncluded: 15000,
          maxContacts: 100000,
          maxSenderIds: 15,
          isPopular: true,
          features: ['15,000 Monthly SMS Units', '15 Custom Sender IDs', 'Multi-Gateway Failover', 'White-Label Reseller Portal', 'Developer REST API Access'],
        },
      ]);
    }

    const activeSubscription = await Subscription.findOne({ userId: req.user._id, status: 'Active' }).populate('planId');
    const invoices = await Invoice.find({ userId: req.user._id }).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      data: {
        plans,
        activeSubscription,
        invoices,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Subscribe / Upgrade Plan
// @route   POST /api/subscriptions/subscribe
exports.subscribePlan = async (req, res, next) => {
  try {
    const { planId, billingCycle } = req.body;
    const plan = await Plan.findById(planId);
    if (!plan) {
      return res.status(404).json({ success: false, message: 'Subscription Plan not found' });
    }

    const isYearly = billingCycle === 'yearly';
    const cost = isYearly ? plan.priceYearly : plan.priceMonthly;

    // Atomically deduct plan cost and add included SMS credits
    const wallet = await Wallet.findOneAndUpdate(
      { userId: req.user._id, balance: { $gte: cost } },
      { $inc: { balance: -cost, smsCredit: plan.smsCreditsIncluded } },
      { new: true }
    );

    if (!wallet) {
      const currentWallet = await Wallet.findOne({ userId: req.user._id });
      const avail = currentWallet ? currentWallet.balance : 0;
      return res.status(400).json({
        success: false,
        message: `Insufficient wallet balance. Plan cost: GHS ${cost.toFixed(2)}. Available: GHS ${avail.toFixed(2)}. Please fund your wallet.`,
      });
    }

    await Transaction.create({
      userId: req.user._id,
      reference: `SUB_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      amount: cost,
      type: 'SMS Purchase',
      status: 'Successful',
      unitsAdded: plan.smsCreditsIncluded,
      description: `Subscription Plan: ${plan.name} (${isYearly ? 'Yearly' : 'Monthly'})`,
    });

    // Calculate expiry date
    const expiresAt = new Date();
    if (isYearly) {
      expiresAt.setFullYear(expiresAt.getFullYear() + 1);
    } else {
      expiresAt.setMonth(expiresAt.getMonth() + 1);
    }

    // Cancel old active subscriptions
    await Subscription.updateMany({ userId: req.user._id, status: 'Active' }, { status: 'Expired' });

    const subscription = await Subscription.create({
      userId: req.user._id,
      planId: plan._id,
      billingCycle: isYearly ? 'yearly' : 'monthly',
      amount: cost,
      status: 'Active',
      expiresAt,
    });

    // Create Invoice
    const invoiceNumber = `INV-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const invoice = await Invoice.create({
      userId: req.user._id,
      invoiceNumber,
      amount: cost,
      description: `SaaS Subscription Plan: ${plan.name} (${billingCycle.toUpperCase()})`,
      status: 'Paid',
    });

    res.status(200).json({
      success: true,
      message: `Subscribed successfully to ${plan.name}! +${plan.smsCreditsIncluded} SMS units credited.`,
      data: { subscription, invoice, wallet },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Redeem Promo Coupon (one redemption per user, atomic, logged)
// @route   POST /api/subscriptions/redeem-coupon
exports.redeemCoupon = async (req, res, next) => {
  try {
    const rawCode = String(req.body?.code || '').trim().toUpperCase();
    if (!rawCode) {
      return res.status(400).json({ success: false, message: 'Please enter a promo coupon code.' });
    }

    const userId = req.user._id;

    // Atomically claim the coupon only if active, under maxUses, AND not already redeemed by this user
    const coupon = await Coupon.findOneAndUpdate(
      {
        code: rawCode,
        status: 'Active',
        usedBy: { $ne: userId },
        $expr: { $lt: ['$usedCount', '$maxUses'] },
      },
      {
        $inc: { usedCount: 1 },
        $addToSet: { usedBy: userId },
      },
      { new: true }
    );

    if (!coupon) {
      const existing = await Coupon.findOne({ code: rawCode });
      if (!existing || existing.status !== 'Active') {
        return res.status(404).json({ success: false, message: 'Invalid or expired promo code' });
      }
      if (existing.usedBy?.some((id) => String(id) === String(userId))) {
        return res.status(400).json({ success: false, message: 'You have already redeemed this promo coupon.' });
      }
      if (existing.usedCount >= existing.maxUses) {
        existing.status = 'Expired';
        await existing.save();
        return res.status(400).json({ success: false, message: 'Promo coupon maximum redemptions reached' });
      }
      return res.status(400).json({ success: false, message: 'Unable to redeem promo coupon' });
    }

    if (coupon.usedCount >= coupon.maxUses) {
      coupon.status = 'Expired';
      await coupon.save();
    }

    const wallet = await Wallet.findOneAndUpdate(
      { userId },
      { $inc: { smsCredit: coupon.bonusUnits } },
      { new: true }
    );

    await Transaction.create({
      userId,
      reference: `CPN_${coupon.code}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      amount: 0,
      type: 'Coupon',
      status: 'Successful',
      unitsAdded: coupon.bonusUnits,
      description: `Promo coupon '${coupon.code}' redeemed (+${coupon.bonusUnits} SMS units)`,
    });

    res.status(200).json({
      success: true,
      message: `Coupon '${coupon.code}' redeemed successfully! +${coupon.bonusUnits} SMS units added to your wallet.`,
      data: wallet,
    });
  } catch (error) {
    next(error);
  }
};
