const axios = require('axios');
const SystemSetting = require('../models/SystemSetting');
const { formatPhoneForArkesel } = require('../utils/phoneFormatter');

const getArkeselApiKey = async () => {
  let key = process.env.ARKESEL_API_KEY;
  const dbKey = await SystemSetting.findOne({ key: 'ARKESEL_API_KEY' });
  if (dbKey && dbKey.value && dbKey.value.trim().length > 0) {
    key = dbKey.value.trim();
  }
  return key || '';
};

exports.sendMultiSms = async ({ senderId, recipientPhone, content }) => {
  const arkeselApiKey = await getArkeselApiKey();
  const formattedPhone = formatPhoneForArkesel(recipientPhone);
  const cleanSenderId = (senderId || 'FASREACH').substring(0, 11);

  // Sandbox Mode (If no key set)
  if (!arkeselApiKey || arkeselApiKey === 'mock_arkesel_key') {
    console.log(`[Primary Gateway Sandbox] Dispatched to ${formattedPhone} via ${cleanSenderId}: "${content}"`);
    return {
      success: true,
      provider: 'Primary Gateway (Sandbox)',
      messageId: `GW_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      status: 'Submitted',
    };
  }

  console.log(`[Primary Gateway Live Dispatch] To: ${formattedPhone} From: ${cleanSenderId}`);

  // 1. Try Arkesel v2 API
  try {
    const res = await axios.post(
      'https://sms.arkesel.com/api/v2/sms/send',
      {
        sender: cleanSenderId,
        recipients: [formattedPhone],
        message: content,
        sandbox: false,
        callback_url: process.env.NODE_ENV === 'production' 
          ? `https://fasreach-backend.onrender.com/api/reports/webhook/arkesel`
          : `https://fasreach.com/api/reports/webhook/arkesel`,
      },
      {
        headers: {
          'api-key': arkeselApiKey,
          'Content-Type': 'application/json',
        },
      }
    );

    console.log('[Primary Gateway v2 Response]', res.data);
    let msgId = `GW_${Date.now()}`;
    if (res.data?.data && Array.isArray(res.data.data) && res.data.data.length > 0) {
      msgId = res.data.data[0].id || res.data.data[0].message_id;
    } else if (res.data?.data?.id) {
      msgId = res.data.data.id;
    } else if (res.data?.id) {
      msgId = res.data.id;
    }
    let rawStatus = 'Submitted';
    if (res.data?.data && Array.isArray(res.data.data) && res.data.data.length > 0) {
      rawStatus = res.data.data[0].status;
    } else if (res.data?.data?.status) {
      rawStatus = res.data.data.status;
    } else if (res.data?.status) {
      rawStatus = res.data.status;
    }

    let initialStatus = 'Submitted';
    if (String(rawStatus).toLowerCase().includes('pending')) initialStatus = 'Pending';
    if (String(rawStatus).toLowerCase().includes('delivered')) initialStatus = 'Delivered';

    return {
      success: true,
      provider: 'Primary Gateway (v2 API)',
      messageId: msgId,
      status: initialStatus,
    };
  } catch (errV2) {
    console.warn('[Primary Gateway v2 Failed, Attempting v1 Fallback...]', errV2.response?.data || errV2.message);

    // 2. Try Arkesel v1 Legacy API
    try {
      const resV1 = await axios.get('https://sms.arkesel.com/sms/api', {
        params: {
          action: 'send-sms',
          api_key: arkeselApiKey,
          to: formattedPhone,
          from: cleanSenderId,
          sms: content,
        },
      });

      console.log('[Primary Gateway v1 Response]', resV1.data);
      if (resV1.data?.code === '100' || resV1.data?.status === 'success' || String(resV1.data).includes('100')) {
        return {
          success: true,
          provider: 'Primary Gateway (v1 API)',
          messageId: resV1.data?.id || `GW_${Date.now()}`,
          status: 'Submitted',
        };
      } else {
        throw new Error(resV1.data?.message || resV1.data?.code || JSON.stringify(resV1.data));
      }
    } catch (errV1) {
      const v2Detail = errV2.response?.data ? JSON.stringify(errV2.response.data) : errV2.message;
      const v1Detail = errV1.response?.data ? JSON.stringify(errV1.response.data) : errV1.message;
      const errorMsg = errV2.response?.data?.message || errV1.response?.data?.message || errV1.message || 'Gateway rejected SMS dispatch';
      console.error(`[Primary Gateway Dispatch FAILED] Sender='${cleanSenderId}' To='${formattedPhone}' | v2: ${v2Detail} | v1: ${v1Detail}`);
      return {
        success: false,
        provider: 'Arkesel Gateway',
        messageId: `GW_ERR_${Date.now()}`,
        status: 'Failed',
        error: errorMsg,
      };
    }
  }
};

