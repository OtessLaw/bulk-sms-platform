import React, { useState, useEffect } from 'react';
import API from '../../services/api';
import toast from 'react-hot-toast';
import {
  FileBarChart2,
  CheckCircle2,
  RefreshCw,
  Clock,
  AlertTriangle,
  Calendar,
  Search,
  Filter,
  User,
  Phone,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  Send,
  Eye,
  Check,
  X,
  Layers,
} from 'lucide-react';

export default function AdminDeliveryReports() {
  const [messages, setMessages] = useState([]);
  const [counts, setCounts] = useState({
    all: 0,
    delivered: 0,
    pending: 0,
    failed: 0,
    scheduled: 0,
    deliveryRate: '100.0',
  });
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 50,
    pages: 1,
  });

  const [activeGroup, setActiveGroup] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [senderFilter, setSenderFilter] = useState('');
  const [loading, setLoading] = useState(false);
  const [selectedMessage, setSelectedMessage] = useState(null);

  useEffect(() => {
    fetchAdminReports(1);
  }, [activeGroup]);

  const fetchAdminReports = async (page = 1) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '50',
      });

      if (activeGroup !== 'All') {
        params.append('status', activeGroup);
      }
      if (searchTerm.trim()) {
        params.append('search', searchTerm.trim());
      }
      if (senderFilter.trim()) {
        params.append('senderId', senderFilter.trim());
      }

      const res = await API.get(`/admin/delivery-reports?${params.toString()}`);
      if (res.data.success) {
        setMessages(res.data.data.messages || []);
        setCounts(res.data.data.counts || {});
        setPagination(res.data.data.pagination || { total: 0, page: 1, limit: 50, pages: 1 });
      }
    } catch (err) {
      console.error('Failed to fetch admin reports', err);
      toast.error('Could not load delivery reports');
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchAdminReports(1);
  };

  const handleResetFilters = () => {
    setSearchTerm('');
    setSenderFilter('');
    setActiveGroup('All');
    fetchAdminReports(1);
  };

  const getStatusBadge = (status) => {
    const s = String(status || '').toLowerCase();
    if (s.includes('deliver') || s.includes('success') || s.includes('approved')) {
      return (
        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold uppercase inline-flex items-center gap-1.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/25">
          <CheckCircle2 className="w-3 h-3 text-emerald-400" />
          <span>Delivered</span>
        </span>
      );
    }
    if (s.includes('schedule')) {
      return (
        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold uppercase inline-flex items-center gap-1.5 bg-purple-500/10 text-purple-400 border border-purple-500/25">
          <Calendar className="w-3 h-3 text-purple-400" />
          <span>Scheduled</span>
        </span>
      );
    }
    if (s.includes('fail') || s.includes('reject') || s.includes('undeliver')) {
      return (
        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold uppercase inline-flex items-center gap-1.5 bg-red-500/10 text-red-400 border border-red-500/25">
          <AlertTriangle className="w-3 h-3 text-red-400" />
          <span>Failed / Undelivered</span>
        </span>
      );
    }
    return (
      <span className="px-2.5 py-1 rounded-full text-[11px] font-bold uppercase inline-flex items-center gap-1.5 bg-yellow-500/10 text-yellow-400 border border-yellow-500/25 animate-pulse">
        <Clock className="w-3 h-3 text-yellow-400" />
        <span>{status || 'Submitted'}</span>
      </span>
    );
  };

  const tabs = [
    { id: 'All', label: 'All Dispatches', count: counts.all, color: 'text-white' },
    { id: 'Delivered', label: 'Delivered', count: counts.delivered, color: 'text-emerald-400' },
    { id: 'Pending', label: 'Pending / In Transit', count: counts.pending, color: 'text-yellow-400' },
    { id: 'Failed', label: 'Failed / Undelivered', count: counts.failed, color: 'text-red-400' },
    { id: 'Scheduled', label: 'Scheduled Queue', count: counts.scheduled, color: 'text-purple-400' },
  ];

  return (
    <div className="space-y-6 max-w-full overflow-hidden">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
            <FileBarChart2 className="w-6 h-6 text-[#D4AF6A] shrink-0" />
            <span>Platform SMS Delivery &amp; Audit Reports</span>
          </h1>
          <p className="text-xs text-[#AEB4BC] mt-0.5">
            Real-time feed of all SMS messages dispatched by users across Ghana with telco delivery verification
          </p>
        </div>

        <button
          onClick={() => fetchAdminReports(pagination.page)}
          disabled={loading}
          className="bg-[#2A3038] hover:bg-[#D4AF6A]/20 border border-[rgba(212,175,106,0.3)] text-[#D4AF6A] font-bold text-xs px-4 py-2.5 rounded-xl flex items-center space-x-2 shrink-0 cursor-pointer disabled:opacity-50 transition-all shadow-md"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>{loading ? 'Refreshing...' : 'Refresh Logs'}</span>
        </button>
      </div>

      {/* Metric Cards Banner */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5">
        <div className="bg-[#2A3038]/70 backdrop-blur-md border border-[rgba(212,175,106,0.25)] rounded-2xl p-4 shadow-xl">
          <span className="text-[10px] text-[#AEB4BC] uppercase font-bold tracking-wider block">Total Dispatched</span>
          <div className="text-2xl font-black text-white mt-1">{counts.all.toLocaleString()}</div>
          <span className="text-[10px] text-[#D4AF6A] mt-1 block">Platform-wide</span>
        </div>

        <div className="bg-[#2A3038]/70 backdrop-blur-md border border-emerald-500/25 rounded-2xl p-4 shadow-xl">
          <span className="text-[10px] text-emerald-400 uppercase font-bold tracking-wider block">Delivered</span>
          <div className="text-2xl font-black text-emerald-400 mt-1">{counts.delivered.toLocaleString()}</div>
          <span className="text-[10px] text-[#AEB4BC] mt-1 block">{counts.deliveryRate}% Success Rate</span>
        </div>

        <div className="bg-[#2A3038]/70 backdrop-blur-md border border-yellow-500/25 rounded-2xl p-4 shadow-xl">
          <span className="text-[10px] text-yellow-400 uppercase font-bold tracking-wider block">Pending / Sending</span>
          <div className="text-2xl font-black text-yellow-400 mt-1">{counts.pending.toLocaleString()}</div>
          <span className="text-[10px] text-[#AEB4BC] mt-1 block">Awaiting receipt</span>
        </div>

        <div className="bg-[#2A3038]/70 backdrop-blur-md border border-red-500/25 rounded-2xl p-4 shadow-xl">
          <span className="text-[10px] text-red-400 uppercase font-bold tracking-wider block">Failed / Undelivered</span>
          <div className="text-2xl font-black text-red-400 mt-1">{counts.failed.toLocaleString()}</div>
          <span className="text-[10px] text-red-400/80 mt-1 block">Invalid / Telco Error</span>
        </div>

        <div className="bg-[#2A3038]/70 backdrop-blur-md border border-purple-500/25 rounded-2xl p-4 shadow-xl col-span-2 sm:col-span-1">
          <span className="text-[10px] text-purple-400 uppercase font-bold tracking-wider block">Scheduled</span>
          <div className="text-2xl font-black text-purple-400 mt-1">{counts.scheduled.toLocaleString()}</div>
          <span className="text-[10px] text-[#AEB4BC] mt-1 block">Future broadcasts</span>
        </div>
      </div>

      {/* Interactive Status Grouping Filter Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[rgba(212,175,106,0.15)] pb-3">
        {tabs.map((tab) => {
          const isActive = activeGroup === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveGroup(tab.id)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                isActive
                  ? 'bg-gradient-to-r from-[#D4AF6A] to-[#B88E3E] text-black shadow-lg scale-100'
                  : 'bg-[#2A3038]/70 text-[#AEB4BC] hover:text-white hover:bg-[#2A3038] border border-[rgba(212,175,106,0.15)]'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] ${
                  isActive ? 'bg-black/20 text-black font-extrabold' : 'bg-[#1E232B] text-[#AEB4BC]'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search & Filter Toolbar */}
      <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-6 relative">
          <Search className="w-4 h-4 text-[#AEB4BC] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search by recipient phone, sender ID, content keyword or message ID..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-[#2A3038]/80 border border-[rgba(212,175,106,0.2)] rounded-xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-[#AEB4BC] focus:outline-none focus:border-[#D4AF6A]"
          />
        </div>

        <div className="sm:col-span-4 relative">
          <Filter className="w-4 h-4 text-[#AEB4BC] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Filter by Sender ID..."
            value={senderFilter}
            onChange={(e) => setSenderFilter(e.target.value)}
            className="w-full bg-[#2A3038]/80 border border-[rgba(212,175,106,0.2)] rounded-xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-[#AEB4BC] focus:outline-none focus:border-[#D4AF6A]"
          />
        </div>

        <div className="sm:col-span-2 flex items-center gap-2">
          <button
            type="submit"
            className="flex-1 bg-[#D4AF6A] hover:bg-[#c49a4a] text-black font-bold text-xs py-2.5 rounded-xl transition-all shadow-md cursor-pointer"
          >
            Filter
          </button>
          {(searchTerm || senderFilter || activeGroup !== 'All') && (
            <button
              type="button"
              onClick={handleResetFilters}
              title="Reset Filters"
              className="px-3 py-2.5 bg-[#2A3038] hover:bg-white/10 text-[#AEB4BC] hover:text-white rounded-xl border border-[#444] transition-all cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </form>

      {/* Main Delivery Table */}
      <div className="bg-[#2A3038]/70 backdrop-blur-md border border-[rgba(212,175,106,0.2)] rounded-3xl p-4 sm:p-6 shadow-2xl space-y-4 max-w-full overflow-hidden">
        <div className="flex items-center justify-between text-xs text-[#AEB4BC]">
          <span>
            Showing <strong className="text-white">{messages.length}</strong> of{' '}
            <strong className="text-white">{pagination.total}</strong> records
          </span>
          {pagination.pages > 1 && (
            <span>
              Page <strong className="text-white">{pagination.page}</strong> of{' '}
              <strong className="text-white">{pagination.pages}</strong>
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[rgba(212,175,106,0.15)] font-semibold text-[#AEB4BC] uppercase tracking-wider">
                <th className="pb-3 px-3">Sender &amp; Account</th>
                <th className="pb-3 px-3">Sender ID</th>
                <th className="pb-3 px-3">Recipient</th>
                <th className="pb-3 px-3">Message Content</th>
                <th className="pb-3 px-3">Cost / Units</th>
                <th className="pb-3 px-3">Delivery Status</th>
                <th className="pb-3 px-3">Gateway ID</th>
                <th className="pb-3 px-3 text-right">Date &amp; Time</th>
                <th className="pb-3 px-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(212,175,106,0.1)] text-white">
              {messages.length > 0 ? (
                messages.map((m) => {
                  const userObj = m.userId || {};
                  return (
                    <tr key={m._id} className="hover:bg-[#1E232B]/50 transition-colors">
                      {/* Sender User */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-[#D4AF6A]/10 border border-[#D4AF6A]/30 flex items-center justify-center text-[#D4AF6A] font-bold text-[10px] shrink-0">
                            {userObj.name ? userObj.name.charAt(0).toUpperCase() : 'U'}
                          </div>
                          <div>
                            <div className="font-bold text-white text-xs">{userObj.name || 'Anonymous User'}</div>
                            <div className="text-[10px] text-[#AEB4BC]">{userObj.email || 'No email recorded'}</div>
                          </div>
                        </div>
                      </td>

                      {/* Sender ID */}
                      <td className="py-3 px-3 font-extrabold text-[#D4AF6A] whitespace-nowrap">
                        <span className="bg-[#1E232B] px-2 py-0.5 rounded-md border border-[rgba(212,175,106,0.2)]">
                          {m.senderId}
                        </span>
                      </td>

                      {/* Recipient Phone */}
                      <td className="py-3 px-3 font-mono text-white whitespace-nowrap">
                        {m.recipientPhone}
                      </td>

                      {/* Message Content Preview */}
                      <td className="py-3 px-3 max-w-xs truncate text-[#AEB4BC]" title={m.content}>
                        {m.content}
                      </td>

                      {/* Cost & Units */}
                      <td className="py-3 px-3 whitespace-nowrap text-xs">
                        <div className="text-white font-mono font-bold">{m.smsUnits || 1} Unit</div>
                        <div className="text-[10px] text-[#AEB4BC]">GHS {(m.costGHS || 0.04).toFixed(2)}</div>
                      </td>

                      {/* Status Badge */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        {getStatusBadge(m.status)}
                      </td>

                      {/* Gateway Response ID */}
                      <td className="py-3 px-3 font-mono text-[10px] text-[#AEB4BC] whitespace-nowrap">
                        {m.gatewayResponseId ? (
                          <span className="truncate block max-w-[120px]">{m.gatewayResponseId}</span>
                        ) : (
                          <span className="italic opacity-50">Local ID</span>
                        )}
                      </td>

                      {/* Dispatched Date */}
                      <td className="py-3 px-3 text-right text-[#AEB4BC] whitespace-nowrap text-[11px]">
                        <div>{new Date(m.createdAt).toLocaleDateString()}</div>
                        <div className="text-[10px] text-[#70757D]">
                          {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </div>
                      </td>

                      {/* Inspect Action */}
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedMessage(m)}
                          className="p-1.5 rounded-lg bg-[#1E232B] hover:bg-[#D4AF6A]/20 text-[#AEB4BC] hover:text-[#D4AF6A] transition-colors"
                          title="View Message Details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="9" className="py-10 text-center text-[#AEB4BC]">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <FileBarChart2 className="w-8 h-8 text-[#AEB4BC]/40" />
                      <p className="text-sm font-semibold">No dispatch logs match your selected filter.</p>
                      <button
                        onClick={handleResetFilters}
                        className="text-xs text-[#D4AF6A] hover:underline cursor-pointer"
                      >
                        Reset filters to view all records
                      </button>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Navigation */}
        {pagination.pages > 1 && (
          <div className="flex items-center justify-between pt-4 border-t border-[rgba(212,175,106,0.15)]">
            <button
              onClick={() => fetchAdminReports(pagination.page - 1)}
              disabled={pagination.page <= 1 || loading}
              className="px-3.5 py-1.5 rounded-xl bg-[#1E232B] border border-[rgba(212,175,106,0.2)] text-xs text-white flex items-center gap-1.5 disabled:opacity-40 hover:bg-[#2A3038] transition-all cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Previous</span>
            </button>

            <span className="text-xs text-[#AEB4BC]">
              Page <strong className="text-white">{pagination.page}</strong> of{' '}
              <strong className="text-white">{pagination.pages}</strong>
            </span>

            <button
              onClick={() => fetchAdminReports(pagination.page + 1)}
              disabled={pagination.page >= pagination.pages || loading}
              className="px-3.5 py-1.5 rounded-xl bg-[#1E232B] border border-[rgba(212,175,106,0.2)] text-xs text-white flex items-center gap-1.5 disabled:opacity-40 hover:bg-[#2A3038] transition-all cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Modal Inspector for Individual Message */}
      {selectedMessage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-[#1E232B] border border-[rgba(212,175,106,0.3)] rounded-3xl max-w-lg w-full p-6 shadow-2xl relative space-y-4 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-[rgba(212,175,106,0.2)]">
              <div className="flex items-center gap-2">
                <FileBarChart2 className="w-5 h-5 text-[#D4AF6A]" />
                <h3 className="text-sm font-bold text-white">Message Dispatch Audit</h3>
              </div>
              <button
                onClick={() => setSelectedMessage(null)}
                className="p-1 rounded-full text-[#AEB4BC] hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="flex justify-between items-center py-1.5 border-b border-white/5">
                <span className="text-[#AEB4BC]">Delivery Status:</span>
                <div>{getStatusBadge(selectedMessage.status)}</div>
              </div>

              <div className="flex justify-between items-center py-1.5 border-b border-white/5">
                <span className="text-[#AEB4BC]">Sender User:</span>
                <span className="text-white font-bold">
                  {selectedMessage.userId?.name || 'User'} ({selectedMessage.userId?.email || 'N/A'})
                </span>
              </div>

              <div className="flex justify-between items-center py-1.5 border-b border-white/5">
                <span className="text-[#AEB4BC]">Sender ID:</span>
                <span className="text-[#D4AF6A] font-bold">{selectedMessage.senderId}</span>
              </div>

              <div className="flex justify-between items-center py-1.5 border-b border-white/5">
                <span className="text-[#AEB4BC]">Recipient Phone:</span>
                <span className="text-white font-mono font-bold">{selectedMessage.recipientPhone}</span>
              </div>

              <div className="flex justify-between items-center py-1.5 border-b border-white/5">
                <span className="text-[#AEB4BC]">SMS Units &amp; Cost:</span>
                <span className="text-white">
                  {selectedMessage.smsUnits || 1} Unit(s) • GHS {(selectedMessage.costGHS || 0.04).toFixed(2)}
                </span>
              </div>

              <div className="flex justify-between items-center py-1.5 border-b border-white/5">
                <span className="text-[#AEB4BC]">Gateway Provider:</span>
                <span className="text-white font-medium">{selectedMessage.gatewayProvider || 'Arkesel Direct'}</span>
              </div>

              <div className="flex justify-between items-center py-1.5 border-b border-white/5">
                <span className="text-[#AEB4BC]">Gateway Tracking ID:</span>
                <span className="text-[#AEB4BC] font-mono select-all">
                  {selectedMessage.gatewayResponseId || 'None'}
                </span>
              </div>

              <div className="flex justify-between items-center py-1.5 border-b border-white/5">
                <span className="text-[#AEB4BC]">Dispatched At:</span>
                <span className="text-white">
                  {new Date(selectedMessage.createdAt).toLocaleString()}
                </span>
              </div>

              <div className="pt-2">
                <span className="text-[#AEB4BC] block mb-1">Message Content:</span>
                <div className="bg-[#12151b] p-3 rounded-xl border border-[rgba(212,175,106,0.15)] text-white text-xs leading-relaxed max-h-36 overflow-y-auto whitespace-pre-wrap select-all">
                  {selectedMessage.content}
                </div>
              </div>
            </div>

            <div className="pt-3 flex justify-end">
              <button
                onClick={() => setSelectedMessage(null)}
                className="px-5 py-2 rounded-xl bg-[#2A3038] hover:bg-[#D4AF6A] hover:text-black text-white font-bold text-xs transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
