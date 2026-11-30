import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuth } from './AuthContext';

export interface BookingRecord {
  _id: string;
  patientId: string;
  patientName: string;
  patientContact?: string;
  patientAddress?: string;
  visitDate: string;
  session: 'morning' | 'afternoon' | 'evening';
  tokenNumber: number;
  bookingSource: 'online' | 'walkin';
  queueStatus: 'WAITING' | 'SERVING' | 'ABSENT' | 'COMPLETED' | 'CANCELLED';
  manualFeeStatus: {
    amount: number;
    status: 'due' | 'collected';
    method: string;
  };
  calledAt?: string;
  completedAt?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface QueueStats {
  totalPatients: number;
  capacity: number;
  servingToken: number | null;
  servingPatient: string | null;
  waitingCount: number;
  walkinCount: number;
  onlineCount: number;
  absentCount: number;
  completedCount: number;
}

interface QueueContextType {
  socketConnected: boolean;
  bookings: BookingRecord[];
  stats: QueueStats;
  serving: BookingRecord | null;
  waitingList: BookingRecord[];
  absentList: BookingRecord[];
  completedList: BookingRecord[];
  loading: boolean;
  refreshQueue: () => Promise<void>;
  callNext: (tokenNumber?: number, bookingId?: string, session?: BookingRecord['session']) => Promise<{ success: boolean; message: string }>;
  completeConsultation: (tokenNumber?: number, bookingId?: string, session?: BookingRecord['session']) => Promise<{ success: boolean; message: string }>;
  markAbsent: (tokenNumber?: number, bookingId?: string, session?: BookingRecord['session']) => Promise<{ success: boolean; message: string }>;
  recallAbsent: (bookingId: string) => Promise<{ success: boolean; message: string }>;
  registerWalkin: (data: { fullName: string; patientContact?: string; residentialAddress?: string; notes?: string; visitDate?: string; session?: BookingRecord['session'] }) => Promise<{ success: boolean; message: string; booking?: BookingRecord }>;
  toggleFee: (bookingId: string, status?: 'due' | 'collected', method?: string, amount?: number) => Promise<{ success: boolean; message: string }>;
  bookPatientToken: (visitDate: string, session: BookingRecord['session'], notes?: string, contact?: string) => Promise<{ success: boolean; message: string; booking?: BookingRecord }>;
}

const initialStats: QueueStats = {
  totalPatients: 0,
  capacity: 40,
  servingToken: null,
  servingPatient: null,
  waitingCount: 0,
  walkinCount: 0,
  onlineCount: 0,
  absentCount: 0,
  completedCount: 0
};

const QueueContext = createContext<QueueContextType | undefined>(undefined);

export const QueueProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { token, user } = useAuth();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [socketConnected, setSocketConnected] = useState(false);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [stats, setStats] = useState<QueueStats>(initialStats);
  const [loading, setLoading] = useState(false);

  // Fetch full queue data from backend
  const refreshQueue = useCallback(async () => {
    try {
      const headers: HeadersInit = {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache'
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      // If user is admin, fetch admin queue; otherwise fetch patient available status
      if (user?.role === 'admin') {
        const res = await fetch(`/api/admin/queue?_t=${Date.now()}`, {
          headers,
          cache: 'no-store'
        });
        const text = await res.text();
        let data: any = null;
        try { data = text ? JSON.parse(text) : null; } catch {}
        if (data && data.success) {
          setBookings(data.bookings || []);
          setStats(data.stats || initialStats);
        }
      } else {
        const res = await fetch(`/api/patient/available-tokens?_t=${Date.now()}`, {
          headers,
          cache: 'no-store'
        });
        const text = await res.text();
        let data: any = null;
        try { data = text ? JSON.parse(text) : null; } catch {}
        if (data && data.success) {
          setStats(prev => ({
            ...prev,
            totalPatients: data.totalBooked,
            waitingCount: data.waitingCount,
            servingToken: data.currentlyServingToken,
            servingPatient: data.currentlyServingPatient,
            capacity: data.dailyCapacity
          }));
        }
      }
    } catch (err) {
      console.error('Failed to fetch queue:', err);
      throw err;
    }
  }, [token, user]);

  // Initialize Socket.IO connection
  useEffect(() => {
    const newSocket = io(window.location.origin, {
      transports: ['websocket', 'polling']
    });

    newSocket.on('connect', () => {
      console.log('⚡ Socket.IO connected with ID:', newSocket.id);
      setSocketConnected(true);
    });

    newSocket.on('disconnect', () => {
      console.log('⚡ Socket.IO disconnected');
      setSocketConnected(false);
    });

    // Real-time queue event handler
    newSocket.on('queue:updated', (payload) => {
      console.log('⚡ Real-time queue update received:', payload);
      // Immediately refresh the authoritative state
      refreshQueue();
    });

    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
    };
  }, [refreshQueue]);

  // Initial fetch on mount or auth change
  useEffect(() => {
    refreshQueue();
  }, [refreshQueue]);