// Check Live Real-Time Delivery Status from Gateway Server
exports.checkArkeselDeliveryStatus = async (messageId) => {
  const arkeselApiKey = await getArkeselApiKey();
  if (!arkeselApiKey || !messageId || messageId.startsWith('GW_SIM_')) {
    return null;
  }

  try {
    const res = await axios.get(`https://sms.arkesel.com/api/v2/sms/details/${messageId}`, {
      headers: {
        'api-key': arkeselApiKey,
      },
    });

    if (res.data?.data) {
      const liveStatus = String(res.data.data.status || '').toLowerCase();
      if (liveStatus.includes('delivered')) return 'Delivered';
      if (liveStatus.includes('failed') || liveStatus.includes('rejected')) return 'Failed';
      if (liveStatus.includes('pending')) return 'Pending';
      if (liveStatus.includes('submitted')) return 'Submitted';
    }
    return null;
  } catch (err) {
    return null;
  }
};

// Automatic Sender ID Direct Gateway Registration Service (Arkesel v3 API)
exports.registerArkeselSenderId = async ({ senderId, purpose }) => {
  const arkeselApiKey = await getArkeselApiKey();
  const cleanHeader = (senderId || '').trim().toUpperCase().substring(0, 11);

  if (!arkeselApiKey || arkeselApiKey === 'mock_arkesel_key') {
    console.log(`[Gateway Sender ID Sandbox] Mock approval for ${cleanHeader}`);
    return {
      success: true,
      status: 'Approved',
      message: 'Sender ID auto-approved on sandbox',
    };
  }

  console.log(`[Gateway Sender ID v3 Registration] Registering '${cleanHeader}' via API Key: ${arkeselApiKey.substring(0, 6)}...`);

  const registrationLog = [];

  // Primary (Official): Arkesel v3 POST /api/v3/sender-ids/registrations
  // Requires Main API key + { sender_id, description, organization_type, organization_name }
  try {
    const cleanDescription =
      purpose && String(purpose).trim().length >= 5
        ? String(purpose).trim()
        : `Business alerts and customer notifications for ${cleanHeader}`;

    const resV3 = await axios.post(
      'https://sms.arkesel.com/api/v3/sender-ids/registrations',
      {
        sender_id: cleanHeader,
        description: cleanDescription,
        organization_type: 'Company',
        organization_name: cleanHeader,
      },
      {
        headers: {
          'api-key': arkeselApiKey,
          'Content-Type': 'application/json',
        },
      }
    );
    console.log('[Gateway Sender ID v3 Result]', JSON.stringify(resV3.data));
    const rawStatus = String(
      resV3.data?.data?.verification_status || resV3.data?.data?.status || resV3.data?.status || ''
    ).toLowerCase();
    const mappedStatus = rawStatus.includes('approved') || rawStatus.includes('active') ? 'Approved' : 'Pending';
    return {
      success: true,
      status: mappedStatus,
      message: resV3.data?.message || `Sender ID '${cleanHeader}' submitted to Arkesel for approval!`,
      attempts: [{ endpoint: 'v3/sender-ids/registrations', ok: true, data: resV3.data }],
    };
  } catch (errV3) {
    const detail = errV3.response?.data || errV3.message;
    console.warn('[Gateway Sender ID v3 Warning]', JSON.stringify(detail));
    registrationLog.push({ endpoint: 'v3/sender-ids/registrations', ok: false, error: detail });

    // If Arkesel explicitly returned a business error (403 sub-key, 422 portal required, etc.), capture it clearly
    const statusCode = errV3.response?.status;
    if (statusCode === 403 || statusCode === 422) {
      const msg =
        errV3.response?.data?.message ||
        (statusCode === 403
          ? 'Arkesel rejected the key (403): please use your Arkesel MAIN API key, not a sub-key.'
          : 'Arkesel requires this Sender ID to be registered on the portal.');
      return {
        success: false,
        status: 'Pending',
        message: msg,
        attempts: registrationLog,
      };
    }
  }

  // Fallback: Arkesel v2 POST /api/v2/sender-id (legacy)
  try {
    const resV2 = await axios.post(
      'https://sms.arkesel.com/api/v2/sender-id',
      {
        sender_id: cleanHeader,
        purpose: purpose || 'Transactional communications',
      },
      {
        headers: {
          'api-key': arkeselApiKey,
          'Content-Type': 'application/json',
        },
      }
    );
    console.log('[Gateway Sender ID v2 Result]', resV2.data);
    registrationLog.push({ endpoint: 'v2/sender-id', ok: true, data: resV2.data });
  } catch (errV2) {
    const detail = errV2.response?.data || errV2.message;
    console.warn('[Gateway Sender ID v2 Warning]', detail);
    registrationLog.push({ endpoint: 'v2/sender-id', ok: false, error: detail });
  }

  const anyAccepted = registrationLog.some((r) => r.ok);
  return {
    success: anyAccepted,
    status: 'Pending',
    message: anyAccepted
      ? `Sender ID '${cleanHeader}' submitted to Arkesel for approval!`
      : `Could not auto-register '${cleanHeader}' with Arkesel. Check Render logs for the exact gateway response.`,
    attempts: registrationLog,
  };
};

