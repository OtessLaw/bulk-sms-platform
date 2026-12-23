const express = require('express');
const router = express.Router();
const { register, login, verifyAdminOtp, getMe, verifyEmail, resendVerificationCode, forgotPassword, resetPassword, getPublicOtpMethod } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

router.post('/register', register);
router.post('/login', login);
router.post('/verify-admin-otp', verifyAdminOtp);
router.post('/verify-email', verifyEmail);
router.post('/resend-verification', resendVerificationCode);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);
router.get('/otp-method', getPublicOtpMethod);
router.get('/me', protect, getMe);

module.exports = router;
