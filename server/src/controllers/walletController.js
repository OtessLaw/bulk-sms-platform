const Wallet = require('../models/Wallet');
const Transaction = require('../models/Transaction');
const PaystackService = require('../services/paystackService');
const { getRatePerUnit, RATE_PER_UNIT } = require('../utils/costCalculator');

// @desc    Get Wallet Balance & Ledger
// @route   GET /api/wallet
exports.getWallet = async (req, res, next) => {
  try {
    let wallet = await Wallet.findOne({ userId: req.user._id });
    if (!wallet) {
      wallet = await Wallet.create({ userId: req.user._id, balance: 0.0, smsCredit: 10 });
    }

    const ratePerUnit = await getRatePerUnit();

    const transactions = await Transaction.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(25);

    res.status(200).json({
      success: true,
      data: {
        wallet,
        transactions,
        ratePerUnit,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Initialize Paystack Cash Deposit
// @route   POST /api/wallet/fund
exports.initializeFunding = async (req, res, next) => {
  try {
    const { amount, redirectUrl } = req.body;
    const user = req.user;
    const depositAmount = Number(amount);

    if (!depositAmount || depositAmount < 1) {
      return res.status(400).json({ success: false, message: 'Minimum deposit amount is 1 GHS' });
    }

    const reference = `WLT_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`;

    await Transaction.create({
      userId: user._id,
      reference,
      amount: depositAmount,
      type: 'Deposit',
      channel: 'Paystack',
      status: 'Pending',
      unitsAdded: 0, // Cash deposit - money stays in Cash Balance!
      description: `Cash Wallet Funding via Paystack (GHS ${depositAmount.toFixed(2)})`,
    });

    const paymentRes = await PaystackService.initializePayment({
      email: user.email,
      amount: depositAmount,
      reference,
      callbackUrl: redirectUrl || 'http://localhost:5173/wallet',
      metadata: { userId: user._id, depositAmount },
    });

    res.status(200).json({
      success: true,
      data: paymentRes.data,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Verify Paystack Payment & Credit Cash Balance
// @route   POST /api/wallet/verify
exports.verifyFunding = async (req, res, next) => {
  try {
    const { reference } = req.body;
    const userId = req.user._id;

    const transaction = await Transaction.findOne({ reference });
    if (!transaction) {
      return res.status(404).json({ success: false, message: 'Transaction reference not found' });
    }

    if (String(transaction.userId) !== String(userId)) {
      return res.status(403).json({ success: false, message: 'Unauthorized transaction verification attempt' });
    }

    if (transaction.status === 'Successful') {
      const wallet = await Wallet.findOne({ userId });
      return res.status(200).json({ success: true, message: 'Transaction already verified', data: { wallet } });
    }

    const paystackRes = await PaystackService.verifyPayment(reference);

    // Validate Paystack status is strictly success
    const isSuccess = paystackRes && paystackRes.status === true && paystackRes.data?.status === 'success';

    if (isSuccess) {
      // Validate amount paid (Paystack amounts are in pesewas/kobo -> divide by 100)
      if (paystackRes.data?.amount) {
        const verifiedAmount = Number(paystackRes.data.amount) / 100;
        if (Math.abs(verifiedAmount - transaction.amount) > 0.01) {
          console.warn(`[Payment Tamper Notice] Expected GHS ${transaction.amount}, Paystack verified GHS ${verifiedAmount}`);
          transaction.status = 'Failed';
          await transaction.save();
          return res.status(400).json({ success: false, message: 'Payment verification failed: Amount mismatch' });
        }
      }

      // Atomically lock the transaction from Pending -> Successful so concurrent requests cannot double-credit
      const lockedTx = await Transaction.findOneAndUpdate(
        { _id: transaction._id, status: 'Pending' },
        { $set: { status: 'Successful' } },
        { new: true }
      );

      if (!lockedTx) {
        const wallet = await Wallet.findOne({ userId });
        return res.status(200).json({ success: true, message: 'Transaction already verified', data: { wallet, transaction } });
      }

      // Atomically credit the exact amount into user's cash balance
      const wallet = await Wallet.findOneAndUpdate(
        { userId },
        { $inc: { balance: Number(lockedTx.amount.toFixed(2)) } },
        { new: true }
      );

      return res.status(200).json({
        success: true,
        message: `Wallet credited GHS ${lockedTx.amount.toFixed(2)} cash balance!`,
        data: { wallet, transaction: lockedTx },
      });
    } else {
      transaction.status = 'Failed';
      await transaction.save();
      return res.status(400).json({ success: false, message: paystackRes?.message || 'Payment verification failed' });
    }
  } catch (error) {
    next(error);
  }
};

// @desc    Buy SMS Credits using Cash Balance
// @route   POST /api/wallet/buy-credits
exports.buyCreditsFromBalance = async (req, res, next) => {
  try {
    const { amount } = req.body;
    const cashAmount = Number(amount);
    const userId = req.user._id;

    if (!cashAmount || cashAmount < 1) {
      return res.status(400).json({ success: false, message: 'Minimum purchase is 1 GHS' });
    }

    const ratePerUnit = await getRatePerUnit();
    const smsUnitsToAdd = Math.floor(cashAmount / ratePerUnit);

    // Atomically deduct cash balance and credit SMS units
    const updatedWallet = await Wallet.findOneAndUpdate(
      { userId, balance: { $gte: cashAmount } },
      { $inc: { balance: -cashAmount, smsCredit: smsUnitsToAdd } },
      { new: true }
    );

    if (!updatedWallet) {
      return res.status(400).json({
        success: false,
        message: 'Insufficient cash balance or concurrent transaction in progress.',
      });
    }

    if (updatedWallet.balance < 0.005) {
      updatedWallet.balance = 0;
      await updatedWallet.save();
    }

    await Transaction.create({
      userId,
      reference: `PUR_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      amount: cashAmount,
      type: 'SMS Purchase',
      status: 'Successful',
      unitsAdded: smsUnitsToAdd,
      description: `Converted GHS ${cashAmount.toFixed(2)} cash balance into ${smsUnitsToAdd} SMS units (@ GHS ${ratePerUnit}/unit)`,
    });

    res.status(200).json({
      success: true,
      message: `Purchased ${smsUnitsToAdd} SMS units for GHS ${cashAmount.toFixed(2)}!`,
      data: updatedWallet,
    });
  } catch (error) {
    next(error);
  }
};
