import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Plane,
  Hotel,
  CalendarCheck,
  MapPin,
  MoreHorizontal,
  Plus,
  ExternalLink,
  Search,
  ChevronDown,
  ChevronUp,
  WifiOff,
  Download,
  Copy,
  Printer,
  X,
  Trash2,
  Edit3,
  Settings,
  Image as ImageIcon,
  Check,
  FileText,
  Clock,
  Hash,
  Cloud,
  CalendarRange,
} from 'lucide-react';
import { createClient } from '@supabase/supabase-js';

const STORAGE_KEY = 'couple_trip_planner_v1';
const SUPABASE_CFG_KEY = 'couple_trip_supabase_cfg_v1';

const CATEGORIES = [
  {
    id: 'transport',
    label: '항공/기차',
    icon: Plane,
    badgeClass: 'bg-sky-100 text-sky-700 border-sky-200',
    dotClass: 'bg-sky-500',
  },
  {
    id: 'hotel',
    label: '숙소/체크인',
    icon: Hotel,
    badgeClass: 'bg-indigo-100 text-indigo-700 border-indigo-200',
    dotClass: 'bg-indigo-500',
  },
  {
    id: 'reserved',
    label: '예약 장소',
    icon: CalendarCheck,
    badgeClass: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    dotClass: 'bg-emerald-500',
  },
  {
    id: 'place',
    label: '일반 방문/식당',
    icon: MapPin,
    badgeClass: 'bg-amber-100 text-amber-700 border-amber-200',
    dotClass: 'bg-amber-500',
  },
  {
    id: 'other',
    label: '기타',
    icon: MoreHorizontal,
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    dotClass: 'bg-slate-500',
  },
];

const getCategoryMeta = (id) =>
  CATEGORIES.find((c) => c.id === id) || CATEGORIES[4];

