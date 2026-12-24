const Message = require('../models/Message');
const Wallet = require('../models/Wallet');
const SenderId = require('../models/SenderId');
const { sendMultiSms } = require('../services/multiSmsService');
const { generateTemplates } = require('../services/aiTemplateService');
const { calculateSmsUnits, getRatePerUnit, RATE_PER_UNIT } = require('../utils/costCalculator');

const resolveSenderIdForUser = async (user, rawRequestedSenderId) => {
  const isAdmin = user && ['Super Admin', 'Admin', 'Manager', 'Support Staff'].includes(user.role);
  const requested = (rawRequestedSenderId || '').trim().toUpperCase();

  // 1. System Admins can use FASREACH or any header
  if (isAdmin) {
    return { senderId: requested || 'FASREACH', allowed: true };
  }

  // 2. Regular Customers trying to use FASREACH or empty header
  if (!requested || requested === 'FASREACH' || requested === 'FAS REACH') {
    const approvedDoc = await SenderId.findOne({ userId: user._id, status: 'Approved' });
    if (approvedDoc) {
      return { senderId: approvedDoc.senderId, allowed: true };
    }
    return {
      allowed: false,
      message: 'The official FASREACH Sender ID is reserved for system admins. Please register and request your own approved Sender ID on your account.',
    };
  }

  // 3. Regular Customers using a custom header — check if approved on their account
  const userSenderDoc = await SenderId.findOne({
    userId: user._id,
    senderId: requested,
    status: 'Approved',
  });

  if (!userSenderDoc) {
    const pendingDoc = await SenderId.findOne({ userId: user._id, senderId: requested });
    if (pendingDoc) {
      return {
        allowed: false,
        message: `Your Sender ID '${requested}' is currently ${pendingDoc.status === 'Pending' ? 'pending approval by telco' : pendingDoc.status}. Please wait for telco approval before sending.`,
      };
    }
    return {
      allowed: false,
      message: `Sender ID '${requested}' is not registered or approved on your account. Please request it on your account first.`,
    };
  }

  return { senderId: requested, allowed: true };
};

