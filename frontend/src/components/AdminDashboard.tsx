import React, { useState, useEffect } from 'react';
import { getAnalytics, AnalyticsData, describeApiError } from '../services/api';

interface AdminDashboardProps {
  token: string;
}

const AdminDashboard: React.FC<AdminDashboardProps> = ({ token }) => {
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchAnalyticsData = React.useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const data = await getAnalytics(token);
      setAnalytics(data);
      setError(null);
    } catch (err: any) {
      setError(describeApiError(err));
      console.error('Analytics fetch error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useEffect(() => {
    fetchAnalyticsData(false);
  }, [fetchAnalyticsData]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh]">
        <div className="w-12 h-12 border-4 border-[#1558C9]/30 border-t-[#D4FF24] rounded-full animate-spin mb-4" />
        <p className="text-slate-400 text-sm font-medium">Aggregating real-time detection intelligence...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-md mx-auto my-12 p-6 bg-rose-500/10 border border-rose-500/30 text-rose-300 rounded-2xl shadow-xl">
        <p className="font-bold text-base mb-1 flex items-center space-x-2">
          <svg className="w-5 h-5 text-rose-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10"/>
            <line x1="15" y1="9" x2="9" y2="15"/>
            <line x1="9" y1="9" x2="15" y2="15"/>
          </svg>
          <span>Access Error</span>
        </p>
        <p className="text-xs text-rose-200">{error}</p>
      </div>
    );
  }

  if (!analytics) {
    return null;
  }

  const totalPredictions = analytics.total_predictions ?? 0;
  const realCount = analytics.real_predictions ?? (analytics.predictions_summary?.REAL ?? 0);
  const fakeCount = analytics.fake_predictions ?? (analytics.predictions_summary?.FAKE ?? 0);
  const riskDist = analytics.risk_distribution ?? { high: 0, medium: 0, low: 0 };
  const recentList = analytics.recent_predictions ?? [];
  const visitorTotal = analytics.visitor_count ?? 0;
  const registeredUsersCount = analytics.registered_users_count ?? 0;
  const registeredUsers = analytics.registered_users ?? [];
  const recentActivity = analytics.recent_activity ?? [];
  const sectionBreakdown = analytics.section_breakdown ?? {};
  const totalActivityEvents = analytics.total_activity_events ?? recentActivity.length;

  const riskPercent = (count: number) =>
    totalPredictions > 0 ? ((count / totalPredictions) * 100).toFixed(1) : '0';

  return (
    <div className="py-10 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pb-6 border-b border-[#1558C9]/25 gap-4">
        <div>
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-[#1558C9]/15 border border-[#1558C9]/40 text-[#D4FF24] text-xs font-semibold mb-2">
            <svg className="w-3.5 h-3.5 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
            </svg>
            <span>Security Operations Center</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-white">
            Admin <span className="font-serif italic font-semibold text-[#D4FF24]">Intelligence</span> Dashboard
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">Live monitoring of website visitors, registered users, section views, and fraud verification streams</p>
        </div>

        <button
          type="button"
          onClick={() => fetchAnalyticsData(true)}
          disabled={refreshing}
          className="px-4 py-2 rounded-xl bg-[#080B12] hover:bg-[#1558C9]/20 border border-[#1558C9]/45 hover:border-[#D4FF24]/60 text-xs font-bold text-[#D4FF24] transition flex items-center gap-2 disabled:opacity-50"
        >
          <svg className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>
          </svg>
          <span>{refreshing ? 'Refreshing...' : 'Refresh Live Feed'}</span>
        </button>
      </div>

      {/* Key Visitor & Verification KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="backdrop-blur-xl bg-[#080B12]/90 border border-[#1558C9]/40 rounded-2xl p-5 shadow-xl relative overflow-hidden">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Public Visitors</p>
          <p className="text-3xl font-extrabold text-white mt-2 font-mono">{visitorTotal}</p>
          <p className="text-[10px] text-slate-500 mt-2">Total site visits logged</p>
        </div>
        <div className="backdrop-blur-xl bg-[#080B12]/90 border border-[#1558C9]/40 rounded-2xl p-5 shadow-xl relative overflow-hidden">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Registered Users</p>
          <p className="text-3xl font-extrabold text-[#D4FF24] mt-2 font-mono">{registeredUsersCount}</p>
          <p className="text-[10px] text-slate-500 mt-2">Student &amp; user accounts</p>
        </div>
        <div className="backdrop-blur-xl bg-[#080B12]/90 border border-[#1558C9]/40 rounded-2xl p-5 shadow-xl relative overflow-hidden">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Activity Events</p>
          <p className="text-3xl font-extrabold text-[#60A5FA] mt-2 font-mono">{totalActivityEvents}</p>
          <p className="text-[10px] text-slate-500 mt-2">Pages viewed &amp; scans run</p>
        </div>
        <div className="backdrop-blur-xl bg-[#080B12]/90 border border-[#1558C9]/40 rounded-2xl p-5 shadow-xl relative overflow-hidden">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Verified Real</p>
          <p className="text-3xl font-extrabold text-[#D4FF24] mt-2 font-mono">{realCount}</p>
          <p className="text-[10px] text-slate-500 mt-2">
            {totalPredictions > 0 ? ((realCount / totalPredictions) * 100).toFixed(1) : 0}% of {totalPredictions} job checks
          </p>
        </div>
        <div className="backdrop-blur-xl bg-[#080B12]/90 border border-[#1558C9]/40 rounded-2xl p-5 shadow-xl relative overflow-hidden">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Flagged Fraudulent</p>
          <p className="text-3xl font-extrabold text-rose-400 mt-2 font-mono">{fakeCount}</p>
          <p className="text-[10px] text-slate-500 mt-2">
            {totalPredictions > 0 ? ((fakeCount / totalPredictions) * 100).toFixed(1) : 0}% fraud detection rate
          </p>
        </div>
      </div>

      {/* Risk Level Distribution Cards */}
      <div className="backdrop-blur-xl bg-[#080B12]/90 border border-[#1558C9]/40 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
        <h2 className="text-lg font-bold text-white uppercase tracking-wider flex items-center space-x-2">
          <svg className="w-5 h-5 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 3v18h18"/>
            <path d="m19 9-5 5-4-4-3 3"/>
          </svg>
          <span>Risk Classification Distribution</span>
        </h2>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* High Risk */}
          <div className="bg-[#030407] p-5 rounded-2xl border border-rose-500/30 relative">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-rose-400 uppercase tracking-wider flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                High Risk
              </span>
              <span className="text-xs font-mono text-slate-400">{riskPercent(riskDist.high)}%</span>
            </div>
            <p className="text-3xl font-extrabold text-white mt-2 font-mono">{riskDist.high}</p>
            <div className="w-full bg-slate-900 rounded-full h-1.5 mt-3 overflow-hidden">
              <div className="bg-rose-500 h-full rounded-full" style={{ width: `${riskPercent(riskDist.high)}%` }} />
            </div>
          </div>

          {/* Medium Risk */}
          <div className="bg-[#030407] p-5 rounded-2xl border border-amber-500/30 relative">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-400"></span>
                Medium Risk
              </span>
              <span className="text-xs font-mono text-slate-400">{riskPercent(riskDist.medium)}%</span>
            </div>
            <p className="text-3xl font-extrabold text-white mt-2 font-mono">{riskDist.medium}</p>
            <div className="w-full bg-slate-900 rounded-full h-1.5 mt-3 overflow-hidden">
              <div className="bg-amber-400 h-full rounded-full" style={{ width: `${riskPercent(riskDist.medium)}%` }} />
            </div>
          </div>

          {/* Low Risk */}
          <div className="bg-[#030407] p-5 rounded-2xl border border-[#D4FF24]/30 relative">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#D4FF24] uppercase tracking-wider flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#D4FF24]"></span>
                Low Risk
              </span>
              <span className="text-xs font-mono text-slate-400">{riskPercent(riskDist.low)}%</span>
            </div>
            <p className="text-3xl font-extrabold text-white mt-2 font-mono">{riskDist.low}</p>
            <div className="w-full bg-slate-900 rounded-full h-1.5 mt-3 overflow-hidden">
              <div className="bg-[#D4FF24] h-full rounded-full" style={{ width: `${riskPercent(riskDist.low)}%` }} />
            </div>
          </div>
        </div>
      </div>

      {/* WHO OPENED SAFEHIRE & WHAT THEY VIEWED */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Registered Users Directory (4 cols) */}
        <div className="lg:col-span-4 backdrop-blur-xl bg-[#080B12]/90 border border-[#1558C9]/40 rounded-3xl p-6 shadow-2xl space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">Registered Accounts ({registeredUsers.length})</h2>
            <span className="text-[10px] font-mono text-[#D4FF24] bg-[#D4FF24]/10 border border-[#D4FF24]/30 px-2 py-0.5 rounded-full">
              Students &amp; Users
            </span>
          </div>
          {registeredUsers.length === 0 ? (
            <p className="text-xs text-slate-400">No non-admin user registrations recorded yet since latest server start.</p>
          ) : (
            <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
              {registeredUsers.map((u, idx) => (
                <div key={idx} className="p-3 rounded-xl bg-[#030407] border border-[#1558C9]/25 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">{u.name}</p>
                    <p className="text-[11px] text-slate-400 truncate">{u.email}</p>
                    {u.phone && <p className="text-[10px] font-mono text-slate-500">{u.phone}</p>}
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-[9px] uppercase font-bold px-2 py-0.5 rounded-full bg-[#1558C9]/20 text-blue-300 border border-[#1558C9]/40">
                      {u.auth_provider === 'google' ? 'Google' : 'Email'}
                    </span>
                    {u.created_at && (
                      <p className="text-[10px] text-slate-500 font-mono mt-1">
                        {new Date(u.created_at).toLocaleDateString()}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Live Visitor & User Activity Stream (8 cols) */}
        <div className="lg:col-span-8 backdrop-blur-xl bg-[#080B12]/90 border border-[#1558C9]/40 rounded-3xl p-6 shadow-2xl space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">Who Opened SafeHire &amp; What They Viewed</h2>
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(sectionBreakdown).map(([sec, cnt]) => (
                <span key={sec} className="text-[10px] px-2 py-0.5 rounded-full bg-[#030407] border border-[#1558C9]/30 text-slate-300 font-mono">
                  {sec}: <strong className="text-[#D4FF24]">{cnt}</strong>
                </span>
              ))}
            </div>
          </div>

          {recentActivity.length === 0 ? (
            <p className="text-xs text-slate-400">No live visitor or user page views logged yet. Once visitors open SafeHire or scan jobs/offers, their sessions appear here in real time.</p>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-[#1558C9]/30 max-h-96 overflow-y-auto">
              <table className="w-full text-left text-xs text-slate-200">
                <thead className="bg-[#030407] text-slate-400 uppercase tracking-wider text-[10px] sticky top-0">
                  <tr>
                    <th className="px-3.5 py-3">Visitor / User</th>
                    <th className="px-3.5 py-3">Action &amp; Section Viewed</th>
                    <th className="px-3.5 py-3">Details / Result</th>
                    <th className="px-3.5 py-3">Device &amp; IP</th>
                    <th className="px-3.5 py-3">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1558C9]/20 bg-[#080B12]/60">
                  {recentActivity.map((act, idx) => (
                    <tr key={act.id || idx} className="hover:bg-[#1558C9]/10 transition">
                      <td className="px-3.5 py-3">
                        <p className="font-bold text-white">{act.user_name || 'Guest Visitor'}</p>
                        <p className="text-[10px] text-slate-400 font-mono">{act.user_email || 'Unauthenticated'}</p>
                      </td>
                      <td className="px-3.5 py-3">
                        <p className="font-semibold text-[#D4FF24]">{act.action}</p>
                        <p className="text-[11px] text-slate-300">{act.section}</p>
                      </td>
                      <td className="px-3.5 py-3 max-w-[200px]">
                        <p className="text-[11px] text-slate-300 truncate" title={act.detail}>{act.detail || '-'}</p>
                        {act.verdict && (
                          <span className={`inline-block mt-0.5 px-2 py-0.5 rounded text-[9px] font-bold uppercase ${
                            act.verdict === 'FAKE' || act.verdict === 'HIGH_RISK_FRAUD'
                              ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                              : 'bg-[#D4FF24]/15 text-[#D4FF24] border border-[#D4FF24]/30'
                          }`}>
                            {act.verdict}
                          </span>
                        )}
                      </td>
                      <td className="px-3.5 py-3 text-[11px] text-slate-400">
                        <p>{act.device || 'Browser'}</p>
                        <p className="font-mono text-[10px] text-slate-500">{act.ip || '-'}</p>
                      </td>
                      <td className="px-3.5 py-3 text-[10px] text-slate-400 font-mono whitespace-nowrap">
                        {new Date(act.timestamp).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Live Recent Verifications Log Table */}
      <div className="backdrop-blur-xl bg-[#080B12]/90 border border-[#1558C9]/40 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
        <h2 className="text-lg font-bold text-white uppercase tracking-wider flex items-center space-x-2">
          <svg className="w-5 h-5 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>
            <rect x="8" y="2" width="8" height="4" rx="1" ry="1"/>
          </svg>
          <span>Recent Verification Stream</span>
        </h2>

        {recentList.length === 0 ? (
          <p className="text-xs text-slate-400">No verifications recorded in live memory.</p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-[#1558C9]/30">
            <table className="w-full text-left text-xs text-slate-200">
              <thead className="bg-[#030407] text-slate-400 uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="px-4 py-3.5">Company Name</th>
                  <th className="px-4 py-3.5">Job Title</th>
                  <th className="px-4 py-3.5">Prediction</th>
                  <th className="px-4 py-3.5">Risk Level</th>
                  <th className="px-4 py-3.5">Legitimacy Conf.</th>
                  <th className="px-4 py-3.5">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1558C9]/20 bg-[#080B12]/60">
                {recentList.map((item, idx) => (
                  <tr key={idx} className="hover:bg-[#1558C9]/10 transition">
                    <td className="px-4 py-3.5 font-semibold text-white">{item.company_name}</td>
                    <td className="px-4 py-3.5 text-slate-300">{item.title}</td>
                    <td className="px-4 py-3.5">
                      <span className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider ${
                        item.prediction === 'REAL'
                          ? 'bg-[#D4FF24]/15 text-[#D4FF24] border border-[#D4FF24]/40'
                          : 'bg-rose-500/10 text-rose-300 border border-rose-500/30'
                      }`}>
                        {item.prediction}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className={`font-semibold ${
                        item.risk_level === 'High' ? 'text-rose-400' : item.risk_level === 'Medium' ? 'text-amber-400' : 'text-[#D4FF24]'
                      }`}>
                        {item.risk_level}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[#D4FF24]">
                      {(item.probability * 100).toFixed(1)}%
                    </td>
                    <td className="px-4 py-3.5 text-slate-400 font-mono text-[11px]">
                      {new Date(item.timestamp).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminDashboard;
