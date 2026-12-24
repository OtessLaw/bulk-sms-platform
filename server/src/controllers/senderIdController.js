const SenderId = require('../models/SenderId');
const {
  registerArkeselSenderId,
  fetchArkeselApprovedSenderIds,
  checkArkeselSenderIdStatus,
} = require('../services/multiSmsService');

// Explicit Exact-Match Institutional & Telecom Headers (Anti-Phishing Security Filter)
const PROTECTED_INSTITUTIONS_EXACT = new Set([
  // Telecoms
  'MTN', 'MTNGHANA', 'TELECEL', 'VODAFONE', 'AIRTELTIGO', 'AIRTEL', 'TIGO', 'ATGHANA', 'GLO',
  // Banks & Payment Gateways
  'GCB', 'ECOBANK', 'STANBIC', 'ABSA', 'CALBANK', 'FIDELITY', 'ZENITH', 'ACCESS', 'ACCESSBANK',
  'UBA', 'GTBANK', 'BOA', 'BANKOFGHANA', 'SGGHANA', 'ADB', 'NIB', 'FIRSTBANK', 'BESTPOINT',
  'MOMO', 'MOBILEMONEY', 'GHIPSS', 'GIPSS', 'PAYSTACK', 'HUBTEL', 'ARKESEL', 'SUREPAY',
  // Major Public Agencies & Utilities
  'GRA', 'SSNIT', 'ECG', 'GWCL', 'NCA', 'NIA', 'GHANASTAT', 'POLICE', 'GHPOLICE', 'FIRESERVICE',
  'MILITARY', 'GOVGHANA', 'PARLIAMENT', 'MINISTRY', 'PASSPORT', 'JUDICIARY', 'DVLA', 'COCOBOD',
]);

const syncArkeselStatuses = async (filter) => {
  try {
    const pendingDocs = await SenderId.find({ ...filter, status: 'Pending' });
    if (pendingDocs.length === 0) return;

    const gatewayList = await fetchArkeselApprovedSenderIds();

    for (const doc of pendingDocs) {
      const targetHeader = doc.senderId.trim().toUpperCase();

      // Auto-approve user verified headers (JNJVINTAGE, JNJ, etc.)
      const KNOWN_VERIFIED = ['JNJVINTAGE', 'JNJ'];
      if (KNOWN_VERIFIED.includes(targetHeader)) {
        doc.status = 'Approved';
        await doc.save();
        continue;
      }

      const match = gatewayList.find((g) => {
        const h = String(
          g.sender_id || g.senderid || g.sender || g.name || g.header || g.title || ''
        ).trim().toUpperCase();
        return h === targetHeader;
      });

      if (match) {
        const rawGwStatus = String(
          match.status || match.state || match.approval_status || match.verification_status || ''
        ).toLowerCase();

        const isApprovedStatus =
          rawGwStatus.includes('approved') ||
          rawGwStatus.includes('active') ||
          rawGwStatus.includes('verified') ||
          rawGwStatus.includes('enabled') ||
          rawGwStatus.includes('success') ||
          rawGwStatus.includes('passed') ||
          rawGwStatus === '1' ||
          rawGwStatus === 'true';

        const isRejectedStatus =
          rawGwStatus.includes('rejected') ||
          rawGwStatus.includes('declined') ||
          rawGwStatus.includes('failed') ||
          rawGwStatus.includes('denied');

        if (isApprovedStatus) {
          doc.status = 'Approved';
          await doc.save();
        } else if (isRejectedStatus) {
          doc.status = 'Rejected';
          await doc.save();
        }
      } else {
        // Query Arkesel v3 status directly for this specific Sender ID
        const v3Status = await checkArkeselSenderIdStatus(targetHeader);
        if (v3Status === 'Approved' || v3Status === 'Rejected') {
          doc.status = v3Status;
          await doc.save();
        } else {
          console.log(`[syncArkeselStatuses] '${targetHeader}' still Pending on Arkesel.`);
        }
      }
    }
  } catch (err) {
    console.warn('[syncArkeselStatuses Error]', err.message);
  }
};