const formatShortDate = (dateStr) => {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${Number(parts[1])}/${Number(parts[2])}`;
};

const getDayOfWeek = (dateStr) => {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return '';
  return ['일', '월', '화', '수', '목', '금', '토'][d.getDay()];
};

const uid = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const buildDaysFromRange = (startStr, endStr, existingDays = []) => {
  if (!startStr || !endStr) return null;
  const start = new Date(startStr + 'T00:00:00');
  const end = new Date(endStr + 'T00:00:00');
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
    return null;
  }

  const existingByDate = new Map();
  existingDays.forEach((d) => {
    if (d.date) existingByDate.set(d.date, d);
  });

  const nextDays = [];
  const cursor = new Date(start);
  let count = 0;
  while (cursor <= end && count < 60) {
    const yyyy = cursor.getFullYear();
    const mm = String(cursor.getMonth() + 1).padStart(2, '0');
    const dd = String(cursor.getDate()).padStart(2, '0');
    const dateKey = `${yyyy}-${mm}-${dd}`;
    const prev = existingByDate.get(dateKey);
    nextDays.push(
      prev
        ? prev
        : {
            id: uid(),
            date: dateKey,
            label: '',
            items: [],
          }
    );
    cursor.setDate(cursor.getDate() + 1);
    count += 1;
  }
  return nextDays;
};

const makeInitialTrip = () => ({
  title: '우리의 여행 일정',
  subtitle: '여기를 눌러 제목과 대표 사진을 설정하세요',
  coverImage: '',
  startDate: '',
  endDate: '',
  days: [],
  updatedAt: new Date().toISOString(),
});

const loadLocalTrip = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return makeInitialTrip();
    const parsed = JSON.parse(raw);
    return {
      title: parsed.title ?? '우리의 여행 일정',
      subtitle: parsed.subtitle ?? '',
      coverImage: parsed.coverImage ?? '',
      startDate: parsed.startDate ?? '',
      endDate: parsed.endDate ?? '',
      days: Array.isArray(parsed.days) ? parsed.days : [],
      updatedAt: parsed.updatedAt ?? new Date().toISOString(),
    };
  } catch {
    return makeInitialTrip();
  }
};

const loadSupabaseCfg = () => {
  try {
    const raw = localStorage.getItem(SUPABASE_CFG_KEY);
    if (!raw) return { url: '', anonKey: '', tripId: 'our-trip' };
    return JSON.parse(raw);
  } catch {
    return { url: '', anonKey: '', tripId: 'our-trip' };
  }
};

const sortItemsByTime = (items) =>
  [...items].sort((a, b) => {
    const ta = a.startTime || a.time || '99:99';
    const tb = b.startTime || b.time || '99:99';
    return ta.localeCompare(tb);
  });

const buildGoogleMapsUrl = (item) => {
  if (item.mapUrl && item.mapUrl.trim()) return item.mapUrl.trim();
  const q = item.placeName || item.title || '';
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
};

const generateTripText = (trip) => {
  const lines = [];
  lines.push(`✈️ ${trip.title || '여행 일정'}`);
  if (trip.subtitle) lines.push(trip.subtitle);
  if (trip.startDate && trip.endDate) {
    lines.push(`기간: ${trip.startDate} ~ ${trip.endDate}`);
  }
  lines.push(`백업 일시: ${new Date().toLocaleString('ko-KR')}`);
  lines.push('='.repeat(32));

  if (!trip.days.length) {
    lines.push('\n등록된 일정이 없습니다.');
    return lines.join('\n');
  }

  trip.days.forEach((day, idx) => {
    const datePart = day.date
      ? ` - ${formatShortDate(day.date)}(${getDayOfWeek(day.date)})`
      : '';
    lines.push(`\n[Day ${idx + 1}${datePart}] ${day.label || ''}`.trim());
    lines.push('-'.repeat(28));

    const sorted = sortItemsByTime(day.items || []);
    if (!sorted.length) {
      lines.push('  (일정 없음)');
      return;
    }

    sorted.forEach((item) => {
      const cat = getCategoryMeta(item.type);
      const timeLabel =
        item.type === 'transport'
          ? `${item.startTime || '--:--'} → ${item.endTime || '--:--'}`
          : item.time || '--:--';
      lines.push(`• ${timeLabel} [${cat.label}] ${item.placeName || item.title || ''}`);
      if (item.type === 'transport') {
        if (item.flightNumber) lines.push(`  - 편명/열차: ${item.flightNumber}`);
        if (item.bookingCode) lines.push(`  - 예약번호: ${item.bookingCode}`);
      } else {
        if (item.isReserved) lines.push('  - 예약 완료');
        if (item.bookingCode) lines.push(`  - 예약번호: ${item.bookingCode}`);
      }
      if (item.memo) lines.push(`  - 메모: ${item.memo.replace(/\n/g, '\n    ')}`);
      if (item.placeName || item.mapUrl) {
        lines.push(`  - 지도: ${buildGoogleMapsUrl(item)}`);
      }
    });
  });

  return lines.join('\n');
};

export default function App() {
  const [trip, setTrip] = useState(loadLocalTrip);
  const [selectedDayId, setSelectedDayId] = useState(() => {
    const initial = loadLocalTrip();
    return initial.days[0]?.id || null;
  });
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [expandedMemos, setExpandedMemos] = useState({});
  const [toast, setToast] = useState('');

  // Modals
  const [heroModalOpen, setHeroModalOpen] = useState(false);
  const [heroDraft, setHeroDraft] = useState({
    title: '',
    subtitle: '',
    coverImage: '',
    startDate: '',
    endDate: '',
  });

  const [rangeModalOpen, setRangeModalOpen] = useState(false);
  const [rangeDraft, setRangeDraft] = useState({ startDate: '', endDate: '' });

  const [dayModalOpen, setDayModalOpen] = useState(false);
  const [editingDayId, setEditingDayId] = useState(null);
  const [dayDraft, setDayDraft] = useState({ date: '', label: '' });

  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItemId, setEditingItemId] = useState(null);
  const [itemDraft, setItemDraft] = useState({
    type: 'place',
    time: '10:00',
    startTime: '09:00',
    endTime: '11:30',
    placeName: '',
    flightNumber: '',
    bookingCode: '',
    isReserved: false,
    mapUrl: '',
    memo: '',
  });

  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [printMode, setPrintMode] = useState(false);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sbCfg, setSbCfg] = useState(loadSupabaseCfg);
  const [sbStatus, setSbStatus] = useState('local');

  const fileInputRef = useRef(null);
  const supabaseRef = useRef(null);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2400);
  };

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(trip));
    } catch {
      showToast('저장 공간이 부족해 사진 크기를 줄여 주세요.');
    }
  }, [trip]);

  useEffect(() => {
    if (!trip.days.length) {
      setSelectedDayId(null);
      return;
    }
    if (!trip.days.some((d) => d.id === selectedDayId)) {
      setSelectedDayId(trip.days[0].id);
    }
  }, [trip.days, selectedDayId]);

  useEffect(() => {
    if (!sbCfg.url || !sbCfg.anonKey || !sbCfg.tripId) {
      supabaseRef.current = null;
      setSbStatus('local');
      return;
    }
    try {
      const client = createClient(sbCfg.url, sbCfg.anonKey);
      supabaseRef.current = client;

      let active = true;
      (async () => {
        const { data, error } = await client
          .from('trips')
          .select('data')
          .eq('id', sbCfg.tripId)
          .maybeSingle();

        if (!active) return;
        if (error) {
          setSbStatus('error');
          return;
        }
        setSbStatus('connected');
        if (data?.data) {
          setTrip(data.data);
        }
      })();

      const channel = client
        .channel(`trip-${sbCfg.tripId}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'trips',
            filter: `id=eq.${sbCfg.tripId}`,
          },
          (payload) => {
            if (payload.new?.data) {
              setTrip(payload.new.data);
            }
          }
        )
        .subscribe();

      return () => {
        active = false;
        client.removeChannel(channel);
      };
    } catch {
      setSbStatus('error');
    }
  }, [sbCfg.url, sbCfg.anonKey, sbCfg.tripId]);

  const updateTrip = (updater) => {
    setTrip((prev) => {
      const nextBase = typeof updater === 'function' ? updater(prev) : updater;
      const next = { ...nextBase, updatedAt: new Date().toISOString() };
      if (supabaseRef.current && sbCfg.tripId && isOnline) {
        supabaseRef.current
          .from('trips')
          .upsert({ id: sbCfg.tripId, data: next, updated_at: next.updatedAt })
          .then(({ error }) => {
            if (error) setSbStatus('error');
            else setSbStatus('connected');
          });
      }
      return next;
    });
  };

  const selectedDay = useMemo(
    () => trip.days.find((d) => d.id === selectedDayId) || null,
    [trip.days, selectedDayId]
  );

  const selectedDayIndex = useMemo(
    () => trip.days.findIndex((d) => d.id === selectedDayId),
    [trip.days, selectedDayId]
  );

  const sortedItems = useMemo(
    () => sortItemsByTime(selectedDay?.items || []),
    [selectedDay]
  );

  // Hero handlers
  const openHeroModal = () => {
    setHeroDraft({
      title: trip.title,
      subtitle: trip.subtitle,
      coverImage: trip.coverImage,
      startDate: trip.startDate || trip.days[0]?.date || '',
      endDate: trip.endDate || trip.days[trip.days.length - 1]?.date || '',
    });
    setHeroModalOpen(true);
  };

  const handleCoverUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setHeroDraft((prev) => ({ ...prev, coverImage: String(reader.result || '') }));
    };
    reader.readAsDataURL(file);
  };

  const saveHero = () => {
    let generatedDays = null;
    if (heroDraft.startDate && heroDraft.endDate) {
      generatedDays = buildDaysFromRange(heroDraft.startDate, heroDraft.endDate, trip.days);
      if (!generatedDays) {
        showToast('도착일은 출발일보다 빠를 수 없습니다.');
        return;
      }
    }

    updateTrip((prev) => ({
      ...prev,
      title: heroDraft.title.trim() || '우리의 여행 일정',
      subtitle: heroDraft.subtitle.trim(),
      coverImage: heroDraft.coverImage.trim(),
      startDate: heroDraft.startDate,
      endDate: heroDraft.endDate,
      days: generatedDays ?? prev.days,
    }));

    if (generatedDays && generatedDays.length > 0) {
      setSelectedDayId(