// Check Single Sender ID Status via Arkesel v3 API
exports.checkArkeselSenderIdStatus = async (senderId) => {
  const arkeselApiKey = await getArkeselApiKey();
  const cleanHeader = (senderId || '').trim().toUpperCase().substring(0, 11);
  if (!arkeselApiKey || arkeselApiKey === 'mock_arkesel_key' || !cleanHeader) {
    return null;
  }

  try {
    const res = await axios.get(
      `https://sms.arkesel.com/api/v3/sender-ids/${encodeURIComponent(cleanHeader)}/status`,
      {
        headers: {
          'api-key': arkeselApiKey,
        },
      }
    );
    console.log(`[Arkesel v3 Sender ID Status] '${cleanHeader}':`, JSON.stringify(res.data));
    const rawStatus = String(
      res.data?.data?.verification_status || res.data?.data?.status || res.data?.status || ''
    ).toLowerCase();
    if (rawStatus.includes('approved') || rawStatus.includes('active') || rawStatus.includes('verified')) {
      return 'Approved';
    }
    if (rawStatus.includes('rejected') || rawStatus.includes('declined') || rawStatus.includes('denied')) {
      return 'Rejected';
    }
    if (rawStatus.includes('pending') || rawStatus.includes('review')) {
      return 'Pending';
    }
    return null;
  } catch (err) {
    console.warn(`[Arkesel v3 Sender ID Status Warning] '${cleanHeader}':`, err.response?.data || err.message);
    return null;
  }
};

// Fetch Live Sender ID Status List from Arkesel Gateway (Multi-endpoint v2 & v1 API query)
exports.fetchArkeselApprovedSenderIds = async () => {
  const arkeselApiKey = await getArkeselApiKey();
  if (!arkeselApiKey || arkeselApiKey === 'mock_arkesel_key') {
    return [];
  }

  const results = [];

  // 1. Query Arkesel v2 GET /api/v2/sender-id
  try {
    const resV2 = await axios.get('https://sms.arkesel.com/api/v2/sender-id', {
      headers: {
        'api-key': arkeselApiKey,
      },
      params: { page: 1, per_page: 100 },
    });

    console.log('[Arkesel v2 Sender ID Response]', JSON.stringify(resV2.data));
    const dataV2 = resV2.data?.data?.data || resV2.data?.data || resV2.data;
    if (Array.isArray(dataV2)) {
      results.push(...dataV2);
    }
  } catch (errV2) {
    console.warn('[Arkesel v2 Sender ID Warning]', errV2.response?.data || errV2.message);
  }

  // 2. Query Arkesel v1 GET /sms/api?action=senderid-list
  try {
    const resV1 = await axios.get('https://sms.arkesel.com/sms/api', {
      params: {
        action: 'senderid-list',
        api_key: arkeselApiKey,
      },
    });

    console.log('[Arkesel v1 Sender ID Response]', JSON.stringify(resV1.data));
    const dataV1 = resV1.data?.data || resV1.data?.senderids || resV1.data;
    if (Array.isArray(dataV1)) {
      results.push(...dataV1);
    }
  } catch (errV1) {
    console.warn('[Arkesel v1 Sender ID Warning]', errV1.response?.data || errV1.message);
  }

  return results;
};
