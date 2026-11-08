const axios = require('axios');
const SystemSetting = require('../models/SystemSetting');

const getPaystackSecretKey = async () => {
  const dbKey = await SystemSetting.findOne({ key: 'PAYSTACK_SECRET_KEY' });
  if (dbKey && dbKey.value) {
    return dbKey.value;
  }
  return process.env.PAYSTACK_SECRET_KEY || 'sk_test_mock_paystack_secret_key';
};

exports.initializePayment = async ({ email, amount, reference, callbackUrl, metadata }) => {
  const PAYSTACK_SECRET = await getPaystackSecretKey();

  if (!PAYSTACK_SECRET || PAYSTACK_SECRET.startsWith('sk_test_mock')) {
    console.log(`[Paystack Mock] Initializing payment ref: ${reference} for ${amount} GHS`);
    return {
      status: true,
      data: {
        authorization_url: `${callbackUrl}?reference=${reference}&status=success`,
        access_code: `mock_code_${Date.now()}`,
        reference,
      },
    };
  }

  try {
    const res = await axios.post(
      'https://api.paystack.co/transaction/initialize',
      {
        email,
        amount: Math.round(amount * 100),
        reference,
        callback_url: callbackUrl,
        metadata,
      },
      {
        headers: {
          Authorization: `Bearer ${PAYSTACK_SECRET}`,
          'Content-Type': 'application/json',
        },
      }
    );
    return res.data;
  } catch (err) {
    throw new Error(err.response?.data?.message || 'Paystack initialization failed');
  }
};

exports.verifyPayment = async (reference) => {
  const PAYSTACK_SECRET = await getPaystackSecretKey();

  const isMockKey = !PAYSTACK_SECRET || PAYSTACK_SECRET.startsWith('sk_test_mock') || PAYSTACK_SECRET === 'sk_test_paystack_fasreach_demo_key';

  if (isMockKey) {
    if (process.env.NODE_ENV === 'production') {
      console.error('[Paystack Security Alert] Real Paystack Secret Key is NOT configured in production! Refusing to auto-verify payment.');
      return {
        status: false,
        message: 'Live Paystack API key is not configured on the platform. Please contact administration.',
      };
    }

    console.log(`[Paystack Mock Notice] Running in non-production mode with test key for ref: ${reference}`);
    return {
      status: true,
      data: {
        status: 'success',
        reference,
        amount: 1000,
      },
    };
  }

  try {
    const res = await axios.get(`https://api.paystack.co/transaction/verify/${reference}`, {
      headers: {
        Authorization: `Bearer ${PAYSTACK_SECRET}`,
      },
    });
    return res.data;
  } catch (err) {
    throw new Error(err.response?.data?.message || 'Paystack verification failed');
  }
};
