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
      setSelectedDayId(generatedDays[0].id);
      showToast(`저장 완료! ${generatedDays.length}일 일정이 생성되었습니다.`);
    } else {
      showToast('여행 정보를 저장했습니다.');
    }
    setHeroModalOpen(false);
  };

  // Range modal handlers
  const openRangeModal = () => {
    setRangeDraft({
      startDate: trip.startDate || trip.days[0]?.date || '',
      endDate: trip.endDate || trip.days[trip.days.length - 1]?.date || '',
    });
    setRangeModalOpen(true);
  };

  const applyDateRange = () => {
    if (!rangeDraft.startDate || !rangeDraft.endDate) {
      showToast('출발일과 도착일을 모두 선택해 주세요.');
      return;
    }
    const generated = buildDaysFromRange(rangeDraft.startDate, rangeDraft.endDate, trip.days);
    if (!generated) {
      showToast('도착일은 출발일과 같거나 이후여야 합니다.');
      return;
    }
    updateTrip((prev) => ({
      ...prev,
      startDate: rangeDraft.startDate,
      endDate: rangeDraft.endDate,
      days: generated,
    }));
    setSelectedDayId(generated[0]?.id || null);
    setRangeModalOpen(false);
    showToast(`${generated.length}일 일정이 한 번에 생성되었습니다.`);
  };

  // Day handlers
  const openAddDay = () => {
    const lastDay = trip.days[trip.days.length - 1];
    let nextDate = '';
    if (lastDay?.date) {
      const d = new Date(lastDay.date + 'T00:00:00');
      if (!Number.isNaN(d.getTime())) {
        d.setDate(d.getDate() + 1);
        nextDate = d.toISOString().slice(0, 10);
      }
    }
    setEditingDayId(null);
    setDayDraft({ date: nextDate, label: '' });
    setDayModalOpen(true);
  };

  const openEditDay = (day) => {
    setEditingDayId(day.id);
    setDayDraft({ date: day.date || '', label: day.label || '' });
    setDayModalOpen(true);
  };

  const saveDay = () => {
    if (editingDayId) {
      updateTrip((prev) => ({
        ...prev,
        days: prev.days.map((d) =>
          d.id === editingDayId
            ? { ...d, date: dayDraft.date, label: dayDraft.label.trim() }
            : d
        ),
      }));
      showToast('날짜를 수정했습니다.');
    } else {
      const newDay = {
        id: uid(),
        date: dayDraft.date,
        label: dayDraft.label.trim(),
        items: [],
      };
      updateTrip((prev) => ({ ...prev, days: [...prev.days, newDay] }));
      setSelectedDayId(newDay.id);
      showToast('새 날짜를 추가했습니다.');
    }
    setDayModalOpen(false);
  };

  const deleteDay = () => {
    if (!editingDayId) return;
    if (!window.confirm('이 날짜와 포함된 일정을 모두 삭제할까요?')) return;
    updateTrip((prev) => ({
      ...prev,
      days: prev.days.filter((d) => d.id !== editingDayId),
    }));
    setDayModalOpen(false);
    showToast('날짜를 삭제했습니다.');
  };

  // Item handlers
  const openAddItem = () => {
    if (!selectedDay) {
      openRangeModal();
      return;
    }
    setEditingItemId(null);
    setItemDraft({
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
    setItemModalOpen(true);
  };

  const openEditItem = (item) => {
    setEditingItemId(item.id);
    setItemDraft({
      type: item.type || 'place',
      time: item.time || '10:00',
      startTime: item.startTime || '09:00',
      endTime: item.endTime || '11:30',
      placeName: item.placeName || '',
      flightNumber: item.flightNumber || '',
      bookingCode: item.bookingCode || '',
      isReserved: Boolean(item.isReserved),
      mapUrl: item.mapUrl || '',
      memo: item.memo || '',
    });
    setItemModalOpen(true);
  };

  const saveItem = () => {
    if (!itemDraft.placeName.trim()) {
      showToast('장소명 또는 일정 이름을 입력해 주세요.');
      return;
    }
    const payload = {
      id: editingItemId || uid(),
      ...itemDraft,
      placeName: itemDraft.placeName.trim(),
      flightNumber: itemDraft.flightNumber.trim(),
      bookingCode: itemDraft.bookingCode.trim(),
      mapUrl: itemDraft.mapUrl.trim(),
    };
    updateTrip((prev) => ({
      ...prev,
      days: prev.days.map((d) => {
        if (d.id !== selectedDayId) return d;
        const nextItems = editingItemId
          ? (d.items || []).map((it) => (it.id === editingItemId ? payload : it))
          : [...(d.items || []), payload];
        return { ...d, items: sortItemsByTime(nextItems) };
      }),
    }));
    setItemModalOpen(false);
    showToast(editingItemId ? '일정을 수정했습니다.' : '일정을 추가했습니다.');
  };

  const deleteItem = () => {
    if (!editingItemId) return;
    if (!window.confirm('이 일정을 삭제할까요?')) return;
    updateTrip((prev) => ({
      ...prev,
      days: prev.days.map((d) =>
        d.id === selectedDayId
          ? { ...d, items: (d.items || []).filter((it) => it.id !== editingItemId) }
          : d
      ),
    }));
    setItemModalOpen(false);
    showToast('일정을 삭제했습니다.');
  };

  // Backup handlers
  const downloadTxt = () => {
    const text = generateTripText(trip);
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(trip.title || 'trip').replace(/\s+/g, '_')}_일정백업.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('텍스트 백업 파일을 다운로드했습니다.');
  };

  const copyTxt = async () => {
    const text = generateTripText(trip);
    try {
      await navigator.clipboard.writeText(text);
      showToast('전체 일정을 클립보드에 복사했습니다.');
    } catch {
      showToast('복사에 실패했습니다. 다운로드 기능을 이용해 주세요.');
    }
  };

  const openPrintView = () => {
    setBackupModalOpen(false);
    setPrintMode(true);
  };

  const saveSupabaseConfig = () => {
    localStorage.setItem(SUPABASE_CFG_KEY, JSON.stringify(sbCfg));
    setSettingsOpen(false);
    showToast('동기화 설정을 저장했습니다.');
  };

  const toggleMemo = (id) => {
    setExpandedMemos((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  if (printMode) {
    return (
      <div className="min-h-screen bg-white text-slate-900 p-6 max-w-2xl mx-auto">
        <style>{`
          @media print {
            .no-print { display: none !important; }
            body { background: #fff !important; }
          }
        `}</style>
        <div className="no-print flex items-center justify-between gap-2 mb-6 pb-4 border-b border-slate-200">
          <button
            onClick={() => setPrintMode(false)}
            className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-sm font-semibold"
          >
            ← 돌아가기
          </button>
          <button
            onClick={() => window.print()}
            className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold flex items-center gap-1.5"
          >
            <Printer className="w-4 h-4" />
            인쇄 / PDF 저장
          </button>
        </div>

        <h1 className="text-2xl font-bold mb-1">{trip.title || '여행 일정'}</h1>
        {trip.subtitle && <p className="text-sm text-slate-500 mb-1">{trip.subtitle}</p>}
        {trip.startDate && trip.endDate && (
          <p className="text-xs text-indigo-600 font-medium mb-6">
            {trip.startDate} ~ {trip.endDate}
          </p>
        )}

        {trip.days.length === 0 ? (
          <p className="text-slate-400 text-sm">등록된 일정이 없습니다.</p>
        ) : (
          trip.days.map((day, idx) => (
            <section key={day.id} className="mb-7 break-inside-avoid">
              <h2 className="text-base font-bold text-indigo-700 border-b-2 border-indigo-100 pb-1.5 mb-3">
                Day {idx + 1}
                {day.date ? ` · ${formatShortDate(day.date)} (${getDayOfWeek(day.date)})` : ''}
                {day.label ? ` — ${day.label}` : ''}
              </h2>
              <table className="w-full text-sm border-collapse">
                <tbody>
                  {sortItemsByTime(day.items || []).map((item) => {
                    const cat = getCategoryMeta(item.type);
                    const timeStr =
                      item.type === 'transport'
                        ? `${item.startTime || '--:--'}~${item.endTime || '--:--'}`
                        : item.time || '--:--';
                    return (
                      <tr key={item.id} className="border-b border-slate-100 align-top">
                        <td className="py-2 pr-3 w-24 font-mono text-xs text-slate-600 whitespace-nowrap">
                          {timeStr}
                        </td>
                        <td className="py-2 pr-2">
                          <div className="font-semibold text-slate-900">
                            <span className="text-xs text-indigo-600 mr-1.5">[{cat.label}]</span>
                            {item.placeName}
                          </div>
                          {(item.flightNumber || item.bookingCode || item.isReserved) && (
                            <div className="text-xs text-slate-600 mt-0.5 flex flex-wrap gap-2">
                              {item.flightNumber && <span>편명: {item.flightNumber}</span>}
                              {item.bookingCode && <span>예약번호: {item.bookingCode}</span>}
                              {item.isReserved && <span>✓ 예약 완료</span>}
                            </div>
                          )}
                          {item.memo && (
                            <div className="text-xs text-slate-500 mt-1 whitespace-pre-wrap">
                              {item.memo}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {(!day.items || day.items.length === 0) && (
                    <tr>
                      <td className="py-2 text-xs text-slate-400">등록된 일정 없음</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </section>
          ))
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-28 max-w-md mx-auto relative shadow-sm">
      <style>{`
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>

      {!isOnline && (
        <div className="sticky top-0 z-40 bg-amber-500 text-white text-xs font-medium px-4 py-1.5 flex items-center justify-center gap-1.5">
          <WifiOff className="w-3.5 h-3.5" />
          오프라인 모드 (저장된 일정 표시 중)
        </div>
      )}

      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-slate-100 px-4 py-2.5 flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
          <span
            className={`w-2 h-2 rounded-full ${
              sbStatus === 'connected'
                ? 'bg-emerald-500'
                : sbStatus === 'error'
                ? 'bg-rose-500'
                : 'bg-slate-300'
            }`}
          />
          <span>
            {sbStatus === 'connected'
              ? '실시간 공유 중'
              : sbStatus === 'error'
              ? '동기화 확인 필요'
              : '기기 자동 저장'}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setBackupModalOpen(true)}
            className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1"
          >
            <Download className="w-3.5 h-3.5" />
            비상용 백업
          </button>
          <button
            onClick={() => setSettingsOpen(true)}
            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600"
            aria-label="동기화 설정"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Hero Header: Title ABOVE Photo */}
      <section className="px-4 pt-3 pb-2">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="px-4 pt-3.5 pb-3 flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h1 className="text-xl font-bold text-slate-900 leading-snug break-words">
                {trip.title || '우리의 여행 일정'}
              </h1>
              {trip.subtitle && (
                <p className="text-xs text-slate-500 mt-1 break-words">{trip.subtitle}</p>
              )}
              {trip.startDate && trip.endDate && (
                <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full mt-2">
                  <CalendarRange className="w-3 h-3" />
                  {trip.startDate} ~ {trip.endDate} ({trip.days.length}일)
                </p>
              )}
            </div>
            <button
              onClick={openHeroModal}
              className="shrink-0 bg-slate-100 hover:bg-slate-200 text-slate-700 px-2.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1"
            >
              <Edit3 className="w-3.5 h-3.5" />
              편집
            </button>
          </div>

          <button
            onClick={openHeroModal}
            className="w-full block h-40 bg-gradient-to-br from-indigo-500 to-violet-500 relative overflow-hidden"
            aria-label="대표 사진 편집"
          >
            {trip.coverImage ? (
              <img
                src={trip.coverImage}
                alt="여행 대표 사진"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-white/80 gap-1.5">
                <ImageIcon className="w-10 h-10 opacity-70" />
                <span className="text-xs font-medium">탭해서 대표 사진 넣기</span>
              </div>
            )}
          </button>
        </div>
      </section>

      {/* Horizontal Date Tabs */}
      <nav className="sticky top-[45px] z-20 bg-slate-50/95 backdrop-blur px-4 py-2.5 flex items-center gap-2 overflow-x-auto no-scrollbar border-b border-slate-200/70">
        {trip.days.map((day, idx) => {
          const active = day.id === selectedDayId;
          return (
            <button
              key={day.id}
              onClick={() => {
                if (active) openEditDay(day);
                else setSelectedDayId(day.id);
              }}
              className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all border ${
                active
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300'
              }`}
            >
              <div className="flex items-center gap-1">
                <span>Day {idx + 1}</span>
                {day.date && (
                  <span className={active ? 'text-indigo-100' : 'text-slate-400'}>
                    · {formatShortDate(day.date)}
                  </span>
                )}
              </div>
            </button>
          );
        })}
        <button
          onClick={openRangeModal}
          className="shrink-0 px-3 py-2 rounded-xl text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center gap-1"
        >
          <CalendarRange className="w-3.5 h-3.5" />
          기간 일괄 생성
        </button>
        <button
          onClick={openAddDay}
          className="shrink-0 px-3 py-2 rounded-xl text-xs font-semibold bg-white text-slate-600 border border-dashed border-slate-300 flex items-center gap-1"
        >
          <Plus className="w-3.5 h-3.5" />
          하루 추가
        </button>
      </nav>

      {/* Main Content */}
      <main className="px-4 pt-4">
        {!selectedDay ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-7 text-center mt-2">
            <p className="text-sm font-semibold text-slate-700 mb-1">
              아직 추가된 날짜가 없습니다
            </p>
            <p className="text-xs text-slate-400 mb-4">
              여행 기간(출발일~도착일)을 한 번에 넣으면 Day별 탭이 자동으로 생성됩니다.
            </p>
            <div className="flex items-center justify-center gap-2">
              <button
                onClick={openRangeModal}
                className="px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <CalendarRange className="w-4 h-4" />
                여행 기간 한 번에 넣기
              </button>
              <button
                onClick={openAddDay}
                className="px-3.5 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold inline-flex items-center gap-1"
              >
                <Plus className="w-4 h-4" />
                하루씩
              </button>
            </div>
          </div>
        ) : (
          <>
            <button
              onClick={() => openEditDay(selectedDay)}
              className="w-full mb-3 flex items-center justify-between bg-white px-4 py-2.5 rounded-xl border border-slate-200/80 text-left"
            >
              <div>
                <div className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                  <span>Day {selectedDayIndex + 1}</span>
                  {selectedDay.date && (
                    <span className="text-indigo-600 font-semibold">
                      {formatShortDate(selectedDay.date)} ({getDayOfWeek(selectedDay.date)})
                    </span>
                  )}
                </div>
                {selectedDay.label && (
                  <p className="text-xs text-slate-500 mt-0.5">{selectedDay.label}</p>
                )}
              </div>
              <span className="text-[11px] text-slate-400 flex items-center gap-1">
                <Edit3 className="w-3.5 h-3.5" />
                날짜 수정
              </span>
            </button>

            {sortedItems.length === 0 ? (
              <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-8 text-center">
                <p className="text-sm text-slate-500 mb-1">이 날짜에 등록된 일정이 없어요</p>
                <p className="text-xs text-slate-400">
                  아래 <strong>+ 일정 추가</strong> 버튼을 눌러 시작해 보세요.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {sortedItems.map((item) => {
                  const cat = getCategoryMeta(item.type);
                  const Icon = cat.icon;
                  const isMemoOpen = Boolean(expandedMemos[item.id]);
                  const hasMemo = Boolean(item.memo && item.memo.trim());
                  return (
                    <article
                      key={item.id}
                      className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${cat.badgeClass}`}
                          >
                            <Icon className="w-3 h-3" />
                            {cat.label}
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-slate-600">
                            <Clock className="w-3 h-3 text-slate-400" />
                            {item.type === 'transport'
                              ? `${item.startTime || '--:--'} → ${item.endTime || '--:--'}`
                              : item.time || '--:--'}
                          </span>
                          {item.type !== 'transport' && item.isReserved && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              예약완료
                            </span>
                          )}
                        </div>
                        <button
                          onClick={() => openEditItem(item)}
                          className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 shrink-0"
                          aria-label="일정 수정"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                      </div>

                      <h3 className="text-base font-bold text-slate-900 mt-2">
                        {item.placeName}
                      </h3>

                      {(item.flightNumber || item.bookingCode) && (
                        <div className="mt-2 flex flex-wrap gap-2 text-xs">
                          {item.flightNumber && (
                            <span className="px-2.5 py-1 rounded-lg bg-sky-50 text-sky-800 font-medium">
                              편명/열차: {item.flightNumber}
                            </span>
                          )}
                          {item.bookingCode && (
                            <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-mono font-semibold inline-flex items-center gap-1">
                              <Hash className="w-3 h-3 text-slate-400" />
                              {item.bookingCode}
                            </span>
                          )}
                        </div>
                      )}

                      {hasMemo && (
                        <div className="mt-2.5 bg-slate-50 rounded-xl px-3 py-2">
                          <button
                            onClick={() => toggleMemo(item.id)}
                            className="w-full flex items-center justify-between text-left text-xs text-slate-600 font-medium"
                          >
                            <span className="flex items-center gap-1.5 truncate pr-2">
                              <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span
                                className={
                                  isMemoOpen ? 'font-semibold text-slate-700' : 'truncate'
                                }
                              >
                                {isMemoOpen ? '메모 접기' : item.memo}
                              </span>
                            </span>
                            {isMemoOpen ? (
                              <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                            )}
                          </button>
                          {isMemoOpen && (
                            <p className="text-xs text-slate-700 whitespace-pre-wrap mt-2 leading-relaxed border-t border-slate-200/70 pt-2">
                              {item.memo}
                            </p>
                          )}
                        </div>
                      )}

                      <div className="mt-3 flex items-center justify-end">
                        <a
                          href={buildGoogleMapsUrl(item)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-xs font-semibold"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          구글맵 보기
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </main>

      <div className="fixed bottom-5 left-1/2 -translate-x-1/2 w-full max-w-md px-5 z-20 pointer-events-none">
        <button
          onClick={openAddItem}
          className="pointer-events-auto ml-auto flex items-center gap-1.5 px-5 py-3.5 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-lg shadow-indigo-600/30 active:scale-95 transition-transform"
        >
          <Plus className="w-5 h-5" />
          일정 추가
        </button>
      </div>

      {toast && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white text-xs font-medium px-4 py-2 rounded-full shadow-lg flex items-center gap-1.5">
          <Check className="w-3.5 h-3.5 text-emerald-400" />
          {toast}
        </div>
      )}

      {/* Hero Edit Modal */}
      {heroModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center">
          <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold">여행 제목 · 기간 · 대표 사진</h2>
              <button onClick={() => setHeroModalOpen(false)} className="p-1 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">여행 제목</label>
                <input
                  value={heroDraft.title}
                  onChange={(e) => setHeroDraft((p) => ({ ...p, title: e.target.value }))}
                  placeholder="예: 도쿄 4박 5일 커플 여행"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">부제 / 메모</label>
                <input
                  value={heroDraft.subtitle}
                  onChange={(e) => setHeroDraft((p) => ({ ...p, subtitle: e.target.value }))}
                  placeholder="예: 설레는 첫 해외여행"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="bg-indigo-50/70 border border-indigo-100 rounded-2xl p-3">
                <p className="text-xs font-semibold text-indigo-700 mb-2 flex items-center gap-1">
                  <CalendarRange className="w-3.5 h-3.5" />
                  여행 기간 (입력 시 일별 탭 자동 생성)
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">출발일</label>
                    <input
                      type="date"
                      value={heroDraft.startDate}
                      onChange={(e) =>
                        setHeroDraft((p) => ({ ...p, startDate: e.target.value }))
                      }
                      className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">도착일</label>
                    <input
                      type="date"
                      value={heroDraft.endDate}
                      onChange={(e) => setHeroDraft((p) => ({ ...p, endDate: e.target.value }))}
                      className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                    />
                  </div>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">대표 사진</label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleCoverUpload}
                  className="hidden"
                />
                <div className="flex gap-2 mb-2">
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1 py-2.5 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-semibold"
                  >
                    사진첩에서 선택
                  </button>
                  {heroDraft.coverImage && (
                    <button
                      onClick={() => setHeroDraft((p) => ({ ...p, coverImage: '' }))}
                      className="px-3 py-2.5 rounded-xl bg-rose-50 text-rose-600 text-xs font-semibold"
                    >
                      사진 제거
                    </button>
                  )}
                </div>
                <input
                  value={heroDraft.coverImage}
                  onChange={(e) => setHeroDraft((p) => ({ ...p, coverImage: e.target.value }))}
                  placeholder="또는 이미지 URL 붙여넣기 (https://...)"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>
              <button
                onClick={saveHero}
                className="w-full py-3 rounded-xl bg-indigo-600 text-white font-bold text-sm mt-2"
              >
                저장하기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Date Range Modal */}
      {rangeModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center">
          <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold flex items-center gap-1.5">
                <CalendarRange className="w-4 h-4 text-indigo-600" />
                여행 기간 일괄 생성
              </h2>
              <button onClick={() => setRangeModalOpen(false)} className="p-1 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-500 mb-4">
              출발일과 도착일을 선택하면 Day 1부터 마지막 날까지 탭이 한 번에 만들어집니다. 기존 날짜에 넣어둔 일정은 그대로 유지됩니다.
            </p>
            <div className="grid grid-cols-2 gap-3 mb-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">출발일</label>
                <input
                  type="date"
                  value={rangeDraft.startDate}
                  onChange={(e) =>
                    setRangeDraft((p) => ({ ...p, startDate: e.target.value }))
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">도착일</label>
                <input
                  type="date"
                  value={rangeDraft.endDate}
                  onChange={(e) => setRangeDraft((p) => ({ ...p, endDate: e.target.value }))}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>
            <button
              onClick={applyDateRange}
              className="w-full py-3 rounded-xl bg-indigo-600 text-white font-bold text-sm"
            >
              일별 탭 한 번에 만들기
            </button>
          </div>
        </div>
      )}

      {/* Day Add/Edit Modal */}
      {dayModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center">
          <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold">
                {editingDayId ? '날짜 수정' : '새 날짜 추가'}
              </h2>
              <button onClick={() => setDayModalOpen(false)} className="p-1 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">날짜 선택</label>
                <input
                  type="date"
                  value={dayDraft.date}
                  onChange={(e) => setDayDraft((p) => ({ ...p, date: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  간단한 제목 (선택)
                </label>
                <input
                  value={dayDraft.label}
                  onChange={(e) => setDayDraft((p) => ({ ...p, label: e.target.value }))}
                  placeholder="예: 시부야 & 신주쿠 투어"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="flex gap-2 pt-1">
                {editingDayId && (
                  <button
                    onClick={deleteDay}
                    className="px-4 py-3 rounded-xl bg-rose-50 text-rose-600 font-semibold text-sm flex items-center gap-1"
                  >
                    <Trash2 className="w-4 h-4" />
                    삭제
                  </button>
                )}
                <button
                  onClick={saveDay}
                  className="flex-1 py-3 rounded-xl bg-indigo-600 text-white font-bold text-sm"
                >
                  저장하기
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Item Add/Edit Bottom Sheet */}
      {itemModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center">
          <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold">
                {editingItemId ? '일정 수정' : '새 일정 추가'}
              </h2>
              <button onClick={() => setItemModalOpen(false)} className="p-1 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">일정 유형</label>
                <div className="flex flex-wrap gap-1.5">
                  {CATEGORIES.map((cat) => {
                    const Icon = cat.icon;
                    const active = itemDraft.type === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setItemDraft((p) => ({ ...p, type: cat.id }))}
                        className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1 ${
                          active
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {cat.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {itemDraft.type === 'transport' ? (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">출발 시간</label>
                    <input
                      type="time"
                      value={itemDraft.startTime}
                      onChange={(e) => setItemDraft((p) => ({ ...p, startTime: e.target.value }))}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">도착 시간</label>
                    <input
                      type="time"
                      value={itemDraft.endTime}
                      onChange={(e) => setItemDraft((p) => ({ ...p, endTime: e.target.value }))}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                </div>
              ) : (
                <div className="flex items-end gap-3">
                  <div className="flex-1">
                    <label className="block text-xs font-semibold text-slate-600 mb-1">시간</label>
                    <input
                      type="time"
                      value={itemDraft.time}
                      onChange={(e) => setItemDraft((p) => ({ ...p, time: e.target.value }))}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <label className="flex items-center gap-2 pb-2.5 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={itemDraft.isReserved}
                      onChange={(e) =>
                        setItemDraft((p) => ({ ...p, isReserved: e.target.checked }))
                      }
                      className="w-4 h-4 accent-indigo-600"
                    />
                    예약 완료
                  </label>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {itemDraft.type === 'transport' ? '노선 / 공항 / 역 이름' : '장소명'}
                </label>
                <div className="flex gap-2">
                  <input
                    value={itemDraft.placeName}
                    onChange={(e) => setItemDraft((p) => ({ ...p, placeName: e.target.value }))}
                    placeholder={
                      itemDraft.type === 'transport'
                        ? '예: 인천공항 → 나리타공항'
                        : '예: 시부야 스카이'
                    }
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      itemDraft.placeName || ''
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 px-3 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold flex items-center gap-1"
                  >
                    <Search className="w-3.5 h-3.5" />
                    장소 검색
                  </a>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2">
                {itemDraft.type === 'transport' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      편명 / 열차번호
                    </label>
                    <input
                      value={itemDraft.flightNumber}
                      onChange={(e) =>
                        setItemDraft((p) => ({ ...p, flightNumber: e.target.value }))
                      }
                      placeholder="예: KE703 / N'EX 12호"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    예약번호 (선택)
                  </label>
                  <input
                    value={itemDraft.bookingCode}
                    onChange={(e) => setItemDraft((p) => ({ ...p, bookingCode: e.target.value }))}
                    placeholder="예: ABC12345"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  구글맵 URL 직접 붙여넣기 (선택)
                </label>
                <input
                  value={itemDraft.mapUrl}
                  onChange={(e) => setItemDraft((p) => ({ ...p, mapUrl: e.target.value }))}
                  placeholder="https://maps.app.goo.gl/..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  메모 (준비물, 동선 팁, 주의사항 등)
                </label>
                <textarea
                  rows={4}
                  value={itemDraft.memo}
                  onChange={(e) => setItemDraft((p) => ({ ...p, memo: e.target.value }))}
                  placeholder="자유롭게 긴 메모를 남겨 보세요."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm resize-none"
                />
              </div>

              <div className="flex gap-2 pt-1">
                {editingItemId && (
                  <button
                    onClick={deleteItem}
                    className="px-4 py-3 rounded-xl bg-rose-50 text-rose-600 font-semibold text-sm flex items-center gap-1"
                  >
                    <Trash2 className="w-4 h-4" />
                    삭제
                  </button>
                )}
                <button
                  onClick={saveItem}
                  className="flex-1 py-3 rounded-xl bg-indigo-600 text-white font-bold text-sm"
                >
                  저장하기
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Emergency Backup Modal */}
      {backupModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center">
          <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold">비상용 백업</h2>
              <button onClick={() => setBackupModalOpen(false)} className="p-1 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2.5">
              <button
                onClick={downloadTxt}
                className="w-full p-3.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 flex items-center gap-3 text-left"
              >
                <Download className="w-5 h-5 text-indigo-600 shrink-0" />
                <div>
                  <div className="text-sm font-bold text-slate-800">텍스트(.txt) 파일 다운로드</div>
                  <div className="text-xs text-slate-500">전체 일정을 보기 좋게 저장합니다</div>
                </div>
              </button>
              <button
                onClick={copyTxt}
                className="w-full p-3.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 flex items-center gap-3 text-left"
              >
                <Copy className="w-5 h-5 text-emerald-600 shrink-0" />
                <div>
                  <div className="text-sm font-bold text-slate-800">클립보드 복사</div>
                  <div className="text-xs text-slate-500">카톡이나 메모앱에 바로 붙여넣기</div>
                </div>
              </button>
              <button
                onClick={openPrintView}
                className="w-full p-3.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 flex items-center gap-3 text-left"
              >
                <Printer className="w-5 h-5 text-amber-600 shrink-0" />
                <div>
                  <div className="text-sm font-bold text-slate-800">인쇄 · PDF 저장용 요약 화면</div>
                  <div className="text-xs text-slate-500">버튼을 숨기고 깔끔하게 출력합니다</div>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Supabase Sync Settings Modal */}
      {settingsOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center">
          <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold flex items-center gap-1.5">
                <Cloud className="w-4 h-4 text-indigo-600" />
                Supabase 실시간 공유 설정
              </h2>
              <button onClick={() => setSettingsOpen(false)} className="p-1 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-500 mb-3">
              비워 두면 기기 내부(localStorage)에만 자동 저장됩니다. 두 사람이 같은 정보를 입력하면 실시간으로 동기화됩니다.
            </p>
            <div className="space-y-2.5">
              <input
                value={sbCfg.url}
                onChange={(e) => setSbCfg((p) => ({ ...p, url: e.target.value.trim() }))}
                placeholder="Project URL (https://xxxx.supabase.co)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs"
              />
              <input
                value={sbCfg.anonKey}
                onChange={(e) => setSbCfg((p) => ({ ...p, anonKey: e.target.value.trim() }))}
                placeholder="Anon Public Key"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs"
              />
              <input
                value={sbCfg.tripId}
                onChange={(e) => setSbCfg((p) => ({ ...p, tripId: e.target.value.trim() }))}
                placeholder="공유 여행 ID (예: tokyo-2027)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs"
              />
              <button
                onClick={saveSupabaseConfig}
                className="w-full py-3 rounded-xl bg-indigo-600 text-white font-bold text-sm mt-1"
              >
                설정 저장하기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
