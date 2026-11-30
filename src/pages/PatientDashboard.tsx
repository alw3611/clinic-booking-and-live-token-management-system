import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useQueue } from '../context/QueueContext';
import {
  Shield,
  Clock,
  Users,
  CheckCircle2,
  FileText,
  Download,
  AlertCircle,
  Calendar,
  LogOut,
  Sparkles,
  RefreshCw,
  Eye,
  Radio,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

type BookingSession = 'morning' | 'afternoon' | 'evening';

const sessionOptions: { id: BookingSession; label: string; hours: string }[] = [
  { id: 'morning', label: 'Morning', hours: '09:00 AM - 12:00 PM' },
  { id: 'afternoon', label: 'Afternoon', hours: '01:00 PM - 03:00 PM' },
  { id: 'evening', label: 'Evening', hours: '04:00 PM - 07:00 PM' }
];

function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getInitialAppointmentDate(): string {
  const date = new Date();
  if (date.getDay() === 0) date.setDate(date.getDate() + 1);
  return formatLocalDate(date);
}

interface PatientPrescription {
  _id: string;
  originalName: string;
  mimeType: string;
  size: number;
  notes?: string;
  uploadedBy: string;
  uploadedAt: string;
  tokenNumber?: number;
}

export default function PatientDashboard() {
  const { user, logout, token } = useAuth();
  const { stats, socketConnected, bookPatientToken, refreshQueue } = useQueue();
  const navigate = useNavigate();

  const [myQueueData, setMyQueueData] = useState<any>(null);
  const [prescriptions, setPrescriptions] = useState<PatientPrescription[]>([]);
  const [loading, setLoading] = useState(true);
  const [bookingNotes, setBookingNotes] = useState('');
  const [bookingContact, setBookingContact] = useState('');
  const [selectedDate, setSelectedDate] = useState(getInitialAppointmentDate);
  const [selectedSession, setSelectedSession] = useState<BookingSession>('morning');
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const date = new Date();
    return new Date(date.getFullYear(), date.getMonth(), 1);
  });
  const [bookingLoading, setBookingLoading] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const fetchPatientData = async () => {
    if (!token) return;
    try {
      const [queueRes, rxRes] = await Promise.all([
        fetch(`/api/patient/my-queue-status?date=${selectedDate}`, {
          headers: { Authorization: `Bearer ${token}` }
        }),
        fetch('/api/patient/my-prescriptions', {
          headers: { Authorization: `Bearer ${token}` }
        })
      ]);

      const queueJson = await queueRes.json();
      const rxJson = await rxRes.json();

      if (queueJson.success) setMyQueueData(queueJson);
      if (rxJson.success) setPrescriptions(rxJson.prescriptions || []);
    } catch (err) {
      console.error('Error fetching patient data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPatientData();
    const interval = setInterval(fetchPatientData, 10000); // Polling backup alongside Socket.IO
    return () => clearInterval(interval);
  }, [token, selectedDate]);

  // Re-fetch when Socket.IO signals queue updates
  useEffect(() => {
    fetchPatientData();
  }, [stats, selectedDate]);

  const handleBookToken = async (e: React.FormEvent) => {
    e.preventDefault();
    setBookingLoading(true);
    setMessage(null);

    const res = await bookPatientToken(selectedDate, selectedSession, bookingNotes, bookingContact);
    setBookingLoading(false);

    if (res.success) {
      setMessage({ text: res.message, type: 'success' });
      setBookingNotes('');
      setBookingContact('');
      await fetchPatientData();
    } else {
      setMessage({ text: res.message, type: 'error' });
    }
  };

  const handleDownloadRx = (prescription: PatientPrescription) => {
    if (!token) return;
    fetch(`/api/prescriptions/${prescription._id}/file`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => {
        if (!res.ok) throw new Error('File download failed');
        const disposition = res.headers.get('Content-Disposition') || '';
        const filename = disposition.match(/filename="?([^";]+)"?/i)?.[1]
          || prescription.originalName
          || `Prescription_${prescription._id}`;
        return res.blob().then(blob => ({ blob, filename }));
      })
      .then(({ blob, filename }) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
      })
      .catch(err => {
        alert(err.message || 'Error downloading file');
      });
  };

  const myBooking = myQueueData?.myBooking;
  const isServing = myBooking?.queueStatus === 'SERVING';
  const isWaiting = myBooking?.queueStatus === 'WAITING';
  const isAbsent = myBooking?.queueStatus === 'ABSENT';
  const isCompleted = myBooking?.queueStatus === 'COMPLETED';
  const todayString = formatLocalDate(new Date());
  const calendarStartOffset = calendarMonth.getDay();
  const calendarDates = Array.from({ length: 42 }, (_, index) =>
    new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), index - calendarStartOffset + 1)
  );
  const selectedSessionDetails = sessionOptions.find(session => session.id === selectedSession)!;

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      {/* Top Navbar */}
      <nav className="bg-white border-b border-slate-100 sticky top-0 z-30 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#5B50E5] text-white flex items-center justify-center shadow-md shadow-indigo-100">
                <Shield className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-base font-bold text-slate-900 leading-tight">
                  Dr. Rajeev's Skin Clinic
                </h1>
                <p className="text-xs text-slate-500">Live Patient Consultation Portal</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {/* Real-time Socket Indicator */}
              <div className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20">
                <span className={`w-2 h-2 rounded-full ${socketConnected ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`}></span>
                {socketConnected ? 'Live Queue Connected' : 'Connecting...'}
              </div>

              {/* User badge */}
              <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
                <div className="text-right hidden sm:block">
                  <p className="text-xs font-semibold text-slate-800">{user?.fullName}</p>
                  <p className="text-[10px] text-slate-400">@{user?.username}</p>
                </div>
                <button
                  onClick={() => {
                    logout();
                    navigate('/login');
                  }}
                  title="Sign Out"
                  className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-all"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content Viewport */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Banner Message */}
        {message && (
          <div
            className={`p-4 rounded-2xl flex items-center gap-3 text-sm font-medium border ${
              message.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {message.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="w-5 h-5 shrink-0 text-rose-600" />
            )}
            <span>{message.text}</span>
          </div>
        )}

        {/* Hero Section: Live Token Tracker Card */}
        <div className="bg-white rounded-2xl border border-slate-100 p-6 sm:p-8 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 right-0 -mt-8 -mr-8 w-64 h-64 bg-indigo-50 rounded-full blur-3xl pointer-events-none opacity-60"></div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 text-[#5B50E5] text-xs font-semibold mb-3">
                <Radio className="w-3.5 h-3.5 animate-pulse text-[#5B50E5]" />
                Live Token Broadcast
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                Current Consultation Tracker
              </h2>
              <p className="text-sm text-slate-500 mt-1 max-w-xl">
                Updates in real-time as Dr. Rajeev calls tokens. Please stay nearby when your token approaches.
              </p>
            </div>

            <button
              onClick={() => {
                refreshQueue();
                fetchPatientData();
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-all self-start md:self-center"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Sync Status
            </button>
          </div>

          {/* 3 Metric Pillars */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-8">
            {/* Now Serving */}
            <div className="bg-slate-50/80 rounded-xl p-5 border border-slate-100">
              <div className="flex items-center justify-between text-xs text-slate-500 font-medium mb-1">
                <span>NOW SERVING</span>
                <Clock className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-3xl font-extrabold text-slate-900 font-mono tracking-tight">
                {myQueueData?.currentlyServing?.tokenNumber
                  ? `Token #${myQueueData.currentlyServing.tokenNumber}`
                  : 'Break / Ready'}
              </div>
              <p className="text-xs text-slate-500 mt-1 truncate">
                {myQueueData?.currentlyServing?.patientName
                  ? `Patient: ${myQueueData.currentlyServing.patientName}`
                  : 'Dr. Rajeev is available'}
              </p>
            </div>

            {/* Your Assigned Token */}
            <div
              className={`rounded-xl p-5 border ${
                myBooking
                  ? isServing
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                    : 'bg-[#5B50E5] text-white border-[#5B50E5]'
                  : 'bg-slate-50/80 border-slate-100 text-slate-900'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-medium mb-1 opacity-80">
                <span>YOUR TOKEN</span>
                <Users className="w-4 h-4" />
              </div>
              <div className="text-3xl font-extrabold font-mono tracking-tight">
                {myBooking ? `Token #${myBooking.tokenNumber}` : 'No Booking Yet'}
              </div>
              <p className="text-xs mt-1 opacity-85">
                {myBooking ? (
                  isServing ? (
                    '👉 It is your turn now! Enter Dr. Rajeev\'s Cabin'
                  ) : isWaiting ? (
                    `Status: WAITING in queue (${myQueueData?.patientsAhead ?? 0} ahead)`
                  ) : isAbsent ? (
                    'Status: ABSENT (Contact front-desk to recall)'
                  ) : (
                    'Status: COMPLETED'
                  )
                ) : (
                  'Reserve a token for your preferred date and session below'
                )}
              </p>
            </div>

            {/* Estimated Wait */}
            <div className="bg-slate-50/80 rounded-xl p-5 border border-slate-100">
              <div className="flex items-center justify-between text-xs text-slate-500 font-medium mb-1">
                <span>ESTIMATED WAIT</span>
                <Sparkles className="w-4 h-4 text-amber-500" />
              </div>
              <div className="text-3xl font-extrabold text-slate-900 font-mono tracking-tight">
                {myBooking && isWaiting
                  ? `~${myQueueData?.estimatedWaitMinutes ?? 10} mins`
                  : isServing
                  ? 'Inside Cabin'
                  : 'N/A'}
              </div>
              <p className="text-xs text-slate-500 mt-1">
                {myBooking && isWaiting
                  ? `${myQueueData?.patientsAhead ?? 0} patient(s) ahead of you`
                  : 'Average consultation: ~10 mins'}
              </p>
            </div>
          </div>
        </div>

        {/* 2-Column Section: Book Token & Prescriptions */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Booking Card */}
          <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 text-[#5B50E5] flex items-center justify-center">
                  <Calendar className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Book an Appointment</h3>
                  <p className="text-xs text-slate-500">Choose a date and clinic session</p>
                </div>
              </div>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                40 tokens per day
              </span>
            </div>

            {myBooking && myBooking.queueStatus !== 'CANCELLED' ? (
              <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center gap-2 text-emerald-700 font-semibold text-sm">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  Active Token Reserved
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  You already hold <strong className="text-slate-900 font-mono">Token #{myBooking.tokenNumber}</strong> for {myBooking.visitDate} in the {myBooking.session} session. Each patient may hold one active booking per date.
                </p>
                <div className="pt-2 flex items-center justify-between text-xs text-slate-500 border-t border-slate-200">
                  <span>Source: {myBooking.bookingSource.toUpperCase()}</span>
                  <span>Fee: ₹{myBooking.manualFeeStatus?.amount} ({myBooking.manualFeeStatus?.status})</span>
                </div>
              </div>
            ) : (
              <form onSubmit={handleBookToken} className="space-y-4">
                <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 text-amber-900 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-amber-700" />
                  <span>
                    No online payments required. Booking creates your unique queue token. Consultation fee (₹500) is paid manually at reception if applicable.
                  </span>
                </div>

                <div>
                  <fieldset>
                    <legend className="block text-xs font-medium text-slate-700 mb-2">Appointment date</legend>
                    <div className="rounded-xl border border-slate-200 overflow-hidden">
                      <div className="flex items-center justify-between px-3 py-2 bg-slate-50 border-b border-slate-200">
                        <button
                          type="button"
                          aria-label="Previous month"
                          disabled={calendarMonth.getFullYear() === new Date().getFullYear() && calendarMonth.getMonth() === new Date().getMonth()}
                          onClick={() => setCalendarMonth(month => new Date(month.getFullYear(), month.getMonth() - 1, 1))}
                          className="p-1.5 rounded-lg text-slate-600 hover:bg-white disabled:opacity-30 disabled:cursor-not-allowed"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <span className="text-sm font-semibold text-slate-800">
                          {calendarMonth.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
                        </span>
                        <button
                          type="button"
                          aria-label="Next month"
                          onClick={() => setCalendarMonth(month => new Date(month.getFullYear(), month.getMonth() + 1, 1))}
                          className="p-1.5 rounded-lg text-slate-600 hover:bg-white"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="grid grid-cols-7 px-2 pt-2 text-center text-[10px] font-semibold uppercase text-slate-400">
                        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => <span key={day}>{day}</span>)}
                      </div>
                      <div className="grid grid-cols-7 gap-1 p-2">
                        {calendarDates.map(date => {
                          const dateString = formatLocalDate(date);
                          const inMonth = date.getMonth() === calendarMonth.getMonth();
                          const disabled = !inMonth || dateString < todayString || date.getDay() === 0;
                          return (
                            <button
                              key={dateString}
                              type="button"
                              disabled={disabled}
                              aria-pressed={dateString === selectedDate}
                              aria-label={`${date.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}${date.getDay() === 0 ? ', closed' : ''}`}
                              onClick={() => setSelectedDate(dateString)}
                              className={`aspect-square rounded-lg text-xs font-medium transition-colors ${
                                dateString === selectedDate
                                  ? 'bg-[#5B50E5] text-white'
                                  : disabled
                                  ? 'text-slate-300 cursor-not-allowed'
                                  : 'text-slate-700 hover:bg-indigo-50'
                              }`}
                            >
                              {date.getDate()}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-500">Selected: {new Date(`${selectedDate}T00:00:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}. Closed Sundays.</p>
                  </fieldset>
                </div>

                <fieldset>
                  <legend className="block text-xs font-medium text-slate-700 mb-2">Clinic session</legend>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {sessionOptions.map(session => (
                      <button
                        key={session.id}
                        type="button"
                        aria-pressed={selectedSession === session.id}
                        onClick={() => setSelectedSession(session.id)}
                        className={`rounded-xl border p-3 text-left transition-colors ${selectedSession === session.id ? 'border-[#5B50E5] bg-indigo-50 ring-1 ring-[#5B50E5]' : 'border-slate-200 hover:border-slate-300'}`}
                      >
                        <span className="block text-sm font-semibold text-slate-900">{session.label}</span>
                        <span className="block mt-1 text-[10px] text-slate-500">{session.hours}</span>
                      </button>
                    ))}
                  </div>
                </fieldset>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Contact Phone Number (Optional)
                  </label>
                  <input
                    type="tel"
                    value={bookingContact}
                    onChange={(e) => setBookingContact(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#5B50E5]/20 focus:border-[#5B50E5]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Primary Skin Concern / Reason for Visit (Optional)
                  </label>
                  <textarea
                    rows={3}
                    value={bookingNotes}
                    onChange={(e) => setBookingNotes(e.target.value)}
                    placeholder="e.g. Acne breakout on cheeks, eczema itch, allergy follow-up..."
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#5B50E5]/20 focus:border-[#5B50E5]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={bookingLoading}
                  className="w-full py-2.5 px-4 rounded-xl text-sm font-semibold text-white bg-[#5B50E5] hover:bg-[#4C41D3] shadow-sm transition-all disabled:opacity-50"
                >
                  {bookingLoading ? 'Allocating Token...' : `Book ${selectedSessionDetails.label} Session`}
                </button>
              </form>
            )}
          </div>

          {/* Secure Prescription Locker */}
          <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-indigo-50 text-[#5B50E5] flex items-center justify-center">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">My Prescriptions</h3>
                    <p className="text-xs text-slate-500">Access-controlled medical documents</p>
                  </div>
                </div>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-[#5B50E5]">
                  {prescriptions.length} Records
                </span>
              </div>

              {prescriptions.length === 0 ? (
                <div className="text-center py-10 px-4 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  <FileText className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-slate-700">No prescriptions uploaded yet</p>
                  <p className="text-xs text-slate-400 mt-1">
                    Once Dr. Rajeev completes your consultation and uploads your treatment plan, it will appear here securely.
                  </p>
                </div>
              ) : (
                <div className="space-y-3 max-h-[320px] overflow-y-auto pr-1">
                  {prescriptions.map((rx) => (
                    <div
                      key={rx._id}
                      className="p-4 rounded-xl bg-slate-50 border border-slate-100 hover:border-indigo-100 transition-all flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900">
                            {rx.originalName}
                          </span>
                          {rx.tokenNumber && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-indigo-100 text-[#5B50E5] font-mono font-medium">
                              Token #{rx.tokenNumber}
                            </span>
                          )}
                        </div>
                        {rx.notes && (
                          <p className="text-xs text-slate-600 line-clamp-2">
                            "{rx.notes}"
                          </p>
                        )}
                        <p className="text-[10px] text-slate-400">
                          Uploaded by {rx.uploadedBy} · {new Date(rx.uploadedAt).toLocaleDateString()}
                        </p>
                      </div>

                      <button
                        onClick={() => handleDownloadRx(rx)}
                        className="p-2 rounded-xl bg-white border border-slate-200 text-[#5B50E5] hover:bg-[#5B50E5] hover:text-white transition-all shadow-2xs shrink-0"
                        title="Download Document"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-4 pt-4 border-t border-slate-100 text-[11px] text-slate-400 flex items-center justify-between">
              <span>Encrypted server storage</span>
              <span>Protected by JWT RBAC</span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
