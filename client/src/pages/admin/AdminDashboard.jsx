import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import API from '../../services/api';
import toast from 'react-hot-toast';
import { ShieldAlert, Users, Wallet, Send, TrendingUp, Activity, RefreshCw, ShieldCheck, Mail, Phone, Sparkles } from 'lucide-react';

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [resetting, setResetting] = useState(false);
  const [otpMethod, setOtpMethod] = useState('EMAIL');
  const [savingOtp, setSavingOtp] = useState(false);

  useEffect(() => {
    fetchStats();
    fetchOtpSetting();
  }, []);

  const fetchOtpSetting = async () => {
    try {
      const res = await API.get('/admin/otp-setting');
      if (res.data.success) {
        setOtpMethod(res.data.data.method || 'EMAIL');
      }
    } catch (err) {
      console.error('Failed to load OTP setting', err);
    }
  };

  const handleToggleOtp = async (newMethod) => {
    if (savingOtp || newMethod === otpMethod) return;
    setSavingOtp(true);
    try {
      const res = await API.post('/admin/otp-setting', { method: newMethod });
      if (res.data.success) {
        setOtpMethod(res.data.data.method);
        toast.success(res.data.message);
      }
    } catch (err) {
      toast.error('Failed to update OTP delivery mode');
    } finally {
      setSavingOtp(false);
    }
  };

  const fetchStats = async () => {
    try {
      const res = await API.get('/admin/stats');
      if (res.data.success) {
        setStats(res.data.data);
      }
    } catch (err) {
      console.error('Failed to load admin stats', err);
    }
  };

  const handleResetDemoBalances = async () => {
    if (!window.confirm('Reset demo accounts (admin@bulksms.com and user@bulksms.com) to clean 0.00 cash balances in Atlas?')) return;
    setResetting(true);
    try {
      const res = await API.post('/admin/reset-demo-balances');
      if (res.data.success) {
        toast.success(res.data.message);
        fetchStats();
      }
    } catch (err) {
      toast.error('Failed to reset demo balances');
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <ShieldAlert className="w-6 h-6 text-[#D4AF6A]" /> Super Admin Control Portal
          </h1>
          <p className="text-xs text-[#AEB4BC]">Platform-wide stats, revenue, user management, and gateway monitoring</p>
        </div>

        <button
          onClick={handleResetDemoBalances}
          disabled={resetting}
          className="bg-[#2A3038] hover:bg-[#D4AF6A]/20 border border-[rgba(212,175,106,0.3)] text-[#D4AF6A] font-bold text-xs px-4 py-2.5 rounded-xl flex items-center space-x-2 shrink-0 disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          <span>{resetting ? 'Resetting...' : 'Reset Demo Balances to GHS 0.00'}</span>
        </button>
      </div>

      {/* OTP Delivery Toggle Bar */}
      <div className="bg-[#2A3038]/70 backdrop-blur-md border border-[rgba(212,175,106,0.25)] rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xl">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 rounded-xl bg-[#D4AF6A]/10 border border-[#D4AF6A]/30 flex items-center justify-center text-[#D4AF6A] shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-xs font-bold text-white">Sign-Up OTP Delivery Mode</span>
              <span className="text-[10px] font-bold text-[#D4AF6A] bg-[#D4AF6A]/15 border border-[#D4AF6A]/30 px-2 py-0.5 rounded-full">
                Active: {otpMethod === 'EMAIL' ? 'Email OTP Only' : otpMethod === 'SMS' ? 'SMS OTP Only' : 'Both (Email & SMS)'}
              </span>
            </div>
            <p className="text-[11px] text-[#AEB4BC] mt-0.5">
              Toggle whether users receive 6-digit registration codes via Email (Brevo - zero SMS cost) or SMS (Arkesel gateway)
            </p>
          </div>
        </div>

        <div className="inline-flex bg-[#1E232B] p-1 rounded-xl border border-[rgba(212,175,106,0.2)] shrink-0 self-start md:self-auto">
          <button
            type="button"
            onClick={() => handleToggleOtp('EMAIL')}
            disabled={savingOtp}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center space-x-1.5 cursor-pointer ${
              otpMethod === 'EMAIL'
                ? 'bg-gradient-to-r from-[#D4AF6A] to-[#B88E3E] text-black shadow-md'
                : 'text-[#AEB4BC] hover:text-white'
            }`}
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Email OTP</span>
          </button>
          <button
            type="button"
            onClick={() => handleToggleOtp('SMS')}
            disabled={savingOtp}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center space-x-1.5 cursor-pointer ${
              otpMethod === 'SMS'
                ? 'bg-gradient-to-r from-[#D4AF6A] to-[#B88E3E] text-black shadow-md'
                : 'text-[#AEB4BC] hover:text-white'
            }`}
          >
            <Phone className="w-3.5 h-3.5" />
            <span>SMS OTP</span>
          </button>
          <button
            type="button"
            onClick={() => handleToggleOtp('BOTH')}
            disabled={savingOtp}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center space-x-1.5 cursor-pointer ${
              otpMethod === 'BOTH'
                ? 'bg-gradient-to-r from-[#D4AF6A] to-[#B88E3E] text-black shadow-md'
                : 'text-[#AEB4BC] hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Both</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-[#2A3038]/70 backdrop-blur-md border border-[#D4AF6A]/30 rounded-3xl p-6 shadow-2xl">
          <span className="text-xs font-semibold text-[#AEB4BC] uppercase tracking-wider block mb-2">Total Users</span>
          <div className="text-3xl font-extrabold text-white">{stats?.totalUsers || 0}</div>
          <span className="text-xs text-emerald-400 mt-2 block">{stats?.activeUsers || 0} Active Accounts</span>
        </div>

        <div className="bg-[#2A3038]/70 backdrop-blur-md border border-[#D4AF6A]/30 rounded-3xl p-6 shadow-2xl">
          <span className="text-xs font-semibold text-[#AEB4BC] uppercase tracking-wider block mb-2">Total Revenue</span>
          <div className="text-3xl font-extrabold text-[#D4AF6A]">GHS {stats?.totalRevenue?.toFixed(2) || '0.00'}</div>
          <span className="text-xs text-[#AEB4BC] mt-2 block">Paystack Verified</span>
        </div>

        <div className="bg-[#2A3038]/70 backdrop-blur-md border border-[#D4AF6A]/30 rounded-3xl p-6 shadow-2xl">
          <span className="text-xs font-semibold text-[#AEB4BC] uppercase tracking-wider block mb-2">Platform Wallet Funds</span>
          <div className="text-3xl font-extrabold text-[#E7D3A4]">GHS {stats?.totalWalletBalance?.toFixed(2) || '0.00'}</div>
          <span className="text-xs text-[#AEB4BC] mt-2 block">User Balances Combined</span>
        </div>

        <Link
          to="/admin/delivery-reports"
          className="bg-[#2A3038]/70 hover:bg-[#2A3038] hover:border-[#D4AF6A] transition-all backdrop-blur-md border border-[#D4AF6A]/30 rounded-3xl p-6 shadow-2xl block group cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#AEB4BC] uppercase tracking-wider block mb-2">Total SMS Dispatched</span>
            <span className="text-[10px] text-[#D4AF6A] group-hover:underline font-bold">View Delivery Logs →</span>
          </div>
          <div className="text-3xl font-extrabold text-white">{stats?.totalSMS || 0}</div>
          <span className="text-xs text-emerald-400 mt-2 block">Multi-Gateway Live Reports</span>
        </Link>
      </div>
    </div>
  );
}