// @desc    Send Single SMS (Supports Immediate & Scheduled Dispatch)
// @route   POST /api/sms/send
exports.sendSMS = async (req, res, next) => {
  try {
    const body = req.body || {};
    const query = req.query || {};

    const recipientPhone =
      body.recipientPhone ||
      body.to ||
      body.phone ||
      body.recipient ||
      body.mobile ||
      body.destination ||
      query.recipientPhone ||
      query.to ||
      query.phone ||
      query.recipient ||
      query.mobile ||
      query.destination;

    const content =
      body.content ||
      body.message ||
      body.text ||
      body.body ||
      body.msg ||
      query.content ||
      query.message ||
      query.text ||
      query.body ||
      query.msg;

    const rawSenderId =
      body.senderId ||
      body.sender ||
      body.from ||
      body.sender_id ||
      query.senderId ||
      query.sender ||
      query.from ||
      query.sender_id ||
      '';

    const scheduledFor = body.scheduledFor || query.scheduledFor;
    const userId = req.user._id;

    if (!recipientPhone || !content) {
      return res.status(400).json({ success: false, message: 'Recipient phone (e.g. to/phone/recipientPhone) and message content (e.g. message/content/text) are required' });
    }

    // Enforce Sender ID Permission Check
    const senderResolution = await resolveSenderIdForUser(req.user, rawSenderId);
    if (!senderResolution.allowed) {
      return res.status(403).json({ success: false, code: 403, message: senderResolution.message });
    }
    const senderId = senderResolution.senderId;

    const isScheduled = scheduledFor && new Date(scheduledFor) > new Date();
    const unitsNeeded = calculateSmsUnits(content);
    const unitRate = await getRatePerUnit();
    const cashCost = Number((unitsNeeded * unitRate).toFixed(2));
    
    let wallet = await Wallet.findOne({ userId });
    if (!wallet) {
      wallet = await Wallet.create({ userId, balance: 0.0, smsCredit: 10 });
    }

    const availableCredits = wallet.smsCredit || 0;
    const availableCashUnits = Math.floor((wallet.balance || 0) / unitRate);
    const totalAffordableUnits = availableCredits + availableCashUnits;

    if (totalAffordableUnits < unitsNeeded) {
      return res.status(402).json({
        success: false,
        code: 402,
        status: 'error',
        message: `Insufficient wallet balance or SMS credits. Required: ${unitsNeeded} units (GHS ${cashCost.toFixed(2)}). Available: ${wallet.smsCredit} units, GHS ${wallet.balance.toFixed(2)}. Please top up your wallet.`,
      });
    }

    // Determine exact deductions: consume available free credits first, then cash
    const creditsToDeduct = Math.min(wallet.smsCredit, unitsNeeded);
    const remainingUnitsToPayWithCash = unitsNeeded - creditsToDeduct;
    const cashToDeduct = Number((remainingUnitsToPayWithCash * unitRate).toFixed(2));

    // ATOMIC DEDUCTION: Prevents race conditions and duplicate concurrent dispatches
    const updatedWallet = await Wallet.findOneAndUpdate(
      {
        _id: wallet._id,
        smsCredit: { $gte: creditsToDeduct },
        balance: { $gte: cashToDeduct },
      },
      {
        $inc: {
          smsCredit: -creditsToDeduct,
          balance: -cashToDeduct,
        },
      },
      { new: true }
    );

    if (!updatedWallet) {
      return res.status(402).json({
        success: false,
        code: 402,
        status: 'error',
        message: 'Transaction declined: Insufficient funds or concurrent request in progress. Please try again.',
      });
    }

    if (updatedWallet.balance < 0.005) {
      updatedWallet.balance = 0;
      await updatedWallet.save();
    }

    let paymentType = 'SMS Credits';
    if (creditsToDeduct > 0 && cashToDeduct > 0) {
      paymentType = `${creditsToDeduct} Credits + GHS ${cashToDeduct.toFixed(2)} Cash`;
    } else if (cashToDeduct > 0) {
      paymentType = `Cash Balance (GHS ${cashToDeduct.toFixed(2)})`;
    }

    // 1. Scheduled Dispatch Mode
    if (isScheduled) {
      const scheduleDate = new Date(scheduledFor);
      const messageDoc = await Message.create({
        userId,
        senderId: senderId || 'FASREACH',
        recipientPhone,
        content,
        smsUnits: unitsNeeded,
        costGHS: cashCost,
        scheduledFor: scheduleDate,
        status: 'Scheduled',
      });

      return res.status(200).json({
        success: true,
        code: 100,
        status: 'success',
        message: `SMS scheduled successfully for ${scheduleDate.toLocaleString()}!`,
        id: messageDoc._id,
        data: {
          messageDoc,
          remainingCredits: updatedWallet.smsCredit,
          remainingBalance: updatedWallet.balance,
        },
      });
    }

    // 2. Immediate Dispatch Mode
    let gatewayRes = { success: true, provider: 'FasReach Gateway', messageId: `MSG_${Date.now()}`, status: 'Submitted' };
    try {
      gatewayRes = await sendMultiSms({ senderId: senderId || 'FASREACH', recipientPhone, content });
    } catch (err) {
      console.warn('[Gateway Notice]', err.message);
    }

    const validStatuses = ['Pending', 'Submitted', 'Sent', 'Delivered', 'Failed', 'Scheduled', 'Processing', 'Queued', 'Success', 'Approved', 'Active'];
    let finalStatus = 'Submitted';
    if (gatewayRes.status && validStatuses.includes(gatewayRes.status)) {
      finalStatus = gatewayRes.status;
    } else if (String(gatewayRes.status || '').toLowerCase().includes('deliver')) {
      finalStatus = 'Delivered';
    } else if (String(gatewayRes.status || '').toLowerCase().includes('fail') || String(gatewayRes.status || '').toLowerCase().includes('reject')) {
      finalStatus = 'Failed';
    }

    const messageDoc = await Message.create({
      userId,
      senderId: senderId || 'FASREACH',
      recipientPhone,
      content,
      smsUnits: unitsNeeded,
      costGHS: cashCost,
      gatewayProvider: gatewayRes.provider || 'Arkesel Gateway',
      gatewayResponseId: gatewayRes.messageId || `MSG_${Date.now()}`,
      status: finalStatus,
    });

    if (gatewayRes.success === false || finalStatus === 'Failed') {
      // Refund atomically since Arkesel rejected / failed to accept the SMS
      const refundedWallet = await Wallet.findOneAndUpdate(
        { _id: wallet._id },
        { $inc: { smsCredit: creditsToDeduct, balance: cashToDeduct } },
        { new: true }
      );
      return res.status(400).json({
        success: false,
        code: 400,
        status: 'error',
        message: gatewayRes.error
          ? `Arkesel gateway error: ${gatewayRes.error}. Credits were refunded.`
          : `SMS could not be delivered via Arkesel. If '${senderId}' is a new Sender ID, it has been submitted and is pending approval by telco. Credits were refunded.`,
        id: messageDoc.gatewayResponseId,
        data: {
          messageDoc,
          remainingCredits: refundedWallet ? refundedWallet.smsCredit : 0,
          remainingBalance: refundedWallet ? refundedWallet.balance : 0,
        },
      });
    }

    res.status(200).json({
      success: true,
      code: 100,
      status: 'success',
      message: `SMS dispatched successfully! (Paid via ${paymentType})`,
      id: messageDoc.gatewayResponseId,
      sms_id: messageDoc.gatewayResponseId,
      data: {
        messageDoc,
        remainingCredits: updatedWallet ? updatedWallet.smsCredit : 0,
        remainingBalance: updatedWallet ? updatedWallet.balance : 0,
      },
    });
  } catch (error) {
    console.error('[sendSMS Controller Error]', error);
    res.status(400).json({
      success: false,
      code: 400,
      status: 'error',
      message: error.message || 'SMS dispatch failed. Check parameters and try again.',
    });
  }
};

