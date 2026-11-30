import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useQueue, BookingRecord } from '../context/QueueContext';
import { useNavigate } from 'react-router-dom';
import {
  Shield,
  LayoutDashboard,
  CalendarPlus,
  FileText,
  Search,
  Download,
  Trash2,
  Check,
  X,
  MoreHorizontal,
  Clock,
  UserCheck,
  UserX,
  RotateCcw,
  Plus,
  ArrowUpRight,
  LogOut,
  FileUp,
  CreditCard,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';

function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getWalkinDefaultDate(): string {
  const date = new Date();
  if (date.getDay() === 0) date.setDate(date.getDate() + 1);
  return formatLocalDate(date);
}

export default function AdminDashboard() {
  const { user, logout, token } = useAuth();
  const {
    socketConnected,
    bookings,
    stats,
    serving,
    waitingList,
    absentList,
    callNext,
    completeConsultation,
    markAbsent,
    recallAbsent,
    registerWalkin,
    toggleFee,
    refreshQueue
  } = useQueue();

  const navigate = useNavigate();

  // Navigation sidebar view: core items
  const [currentView, setCurrentView] = useState<'DASHBOARD' | 'WALKIN' | 'PRESCRIPTIONS'>('DASHBOARD');

  // Queue sub-filters
  const [queueFilter, setQueueFilter] = useState<'ALL' | 'WAITING' | 'SERVING' | 'ABSENT' | 'COMPLETED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    setStatusMessage(null);
    try {
      await Promise.all([refreshQueue(), fetchPrescriptions()]);
      setStatusMessage({ text: 'Queue refreshed with latest clinic data.', type: 'success' });
    } catch (err: any) {
      setStatusMessage({ text: 'Failed to refresh queue: ' + (err?.message || 'Network error'), type: 'error' });
    } finally {
      setTimeout(() => setIsRefreshing(false), 400);
    }
  };

  // Walk-in form state
  const [walkinName, setWalkinName] = useState('');
  const [walkinContact, setWalkinContact] = useState('');
  const [walkinAddress, setWalkinAddress] = useState('');
  const [walkinNotes, setWalkinNotes] = useState('');
  const [walkinDate, setWalkinDate] = useState(getWalkinDefaultDate);
  const [walkinSession, setWalkinSession] = useState<BookingRecord['session']>('morning');

  // Prescription upload modal
  const [showRxModal, setShowRxModal] = useState(false);
  const [selectedBookingForRx, setSelectedBookingForRx] = useState<BookingRecord | null>(null);
  const [rxNotes, setRxNotes] = useState('');
  const [rxFile, setRxFile] = useState<File | null>(null);
  const [rxUploading, setRxUploading] = useState(false);
  const [allPrescriptions, setAllPrescriptions] = useState<any[]>([]);
  const [deletingPrescriptionId, setDeletingPrescriptionId] = useState<string | null>(null);

  // Row dropdown
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);

  useEffect(() => {
    refreshQueue();
    fetchPrescriptions();
  }, [refreshQueue]);

  const fetchPrescriptions = async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/admin/prescriptions', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setAllPrescriptions(data.prescriptions || []);
      }
    } catch (err) {
      console.error('Failed to fetch prescriptions:', err);
    }
  };

  const handleCallNext = async (booking?: BookingRecord) => {
    setActionLoading(true);
    setStatusMessage(null);
    const res = await callNext(booking?.tokenNumber, booking?._id, booking?.session);
    setActionLoading(false);
    if (res.success) {
      setStatusMessage({ text: res.message, type: 'success' });
    } else {
      setStatusMessage({ text: res.message, type: 'error' });
    }
  };

  const handleCompleteConsultation = async (booking?: BookingRecord | null) => {
    setActionLoading(true);
    setStatusMessage(null);
    const target = booking || serving;
    const res = await completeConsultation(target?.tokenNumber, target?._id, target?.session);
    setActionLoading(false);
    if (res.success) {
      setStatusMessage({ text: res.message, type: 'success' });
    } else {
      setStatusMessage({ text: res.message, type: 'error' });
    }
  };

  const handleMarkAbsent = async (booking?: BookingRecord) => {
    setActionLoading(true);
    setStatusMessage(null);
    const res = await markAbsent(booking?.tokenNumber, booking?._id, booking?.session);
    setActionLoading(false);
    if (res.success) {
      setStatusMessage({ text: res.message, type: 'success' });
    } else {
      setStatusMessage({ text: res.message, type: 'error' });
    }
  };

  const handleRecallAbsent = async (bookingId: string) => {
    setActionLoading(true);
    setStatusMessage(null);
    const res = await recallAbsent(bookingId);
    setActionLoading(false);
    if (res.success) {
      setStatusMessage({ text: res.message, type: 'success' });
    } else {
      setStatusMessage({ text: res.message, type: 'error' });
    }
  };

  const handleWalkinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!walkinName.trim()) return;
    setActionLoading(true);
    const res = await registerWalkin({
      fullName: walkinName,
      patientContact: walkinContact,
      residentialAddress: walkinAddress,
      notes: walkinNotes,
      visitDate: walkinDate,
      session: walkinSession
    });
    setActionLoading(false);
    if (res.success) {
      setStatusMessage({ text: res.message, type: 'success' });
      setWalkinName('');
      setWalkinContact('');
      setWalkinAddress('');
      setWalkinNotes('');
      setWalkinDate(getWalkinDefaultDate());
      setWalkinSession('morning');
      setCurrentView('DASHBOARD');
    } else {
      setStatusMessage({ text: res.message, type: 'error' });
    }
  };

  const handleUploadRxSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBookingForRx || !rxFile || !token) return;

    setRxUploading(true);
    const formData = new FormData();
    formData.append('prescriptionFile', rxFile);
    formData.append('patientId', selectedBookingForRx.patientId);
    formData.append('bookingId', selectedBookingForRx._id);
    formData.append('tokenNumber', String(selectedBookingForRx.tokenNumber));
    formData.append('notes', rxNotes);

    try {
      const res = await fetch('/api/admin/upload-prescription', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData
      });
      const data = await res.json();
      setRxUploading(false);
      if (data.success) {
        setStatusMessage({ text: 'Prescription uploaded successfully.', type: 'success' });
        setShowRxModal(false);
        setRxFile(null);
        setRxNotes('');
        setSelectedBookingForRx(null);
        fetchPrescriptions();
      } else {
        setStatusMessage({ text: data.message || 'Failed to upload prescription.', type: 'error' });
      }
    } catch (err: any) {
      setRxUploading(false);
      setStatusMessage({ text: err.message || 'Upload failed.', type: 'error' });
    }
  };

  const handleDownloadPrescription = (rxId: string, filename: string) => {
    if (!token) return;
    fetch(`/api/prescriptions/${rxId}/file`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => res.blob())
      .then(blob => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename || `Prescription_${rxId}.txt`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      })
      .catch(err => alert(err.message || 'Error downloading file'));
  };

  const handleDeletePrescription = async (rxId: string, patientName: string, filename: string) => {
    if (!token || !window.confirm(`Delete ${filename} for ${patientName}? This cannot be undone.`)) return;

    setDeletingPrescriptionId(rxId);
    setStatusMessage(null);
    try {
      const res = await fetch(`/api/admin/prescriptions/${rxId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Failed to delete prescription.');

      setAllPrescriptions(current => current.filter(rx => rx._id !== rxId));
      setStatusMessage({ text: 'Prescription deleted successfully.', type: 'success' });
    } catch (err: any) {
      setStatusMessage({ text: err.message || 'Failed to delete prescription.', type: 'error' });
    } finally {
      setDeletingPrescriptionId(null);
    }
  };

  // Filter queue by active tab and search query
  const filteredBookings = bookings.filter((b) => {
    if (queueFilter === 'WAITING' && b.queueStatus !== 'WAITING') return false;
    if (queueFilter === 'SERVING' && b.queueStatus !== 'SERVING') return false;
    if (queueFilter === 'ABSENT' && b.queueStatus !== 'ABSENT') return false;
    if (queueFilter === 'COMPLETED' && b.queueStatus !== 'COMPLETED') return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = b.patientName.toLowerCase().includes(q);
      const matchToken = String(b.tokenNumber).includes(q);
      const matchPhone = b.patientContact?.toLowerCase().includes(q);
      return matchName || matchToken || matchPhone;
    }
    return true;
  });

  const nextWaiting = waitingList.length > 0 ? waitingList[0] : null;

  return (
    <div className="h-screen bg-slate-50 flex font-sans antialiased text-slate-800 overflow-hidden">

      {/* ============================================================ */}
      {/* SIDEBAR                                                       */}
      {/* ============================================================ */}
      <aside className="w-64 flex-shrink-0 bg-white border-r border-slate-200/80 p-5 flex flex-col select-none gap-6 overflow-y-auto">
        {/* Clinic Brand */}
        <div>
          <div className="flex items-center gap-3 pb-6 border-b border-slate-100">
            <div className="h-11 w-11 rounded-xl bg-gradient-to-tr from-[#5B50E5] to-indigo-500 flex items-center justify-center text-white shadow-md shadow-indigo-500/20 ring-1 ring-indigo-400/30">
              <Shield className="w-6 h-6 fill-white/20 stroke-white" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900 text-sm leading-tight tracking-tight">Dr. Rajeev's Clinic</h2>
              <p className="text-[11px] text-slate-400 font-medium">Skin &amp; Dermatology Care</p>
            </div>
          </div>

          {/* Navigation */}
          <nav className="mt-6 space-y-1.5">
            <button
              onClick={() => setCurrentView('DASHBOARD')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-semibold text-xs tracking-wide transition-all ${
                currentView === 'DASHBOARD'
                  ? 'bg-[#5B50E5] text-white shadow-sm shadow-indigo-500/30'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <LayoutDashboard className="w-4 h-4" />
              <span>Live Queue</span>
              {currentView === 'DASHBOARD' && (
                <span className="ml-auto inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-white/20 text-white">LIVE</span>
              )}
            </button>

            <button
              onClick={() => setCurrentView('WALKIN')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-semibold text-xs tracking-wide transition-all ${
                currentView === 'WALKIN'
                  ? 'bg-[#5B50E5] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <CalendarPlus className="w-4 h-4" />
              <span>Walk-in Booking</span>
            </button>

            <button
              onClick={() => { setCurrentView('PRESCRIPTIONS'); fetchPrescriptions(); }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-semibold text-xs tracking-wide transition-all ${
                currentView === 'PRESCRIPTIONS'
                  ? 'bg-[#5B50E5] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>Prescriptions</span>
            </button>
          </nav>
        </div>

        {/* Bottom Doctor Info & Shift Status */}
        <div className="space-y-3 mt-auto">
          {/* Doctor Card */}
          <div className="p-3 bg-slate-50/80 rounded-xl border border-slate-200/60 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-indigo-100 text-[#5B50E5] font-bold text-xs flex items-center justify-center border border-indigo-200/60">
                DR
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-800 leading-snug">Dr. Rajeev</h4>
                <p className="text-[10px] text-slate-400">Senior Dermatologist</p>
              </div>
            </div>
            <button
              onClick={() => { logout(); }}
              title="Sign Out"
              className="text-slate-400 hover:text-rose-600 p-1.5 rounded-lg hover:bg-rose-50 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>

          {/* Shift Status */}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/60 text-xs space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
              <span>Shift Hours</span>
              <span className="font-mono text-slate-700 bg-white px-1.5 py-0.5 rounded border border-slate-200 text-[10px]">09:00 - 15:00</span>
            </div>
            <div className="flex items-center gap-2 text-[11px] font-semibold text-emerald-600">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span>Queue Broadcasting</span>
            </div>
          </div>
        </div>
      </aside>

      {/* ============================================================ */}
      {/* MAIN CONTENT                                                  */}
      {/* ============================================================ */}
      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto">

        {/* Sticky Top Header */}
        <header className="h-16 bg-white border-b border-slate-200/80 px-8 flex items-center justify-between gap-6 shrink-0 sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <h1 className="text-lg font-extrabold text-slate-900 tracking-tight">
              {currentView === 'DASHBOARD' ? 'Live Queue Management' : currentView === 'WALKIN' ? 'Walk-in Booking' : 'Prescription Management'}
            </h1>
            {currentView === 'DASHBOARD' && (
              <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                Clinic Open • Cabin 01
              </span>
            )}
          </div>

          {currentView === 'DASHBOARD' && (
            <div className="flex items-center gap-3">
              {/* Search */}
              <div className="relative w-64 md:w-72">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Search className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search patient, token or phone..."
                  className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#5B50E5]/20 focus:border-[#5B50E5] transition-all"
                />
              </div>

              {/* Header Quick Refresh */}
              <button
                onClick={handleManualRefresh}
                disabled={isRefreshing}
                title="Refresh live queue"
                className="p-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 active:scale-95 transition-all disabled:opacity-50 cursor-pointer"
              >
                <RotateCcw className={`w-4 h-4 text-slate-500 ${isRefreshing ? 'animate-spin text-[#5B50E5]' : ''}`} />
              </button>
              {/* Call Next / Finish Consultation */}
              {nextWaiting ? (
                <button
                  onClick={() => handleCallNext()}
                  disabled={actionLoading}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#5B50E5] hover:bg-[#4C41D3] active:scale-95 text-white font-semibold text-xs tracking-wide shadow-sm shadow-indigo-500/30 transition-all disabled:opacity-50 cursor-pointer"
                >
                  <UserCheck className="w-4 h-4" />
                  <span>Call Next Token (#{nextWaiting.tokenNumber})</span>
                </button>
              ) : serving ? (
                <button
                  onClick={() => handleCompleteConsultation(serving)}
                  disabled={actionLoading}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-semibold text-xs tracking-wide shadow-sm shadow-emerald-500/30 transition-all disabled:opacity-50 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Finish Consultation</span>
                </button>
              ) : (
                <button
                  disabled
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#5B50E5] text-white font-semibold text-xs tracking-wide shadow-sm transition-all opacity-50 cursor-not-allowed"
                >
                  <UserCheck className="w-4 h-4" />
                  <span>Call Next Token</span>
                </button>
              )}
            </div>
          )}
        </header>

        {/* Content Area */}
        <div className="p-8 space-y-6 max-w-7xl w-full mx-auto">

          {/* Status Toast */}
          {statusMessage && (
            <div className={`p-4 rounded-2xl flex items-center justify-between text-sm font-medium border ${
              statusMessage.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}>
              <div className="flex items-center gap-2.5">
                <span className={`w-2 h-2 rounded-full ${statusMessage.type === 'success' ? 'bg-emerald-500' : 'bg-rose-500'}`}></span>
                <span>{statusMessage.text}</span>
              </div>
              <button onClick={() => setStatusMessage(null)} className="text-xs font-semibold hover:opacity-75">
                Dismiss
              </button>
            </div>
          )}

          {/* ======================================================= */}
          {/* VIEW 1: LIVE QUEUE DASHBOARD                             */}
          {/* ======================================================= */}
          {currentView === 'DASHBOARD' && (
            <>
              {/* ---- Metric Cards ---- */}
              <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {/* Card 1: Total Patients */}
                <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm flex flex-col justify-between relative overflow-hidden group hover:border-slate-300 transition-all">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Patients</span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/60">
                      Today <ArrowUpRight className="w-3 h-3" />
                    </span>
                  </div>
                  <div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-extrabold text-slate-900 font-mono tracking-tight">{stats.totalPatients}</span>
                      <span className="text-sm font-semibold text-slate-600">Registered</span>
                    </div>
                    <p className="text-xs text-slate-400 font-medium mt-1">{stats.onlineCount} online • {stats.walkinCount} walk-in</p>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-1.5 mt-4 overflow-hidden">
                    <div
                      className="bg-[#5B50E5] h-1.5 rounded-full transition-all"
                      style={{ width: `${stats.totalPatients > 0 ? Math.min((stats.completedCount / stats.totalPatients) * 100, 100) : 0}%` }}
                    ></div>
                  </div>
                </div>

                {/* Card 2: Currently Serving */}
                <div className="bg-white rounded-2xl p-5 border border-indigo-200/80 shadow-sm flex flex-col justify-between relative overflow-hidden bg-gradient-to-br from-white via-indigo-50/20 to-white">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Currently Serving</span>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-300">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                      In Cabin
                    </span>
                  </div>
                  <div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-extrabold text-[#5B50E5] font-mono">
                        {serving ? `#${serving.tokenNumber}` : 'Free'}
                      </span>
                      <span className="text-base font-bold text-slate-800 truncate">
                        {serving ? serving.patientName : 'Ready'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 font-medium mt-1 flex items-center gap-2">
                      <span>{serving ? `${serving.session} session` : 'No patient in cabin'}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 mt-4">
                    {[40, 60, 30, 80, 50, 100, 70, 90].map((h, i) => (
                      <div
                        key={i}
                        style={{ height: `${h}%` }}
                        className={`h-5 flex-1 rounded-sm ${i === 5 ? 'bg-[#5B50E5]' : 'bg-slate-100'}`}
                      />
                    ))}
                  </div>
                </div>

                {/* Card 3: Waiting Queue */}
                <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm flex flex-col justify-between relative overflow-hidden group hover:border-slate-300 transition-all">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Waiting Queue</span>
                    <span className="inline-flex items-center text-[11px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                      {stats.waitingCount} in line
                    </span>
                  </div>
                  <div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-extrabold text-slate-900 font-mono">{stats.waitingCount}</span>
                      <span className="text-sm font-semibold text-slate-600">Waiting</span>
                    </div>
                    <p className="text-xs text-slate-400 font-medium mt-1">Ready to be called</p>
                  </div>
                  <div className="flex items-center gap-2 mt-4 text-[11px] text-slate-500 font-medium">
                    {nextWaiting ? (
                      <>
                        <span className="w-2 h-2 rounded-full bg-amber-400"></span>
                        <span>Next: <strong className="text-slate-700">Token #{nextWaiting.tokenNumber} ({nextWaiting.patientName.split(' ')[0]})</strong></span>
                      </>
                    ) : (
                      <>
                        <span className="w-2 h-2 rounded-full bg-slate-300"></span>
                        <span>No patients waiting</span>
                      </>
                    )}
                  </div>
                </div>
              </section>

              {/* ---- Main 2-column grid ---- */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">

                {/* LEFT: Live Queue Table */}
                <section className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
                  {/* Section Header + Filter Tabs */}
                  <div className="p-5 border-b border-slate-100 space-y-3.5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <h3 className="font-extrabold text-slate-900 text-sm tracking-tight">Today's Live Queue</h3>
                        <p className="text-xs text-slate-400 mt-0.5">Patients in consultation order with real-time status</p>
                      </div>
                    </div>
                    {/* Filter Pills */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-1" role="tablist">
                      {(['ALL', 'WAITING', 'SERVING', 'ABSENT', 'COMPLETED'] as const).map((filter) => (
                        <button
                          key={filter}
                          onClick={() => setQueueFilter(filter)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                            queueFilter === filter
                              ? 'bg-slate-900 text-white shadow-xs'
                              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                          }`}
                        >
                          {filter === 'ALL' ? `All (${bookings.length})`
                            : filter === 'WAITING' ? `Waiting (${waitingList.length})`
                            : filter === 'SERVING' ? `Serving (${serving ? 1 : 0})`
                            : filter === 'ABSENT' ? `Absent (${absentList.length})`
                            : `Done (${stats.completedCount})`}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Queue Rows */}
                  <div className="divide-y divide-slate-100 overflow-x-auto">
                    {filteredBookings.length === 0 ? (
                      <div className="py-16 text-center text-slate-400">
                        <p className="text-sm font-semibold">No patients found in this queue category</p>
                      </div>
                    ) : (
                      filteredBookings.map((b) => {
                        const isServing   = b.queueStatus === 'SERVING';
                        const isWaiting   = b.queueStatus === 'WAITING';
                        const isAbsent    = b.queueStatus === 'ABSENT';
                        const isCompleted = b.queueStatus === 'COMPLETED';
                        const isPaid      = b.manualFeeStatus?.status === 'collected';

                        return (
                          <div
                            key={b._id}
                            className={`p-4 flex items-center justify-between gap-4 transition-colors ${
                              isServing
                                ? 'bg-indigo-50/40 hover:bg-indigo-50/60'
                                : isAbsent
                                ? 'bg-slate-50/60 opacity-80 hover:opacity-100'
                                : isCompleted
                                ? 'bg-slate-50/30'
                                : 'hover:bg-slate-50'
                            }`}
                          >
                            {/* Token + Name */}
                            <div className="flex items-center gap-3.5 min-w-[220px]">
                              <div className={`w-10 h-10 rounded-xl font-mono font-bold flex items-center justify-center text-sm shrink-0 ${
                                isServing   ? 'bg-[#5B50E5] text-white shadow-sm ring-2 ring-indigo-300'
                                : isWaiting  ? 'bg-amber-50 border border-amber-200 text-amber-800'
                                : isAbsent   ? 'bg-rose-50 text-rose-600 border border-rose-200'
                                : isCompleted? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-slate-100 text-slate-700'
                              }`}>
                                #{b.tokenNumber}
                              </div>
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className={`font-bold text-xs ${isAbsent || isCompleted ? 'text-slate-500' : 'text-slate-900'} ${isAbsent ? 'line-through' : ''}`}>
                                    {b.patientName}
                                  </span>
                                  <span className="text-[10px] font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded capitalize">{b.session}</span>
                                </div>
                                <div className="text-[11px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                                  <span className={`font-semibold text-[10px] ${b.bookingSource === 'online' ? 'text-[#5B50E5]' : 'text-amber-600'}`}>
                                    ● {b.bookingSource === 'online' ? 'Online Appt' : 'Walk-in'}
                                  </span>
                                  {b.patientContact && (
                                    <>
                                      <span className="text-slate-300">•</span>
                                      <span>{b.patientContact}</span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Fee + Status */}
                            <div className="flex items-center gap-3">
                              {/* Fee toggle */}
                              <button
                                onClick={() => toggleFee(b._id)}
                                title="Toggle fee status"
                                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
                                  isPaid
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                                    : 'bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100'
                                }`}
                              >
                                {isPaid ? '₹ Paid' : '₹ Due'}
                              </button>

                              {/* Queue status badge */}
                              {isServing && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-indigo-100 text-[#5B50E5] border border-indigo-200">
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#5B50E5]"></span>In Cabin
                                </span>
                              )}
                              {isWaiting && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                                  Waiting
                                </span>
                              )}
                              {isAbsent && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-600 border border-rose-200">
                                  Marked Absent
                                </span>
                              )}
                              {isCompleted && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  Completed
                                </span>
                              )}
                            </div>

                            {/* Action Buttons */}
                            <div className="flex items-center gap-2 shrink-0">
                              {isServing && (
                                <>
                                  <button
                                    onClick={() => handleCompleteConsultation(b)}
                                    disabled={actionLoading}
                                    className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-lg text-xs font-semibold border border-emerald-200 transition-colors disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                                    title="Mark Consultation Completed"
                                  >
                                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                                    <span>Mark Done</span>
                                  </button>
                                  <button
                                    onClick={() => handleMarkAbsent(b)}
                                    disabled={actionLoading}
                                    className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-lg text-xs font-semibold border border-rose-200 transition-colors disabled:opacity-50 cursor-pointer"
                                  >
                                    Mark Absent
                                  </button>
                                  <button
                                    onClick={() => { setSelectedBookingForRx(b); setShowRxModal(true); }}
                                    className="p-1.5 text-slate-400 hover:text-[#5B50E5] rounded-lg hover:bg-indigo-50"
                                    title="Upload Prescription"
                                  >
                                    <FileUp className="w-4 h-4" />
                                  </button>
                                </>
                              )}
                              {isWaiting && (
                                <>
                                  <button
                                    onClick={() => handleCallNext(b)}
                                    disabled={actionLoading}
                                    className="px-3 py-1.5 bg-slate-100 hover:bg-[#5B50E5] hover:text-white text-slate-700 rounded-lg text-xs font-semibold border border-slate-200 transition-all disabled:opacity-50"
                                  >
                                    Call In
                                  </button>
                                  <button
                                    onClick={() => handleMarkAbsent(b)}
                                    disabled={actionLoading}
                                    className="text-xs text-rose-500 hover:text-rose-700 font-semibold px-2 py-1 disabled:opacity-50"
                                  >
                                    Absent
                                  </button>
                                </>
                              )}
                              {isAbsent && (
                                <button
                                  onClick={() => handleRecallAbsent(b._id)}
                                  disabled={actionLoading}
                                  className="px-3 py-1.5 bg-white hover:bg-[#5B50E5] hover:text-white text-slate-600 rounded-lg text-xs font-semibold border border-slate-200 transition-all shadow-xs disabled:opacity-50"
                                >
                                  Recall
                                </button>
                              )}
                              {isCompleted && (
                                <button
                                  onClick={() => { setSelectedBookingForRx(b); setShowRxModal(true); }}
                                  className="text-xs font-semibold text-[#5B50E5] hover:text-indigo-800 px-2 py-1"
                                >
                                  View Rx
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Table Footer */}
                  <div className="p-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 font-medium">
                    <span>Showing {filteredBookings.length} of {bookings.length} total queue entries</span>
                    <button
                      onClick={handleManualRefresh}
                      disabled={isRefreshing}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 active:scale-95 text-slate-700 text-xs font-semibold shadow-xs transition-all disabled:opacity-60 cursor-pointer"
                      title="Refresh live queue"
                    >
                      <RotateCcw className={`w-3.5 h-3.5 text-slate-500 ${isRefreshing ? 'animate-spin text-[#5B50E5]' : ''}`} />
                      <span>{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
                    </button>
                  </div>
                </section>

                {/* RIGHT: Queue Control Panel */}
                <div className="space-y-5">
                  <section className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5">
                    <h3 className="font-extrabold text-slate-900 text-sm tracking-tight mb-3.5">Queue Control Panel</h3>

                    {/* Call Next / Finish Consultation */}
                    {nextWaiting ? (
                      <button
                        onClick={() => handleCallNext()}
                        disabled={actionLoading}
                        className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#5B50E5] to-indigo-600 hover:from-[#4C41D3] hover:to-indigo-700 text-white font-bold text-xs tracking-wide shadow-md shadow-indigo-500/20 flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-50 cursor-pointer"
                      >
                        <UserCheck className="w-4 h-4" />
                        <span>Call Next Token (#{nextWaiting.tokenNumber})</span>
                      </button>
                    ) : serving ? (
                      <button
                        onClick={() => handleCompleteConsultation(serving)}
                        disabled={actionLoading}
                        className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-xs tracking-wide shadow-md shadow-emerald-500/20 flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-50 cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Finish Consultation (#{serving.tokenNumber})</span>
                      </button>
                    ) : (
                      <button
                        disabled
                        className="w-full py-3 px-4 rounded-xl bg-slate-100 text-slate-400 font-bold text-xs tracking-wide flex items-center justify-center gap-2 cursor-not-allowed"
                      >
                        <Check className="w-4 h-4" />
                        <span>All Tokens Served</span>
                      </button>
                    )}

                    {/* Secondary actions */}
                    {serving && (
                      <button
                        onClick={() => handleMarkAbsent(serving)}
                        disabled={actionLoading}
                        className="w-full mt-2 py-2.5 px-4 rounded-xl text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                      >
                        <UserX className="w-4 h-4 text-rose-600" />
                        Mark Token #{serving.tokenNumber} Absent
                      </button>
                    )}

                    {/* Absentee Recall Sub-panel */}
                    <div className="mt-5 pt-4 border-t border-slate-100">
                      <div className="flex items-center justify-between mb-2.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Absentee Recall List ({absentList.length})
                        </span>
                      </div>

                      {absentList.length === 0 ? (
                        <p className="text-xs text-slate-400 py-4 text-center bg-slate-50 rounded-xl">
                          No absent patients.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {absentList.map((abs) => (
                            <div
                              key={abs._id}
                              className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between text-xs"
                            >
                              <div>
                                <span className="font-mono font-bold text-slate-700">#{abs.tokenNumber}</span>
                                <span className="font-semibold text-slate-800 ml-1">{abs.patientName}</span>
                                <span className="block text-[10px] text-slate-400">Missed Turn</span>
                              </div>
                              <button
                                onClick={() => handleRecallAbsent(abs._id)}
                                disabled={actionLoading}
                                className="px-2 py-1 rounded bg-white hover:bg-[#5B50E5] hover:text-white border border-slate-200 text-[11px] font-semibold transition-colors disabled:opacity-50"
                              >
                                Recall
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </section>

                  {/* Walk-in Promo Card */}
                  <div className="bg-indigo-50/60 rounded-2xl border border-indigo-100 p-5 space-y-2">
                    <h4 className="text-xs font-bold text-slate-900">Need Walk-in Entry?</h4>
                    <p className="text-xs text-slate-500">Register a patient visiting in person directly into the live queue.</p>
                    <button
                      onClick={() => setCurrentView('WALKIN')}
                      className="w-full mt-2 py-2 px-3 bg-white border border-indigo-200 rounded-xl text-xs font-semibold text-[#5B50E5] hover:bg-[#5B50E5] hover:text-white transition-all shadow-xs flex items-center justify-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Open Walk-in Booking Form
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ======================================================= */}
          {/* VIEW 2: WALK-IN BOOKING                                  */}
          {/* ======================================================= */}
          {currentView === 'WALKIN' && (
            <div className="max-w-2xl bg-white rounded-2xl border border-slate-200/80 p-6 shadow-sm space-y-6">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Walk-in Patient Registration</h2>
                <p className="text-xs text-slate-500 mt-1">Directly allocate the next atomic token for patients arriving at the clinic reception.</p>
              </div>

              <form onSubmit={handleWalkinSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Appointment Date</label>
                  <input
                    type="date"
                    required
                    min={formatLocalDate(new Date())}
                    value={walkinDate}
                    onChange={(e) => setWalkinDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#5B50E5]/20 focus:border-[#5B50E5]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Clinic Session</label>
                  <select
                    value={walkinSession}
                    onChange={(e) => setWalkinSession(e.target.value as BookingRecord['session'])}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#5B50E5]/20 focus:border-[#5B50E5]"
                  >
                    <option value="morning">Morning · 09:00 AM - 12:00 PM</option>
                    <option value="afternoon">Afternoon · 01:00 PM - 03:00 PM</option>
                    <option value="evening">Evening · 04:00 PM - 07:00 PM</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Patient Full Name *</label>
                  <input
                    type="text"
                    required
                    value={walkinName}
                    onChange={(e) => setWalkinName(e.target.value)}
                    placeholder="e.g. Ramesh Chandra"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#5B50E5]/20 focus:border-[#5B50E5]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Phone Number</label>
                  <input
                    type="tel"
                    value={walkinContact}
                    onChange={(e) => setWalkinContact(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#5B50E5]/20 focus:border-[#5B50E5]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Residential Address</label>
                  <input
                    type="text"
                    value={walkinAddress}
                    onChange={(e) => setWalkinAddress(e.target.value)}
                    placeholder="e.g. Lajpat Nagar, New Delhi"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#5B50E5]/20 focus:border-[#5B50E5]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Reason for Visit / Symptoms</label>
                  <textarea
                    rows={3}
                    value={walkinNotes}
                    onChange={(e) => setWalkinNotes(e.target.value)}
                    placeholder="e.g. Severe eczema on hands, fungal infection checkup..."
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#5B50E5]/20 focus:border-[#5B50E5]"
                  />
                </div>

                <div className="pt-2 flex items-center gap-3">
                  <button
                    type="submit"
                    disabled={actionLoading}
                    className="flex-1 py-2.5 px-4 rounded-xl text-sm font-semibold text-white bg-[#5B50E5] hover:bg-[#4C41D3] shadow-sm transition-all disabled:opacity-50"
                  >
                    {actionLoading ? 'Assigning Token...' : 'Assign Next Token to Walk-in'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentView('DASHBOARD')}
                    className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* ======================================================= */}
          {/* VIEW 3: PRESCRIPTIONS                                    */}
          {/* ======================================================= */}
          {currentView === 'PRESCRIPTIONS' && (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-sm space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">Prescription Management</h2>
                  <p className="text-xs text-slate-500 mt-0.5">Secure medical prescriptions and clinical advice records.</p>
                </div>
                <button
                  onClick={() => {
                    const defaultBooking = serving || bookings[0];
                    if (defaultBooking) { setSelectedBookingForRx(defaultBooking); setShowRxModal(true); }
                    else alert('No patients available to assign prescription');
                  }}
                  className="flex items-center gap-2 bg-[#5B50E5] hover:bg-[#4C41D3] text-white px-4 py-2 rounded-xl text-xs font-semibold shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Upload New Prescription</span>
                </button>
              </div>

              {allPrescriptions.length === 0 ? (
                <div className="text-center py-12 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  <FileText className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-slate-700">No prescriptions recorded yet</p>
                  <p className="text-xs text-slate-400 mt-1">Upload prescriptions directly for any patient in the live queue.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {allPrescriptions.map((rx) => (
                    <div key={rx._id} className="p-4 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-slate-900">{rx.patientName}</span>
                          {rx.tokenNumber && (
                            <span className="text-xs px-2 py-0.5 rounded-md bg-indigo-100 text-[#5B50E5] font-mono font-semibold">
                              Token #{rx.tokenNumber}
                            </span>
                          )}
                          <span className="text-xs text-slate-500">· {rx.originalName}</span>
                        </div>
                        {rx.notes && <p className="text-xs text-slate-600">"{rx.notes}"</p>}
                        <p className="text-[10px] text-slate-400">
                          Uploaded by {rx.uploadedBy} · {new Date(rx.uploadedAt).toLocaleString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => handleDownloadPrescription(rx._id, rx.originalName)}
                          className="p-2 rounded-xl bg-white border border-slate-200 text-[#5B50E5] hover:bg-[#5B50E5] hover:text-white transition-all shadow-xs"
                          title="Download Prescription"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeletePrescription(rx._id, rx.patientName, rx.originalName)}
                          disabled={deletingPrescriptionId === rx._id}
                          className="p-2 rounded-xl bg-white border border-slate-200 text-rose-600 hover:bg-rose-600 hover:text-white transition-all shadow-xs disabled:opacity-50"
                          title="Delete Prescription"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

        </div>
      </main>

      {/* ============================================================ */}
      {/* PRESCRIPTION UPLOAD MODAL                                    */}
      {/* ============================================================ */}
      {showRxModal && selectedBookingForRx && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 text-[#5B50E5] flex items-center justify-center">
                  <FileUp className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Upload Prescription</h3>
                  <p className="text-xs text-slate-400">
                    Patient: {selectedBookingForRx.patientName} (Token #{selectedBookingForRx.tokenNumber})
                  </p>
                </div>
              </div>
              <button onClick={() => setShowRxModal(false)} className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUploadRxSubmit} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Document / Rx File (PDF, TXT, PNG, JPG) *</label>
                <input
                  type="file"
                  required
                  accept=".pdf,.txt,.png,.jpg,.jpeg"
                  onChange={(e) => setRxFile(e.target.files ? e.target.files[0] : null)}
                  className="w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-[#5B50E5] hover:file:bg-indigo-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Clinical Advice &amp; Regimen Notes</label>
                <textarea
                  rows={3}
                  value={rxNotes}
                  onChange={(e) => setRxNotes(e.target.value)}
                  placeholder="e.g. Tab Cetirizine 10mg OD x 5 days, Topical cream BD..."
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#5B50E5]/20 focus:border-[#5B50E5]"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowRxModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={rxUploading || !rxFile}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-[#5B50E5] hover:bg-[#4C41D3] shadow-sm disabled:opacity-50"
                >
                  {rxUploading ? 'Uploading...' : 'Save Prescription'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