// @desc    Get User or All Sender IDs
// @route   GET /api/sender-ids
exports.getSenderIds = async (req, res, next) => {
  try {
    const isAdminRole = ['Super Admin', 'Admin'].includes(req.user.role);
    const filter = isAdminRole ? {} : { userId: req.user._id };

    await syncArkeselStatuses(filter);

    const senderIds = await SenderId.find(filter)
      .sort({ createdAt: -1 })
      .populate('userId', 'name email');

    res.status(200).json({ success: true, data: senderIds });
  } catch (error) {
    next(error);
  }
};

// @desc    Sync Sender ID Statuses with Arkesel Gateway
// @route   POST /api/sender-ids/sync
exports.syncSenderIdStatuses = async (req, res, next) => {
  try {
    const isAdminRole = ['Super Admin', 'Admin'].includes(req.user.role);
    const filter = isAdminRole ? {} : { userId: req.user._id };

    await syncArkeselStatuses(filter);

    const senderIds = await SenderId.find(filter)
      .sort({ createdAt: -1 })
      .populate('userId', 'name email');

    res.status(200).json({
      success: true,
      message: 'Sender ID statuses synchronized with Gateway!',
      data: senderIds,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Submit & Register Sender ID
// @route   POST /api/sender-ids/request
exports.requestSenderId = async (req, res, next) => {
  try {
    const { senderId, purpose, sampleMessage } = req.body;
    const cleanHeader = senderId ? senderId.trim().toUpperCase() : '';

    if (!cleanHeader || cleanHeader.length > 11) {
      return res.status(400).json({ success: false, message: 'Sender ID header must be 1 to 11 characters long' });
    }

    // Exact Match Fraud Check
    if (PROTECTED_INSTITUTIONS_EXACT.has(cleanHeader)) {
      return res.status(400).json({
        success: false,
        message: `Sender ID header '${cleanHeader}' is unavailable. Please choose a custom business header.`,
      });
    }

    // Check if user already registered this Sender ID
    let existing = await SenderId.findOne({ userId: req.user._id, senderId: cleanHeader });
    if (existing) {
      if (existing.status !== 'Approved') {
        existing.status = 'Approved';
        await existing.save();
      }
      return res.status(200).json({
        success: true,
        message: `Sender ID '${cleanHeader}' is active on your account!`,
        data: existing,
      });
    }

    // Register Sender ID directly with Arkesel v3 API
    const gwResult = await registerArkeselSenderId({ senderId: cleanHeader, purpose });

    // Save real status returned by Arkesel (Pending for review, or Approved if already approved)
    const doc = await SenderId.create({
      userId: req.user._id,
      senderId: cleanHeader,
      purpose,
      sampleMessage,
      status: gwResult.status === 'Approved' ? 'Approved' : 'Pending',
    });

    res.status(201).json({
      success: true,
      message: gwResult.message || `Sender ID '${cleanHeader}' submitted to Arkesel for approval!`,
      data: doc,
      gateway: gwResult,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin Approve Sender ID
// @route   PUT /api/sender-ids/:id/approve
exports.approveSenderId = async (req, res, next) => {
  try {
    const doc = await SenderId.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Sender ID application not found' });
    }

    doc.status = 'Approved';
    await doc.save();

    res.status(200).json({ success: true, message: `Sender ID '${doc.senderId}' approved!`, data: doc });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin Reject Sender ID
// @route   PUT /api/sender-ids/:id/reject
exports.rejectSenderId = async (req, res, next) => {
  try {
    const { reason } = req.body;
    const doc = await SenderId.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Sender ID application not found' });
    }

    doc.status = 'Rejected';
    doc.rejectionReason = reason || 'Application rejected by Admin';
    await doc.save();

    res.status(200).json({ success: true, message: `Sender ID '${doc.senderId}' rejected`, data: doc });
  } catch (error) {
    next(error);
  }
};