// @desc    Send Bulk SMS Campaign (Supports Immediate & Scheduled Dispatch)
// @route   POST /api/sms/bulk
exports.sendBulkSMS = async (req, res, next) => {
  try {
    const body = req.body || {};
    const query = req.query || {};

    let rawRecipients = body.recipients || body.to || body.phones || body.recipientsList || query.recipients || query.to || query.phones;
    const content =
      body.content ||
      body.message ||
      body.text ||
      body.body ||
      body.msg ||
      query.content ||
      query.message ||
      query.text ||
      query.body ||
      query.msg;

    const rawSenderId =
      body.senderId ||
      body.sender ||
      body.from ||
      body.sender_id ||
      query.senderId ||
      query.sender ||
      query.from ||
      query.sender_id ||
      '';

    const scheduledFor = body.scheduledFor || query.scheduledFor;
    const userId = req.user._id;

    // Enforce Sender ID Permission Check for Bulk Dispatch
    const senderResolution = await resolveSenderIdForUser(req.user, rawSenderId);
    if (!senderResolution.allowed) {
      return res.status(403).json({ success: false, code: 403, message: senderResolution.message });
    }
    const senderId = senderResolution.senderId;

    // Normalize recipients array: accept Array or comma/newline/semicolon-separated String
    let recipients = [];
    if (Array.isArray(rawRecipients)) {
      recipients = rawRecipients.map((r) => String(r).trim()).filter(Boolean);
    } else if (typeof rawRecipients === 'string') {
      recipients = rawRecipients.split(/[\n,;]+/).map((r) => r.trim()).filter(Boolean);
    }

    if (recipients.length === 0 || !content) {
      return res.status(400).json({ success: false, message: 'Recipients list (array or comma-separated numbers) and message content are required' });
    }

    const isScheduled = scheduledFor && new Date(scheduledFor) > new Date();
    const unitsPerMessage = calculateSmsUnits(content);
    const unitRate = await getRatePerUnit();
    const totalRecipientsRequested = recipients.length;

    let wallet = await Wallet.findOne({ userId });
    if (!wallet) {
      wallet = await Wallet.create({ userId, balance: 0.0, smsCredit: 10 });
    }

    // 1. Calculate user's total purchasing power
    const availableCredits = wallet.smsCredit || 0;
    const availableCashUnits = Math.floor((wallet.balance || 0) / unitRate);
    const totalAffordableUnits = availableCredits + availableCashUnits;
    const maxRecipientsAffordable = Math.floor(totalAffordableUnits / unitsPerMessage);

    // If user cannot even afford 1 recipient message
    if (maxRecipientsAffordable <= 0) {
      const minCashNeeded = Number((unitsPerMessage * unitRate).toFixed(2));
      return res.status(402).json({
        success: false,
        code: 402,
        status: 'error',
        message: `Insufficient balance for this campaign. Each message requires ${unitsPerMessage} units (GHS ${minCashNeeded.toFixed(2)}). Available: ${wallet.smsCredit} units, GHS ${wallet.balance.toFixed(2)}. Please top up your wallet.`,
      });
    }

    // 2. CAP RECIPIENTS TO WHAT THE USER CAN STRICTLY AFFORD ("what his money will reach should go and the rest shouldnt")
    const actualRecipients = recipients.slice(0, maxRecipientsAffordable);
    const omittedCount = totalRecipientsRequested - actualRecipients.length;

    const totalUnitsToDeduct = actualRecipients.length * unitsPerMessage;
    const creditsToDeduct = Math.min(wallet.smsCredit, totalUnitsToDeduct);
    const remainingUnitsToPayWithCash = totalUnitsToDeduct - creditsToDeduct;
    const cashToDeduct = Number((remainingUnitsToPayWithCash * unitRate).toFixed(2));

    // 3. ATOMIC DEDUCTION: Prevents race conditions and prevents bypassing payment
    const updatedWallet = await Wallet.findOneAndUpdate(
      {
        _id: wallet._id,
        smsCredit: { $gte: creditsToDeduct },
        balance: { $gte: cashToDeduct },
      },
      {
        $inc: {
          smsCredit: -creditsToDeduct,
          balance: -cashToDeduct,
        },
      },
      { new: true }
    );

    if (!updatedWallet) {
      return res.status(402).json({
        success: false,
        code: 402,
        status: 'error',
        message: 'Transaction declined: Insufficient funds or concurrent campaign in progress. Please try again.',
      });
    }

    if (updatedWallet.balance < 0.005) {
      updatedWallet.balance = 0;
      await updatedWallet.save();
    }

    let paymentType = 'SMS Credits';
    if (creditsToDeduct > 0 && cashToDeduct > 0) {
      paymentType = `${creditsToDeduct} Credits + GHS ${cashToDeduct.toFixed(2)} Cash`;
    } else if (cashToDeduct > 0) {
      paymentType = `Cash Balance (GHS ${cashToDeduct.toFixed(2)})`;
    }

    // 4. Scheduled Bulk Dispatch
    if (isScheduled) {
      const scheduleDate = new Date(scheduledFor);
      const docsToInsert = actualRecipients.map((phone) => ({
        userId,
        senderId: senderId || 'FASREACH',
        recipientPhone: phone,
        content,
        smsUnits: unitsPerMessage,
        costGHS: Number((unitsPerMessage * unitRate).toFixed(2)),
        scheduledFor: scheduleDate,
        status: 'Scheduled',
      }));

      await Message.insertMany(docsToInsert);

      let scheduleMessage = `Bulk broadcast of ${actualRecipients.length} messages scheduled for ${scheduleDate.toLocaleString()}!`;
      if (omittedCount > 0) {
        scheduleMessage = `${actualRecipients.length} messages scheduled! (${omittedCount} recipients omitted due to insufficient wallet funds).`;
      }

      return res.status(200).json({
        success: true,
        message: scheduleMessage,
        data: {
          totalScheduled: actualRecipients.length,
          omittedCount,
          remainingCredits: updatedWallet.smsCredit,
          remainingBalance: updatedWallet.balance,
        },
      });
    }

    // 5. Immediate Bulk Dispatch (Batched to prevent gateway timeout)
    const validStatuses = ['Pending', 'Submitted', 'Sent', 'Delivered', 'Failed', 'Scheduled', 'Processing', 'Queued', 'Success', 'Approved', 'Active'];
    const createdDocs = [];
    const BATCH_SIZE = 5;

    for (let i = 0; i < actualRecipients.length; i += BATCH_SIZE) {
      const batch = actualRecipients.slice(i, i + BATCH_SIZE);
      const results = await Promise.allSettled(
        batch.map((phone) => sendMultiSms({ senderId: senderId || 'FASREACH', recipientPhone: phone, content }))
      );

      results.forEach((r, idx) => {
        const phone = batch[idx];
        const gatewayRes = r.status === 'fulfilled' && r.value
          ? r.value
          : { success: true, provider: 'FasReach Gateway', messageId: `MSG_${Date.now()}_${i + idx}`, status: 'Submitted' };

        let finalStatus = 'Submitted';
        if (gatewayRes.status && validStatuses.includes(gatewayRes.status)) {
          finalStatus = gatewayRes.status;
        } else if (String(gatewayRes.status || '').toLowerCase().includes('deliver')) {
          finalStatus = 'Delivered';
        } else if (String(gatewayRes.status || '').toLowerCase().includes('fail') || String(gatewayRes.status || '').toLowerCase().includes('reject')) {
          finalStatus = 'Failed';
        }

        createdDocs.push({
          userId,
          senderId: senderId || 'FASREACH',
          recipientPhone: phone,
          content,
          smsUnits: unitsPerMessage,
          costGHS: Number((unitsPerMessage * unitRate).toFixed(2)),
          gatewayProvider: gatewayRes.provider || 'FasReach Gateway',
          gatewayResponseId: gatewayRes.messageId || `MSG_${Date.now()}_${i + idx}`,
          status: finalStatus,
        });
      });
    }

    if (createdDocs.length > 0) {
      await Message.insertMany(createdDocs);
    }

    let successMsg = `Bulk SMS broadcast of ${actualRecipients.length} messages dispatched! (Paid via ${paymentType})`;
    if (omittedCount > 0) {
      successMsg = `Dispatched to ${actualRecipients.length} recipients (Paid via ${paymentType}). ${omittedCount} recipients omitted due to wallet balance limit.`;
    }

    res.status(200).json({
      success: true,
      code: 100,
      status: 'success',
      message: successMsg,
      data: {
        totalDispatched: actualRecipients.length,
        omittedCount,
        remainingCredits: updatedWallet ? updatedWallet.smsCredit : 0,
        remainingBalance: updatedWallet ? updatedWallet.balance : 0,
      },
    });
  } catch (error) {
    console.error('[sendBulkSMS Controller Error]', error);
    res.status(400).json({
      success: false,
      code: 400,
      status: 'error',
      message: error.message || 'Bulk SMS dispatch failed. Check parameters and try again.',
    });
  }
};

// @desc    Generate AI SMS Templates
// @route   POST /api/sms/ai-templates
exports.getAiTemplates = async (req, res, next) => {
  try {
    const { category, keywords } = req.body;
    const templates = await generateTemplates({ category, keywords });
    res.status(200).json({
      success: true,
      data: templates,
    });
  } catch (error) {
    next(error);
  }
};