  // Admin Actions
  const callNext = async (tokenNumber?: number, bookingId?: string, session?: BookingRecord['session']) => {
    if (!token) return { success: false, message: 'Unauthenticated' };
    try {
      const res = await fetch('/api/admin/call-next', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ tokenNumber, bookingId, session })
      });
      let data: any = null;
      const text = await res.text();
      try { data = text ? JSON.parse(text) : null; } catch {}

      if (data && data.success) {
        await refreshQueue();
        return { success: true, message: data.message };
      }
      return { success: false, message: data?.message || (res.ok ? 'Queue advanced' : `Error (${res.status})`) };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Network error' };
    }
  };

  const completeConsultation = async (tokenNumber?: number, bookingId?: string, session?: BookingRecord['session']) => {
    if (!token) return { success: false, message: 'Unauthenticated' };
    try {
      const res = await fetch('/api/admin/complete-consultation', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ tokenNumber, bookingId, session })
      });
      let data: any = null;
      const text = await res.text();
      try { data = text ? JSON.parse(text) : null; } catch {}

      if (data && data.success) {
        await refreshQueue();
        return { success: true, message: data.message || 'Consultation marked as completed' };
      }
      if (res.ok) {
        await refreshQueue();
        return { success: true, message: 'Consultation marked as completed' };
      }
      return { success: false, message: data?.message || `Server error (${res.status})` };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Network error' };
    }
  };

  const markAbsent = async (tokenNumber?: number, bookingId?: string, session?: BookingRecord['session']) => {
    if (!token) return { success: false, message: 'Unauthenticated' };
    try {
      const res = await fetch('/api/admin/mark-absent', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ tokenNumber, bookingId, session })
      });
      let data: any = null;
      const text = await res.text();
      try { data = text ? JSON.parse(text) : null; } catch {}

      if (data && data.success) {
        await refreshQueue();
        return { success: true, message: data.message };
      }
      return { success: false, message: data?.message || (res.ok ? 'Marked absent' : `Error (${res.status})`) };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Network error' };
    }
  };

  const recallAbsent = async (bookingId: string) => {
    if (!token) return { success: false, message: 'Unauthenticated' };
    try {
      const res = await fetch('/api/admin/recall-absent', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ bookingId })
      });
      const data = await res.json();
      if (data.success) {
        await refreshQueue();
        return { success: true, message: data.message };
      }
      return { success: false, message: data.message || 'Failed to recall patient' };
    } catch (err: any) {
      return { success: false, message: err.message || 'Network error' };
    }
  };

  const registerWalkin = async (data: {
    fullName: string;
    patientContact?: string;
    residentialAddress?: string;
    notes?: string;
    visitDate?: string;
    session?: BookingRecord['session'];
  }) => {
    if (!token) return { success: false, message: 'Unauthenticated' };
    try {
      const res = await fetch('/api/admin/walkin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(data)
      });
      const resData = await res.json();
      if (resData.success) {
        await refreshQueue();
        return { success: true, message: resData.message, booking: resData.booking };
      }
      return { success: false, message: resData.message || 'Failed to register walk-in' };
    } catch (err: any) {
      return { success: false, message: err.message || 'Network error' };
    }
  };

  const toggleFee = async (bookingId: string, status?: 'due' | 'collected', method?: string, amount?: number) => {
    if (!token) return { success: false, message: 'Unauthenticated' };
    try {
      const res = await fetch('/api/admin/manual-fee', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ bookingId, status, method, amount })
      });
      const data = await res.json();
      if (data.success) {
        await refreshQueue();
        return { success: true, message: data.message };
      }
      return { success: false, message: data.message || 'Failed to toggle fee' };
    } catch (err: any) {
      return { success: false, message: err.message || 'Network error' };
    }
  };

  // Patient Booking Action
  const bookPatientToken = async (visitDate: string, session: BookingRecord['session'], notes?: string, contact?: string) => {
    if (!token) return { success: false, message: 'Please log in to book a token.' };
    try {
      const res = await fetch('/api/patient/book-token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ visitDate, session, notes, patientContact: contact })
      });
      const data = await res.json();
      if (data.success) {
        await refreshQueue();
        return { success: true, message: data.message, booking: data.booking };
      }
      return { success: false, message: data.message || 'Booking failed' };
    } catch (err: any) {
      return { success: false, message: err.message || 'Network error' };
    }
  };

  const serving = bookings.find(b => b.queueStatus === 'SERVING') || null;
  const waitingList = bookings.filter(b => b.queueStatus === 'WAITING');
  const absentList = bookings.filter(b => b.queueStatus === 'ABSENT');
  const completedList = bookings.filter(b => b.queueStatus === 'COMPLETED');

  return (
    <QueueContext.Provider
      value={{
        socketConnected,
        bookings,
        stats,
        serving,
        waitingList,
        absentList,
        completedList,
        loading,
        refreshQueue,
        callNext,
        completeConsultation,
        markAbsent,
        recallAbsent,
        registerWalkin,
        toggleFee,
        bookPatientToken
      }}
    >
      {children}
    </QueueContext.Provider>
  );
};

export const useQueue = () => {
  const context = useContext(QueueContext);
  if (!context) {
    throw new Error('useQueue must be used within a QueueProvider');
  }
  return context;
};
