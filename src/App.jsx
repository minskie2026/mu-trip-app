import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Plane,
  BedDouble,
  Ticket,
  Utensils,
  MoreHorizontal,
  MapPin,
  Plus,
  Calendar,
  Clock,
  Copy,
  Check,
  Edit3,
  Trash2,
  X,
  ExternalLink,
  Search,
  Download,
  Printer,
  WifiOff,
  Cloud,
  CloudOff,
  Image as ImageIcon,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  Settings,
  ShieldCheck,
  Upload,
  FileText,
  Sparkles,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';

// =============================================================================
// 1. 상수 및 유틸리티
// =============================================================================

const STORAGE_KEY = 'couple_travel_planner_v1';

// 일정 유형 메타데이터 (색상, 아이콘, 라벨)
const EVENT_TYPES = {
  transport: {
    id: 'transport',
    label: '항공/기차',
    icon: Plane,
    badgeBg: 'bg-sky-50',
    badgeText: 'text-sky-700',
    badgeBorder: 'border-sky-200',
    dot: 'bg-sky-500',
    accentBorder: 'border-l-sky-500',
  },
  accommodation: {
    id: 'accommodation',
    label: '숙소/체크인',
    icon: BedDouble,
    badgeBg: 'bg-violet-50',
    badgeText: 'text-violet-700',
    badgeBorder: 'border-violet-200',
    dot: 'bg-violet-500',
    accentBorder: 'border-l-violet-500',
  },
  reservation: {
    id: 'reservation',
    label: '예약 장소',
    icon: Ticket,
    badgeBg: 'bg-amber-50',
    badgeText: 'text-amber-800',
    badgeBorder: 'border-amber-200',
    dot: 'bg-amber-500',
    accentBorder: 'border-l-amber-500',
  },
  visit: {
    id: 'visit',
    label: '일반 방문/식당',
    icon: Utensils,
    badgeBg: 'bg-emerald-50',
    badgeText: 'text-emerald-700',
    badgeBorder: 'border-emerald-200',
    dot: 'bg-emerald-500',
    accentBorder: 'border-l-emerald-500',
  },
  other: {
    id: 'other',
    label: '기타',
    icon: MoreHorizontal,
    badgeBg: 'bg-slate-100',
    badgeText: 'text-slate-700',
    badgeBorder: 'border-slate-200',
    dot: 'bg-slate-500',
    accentBorder: 'border-l-slate-400',
  },
};

const RESERVATION_STATUS = {
  confirmed: { label: '예약 완료', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  pending: { label: '미예약', className: 'bg-rose-50 text-rose-700 border-rose-200' },
  none: { label: '불필요', className: 'bg-slate-100 text-slate-600 border-slate-200' },
};

// 고유 ID 생성
const generateId = () => `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

// 날짜 문자열로부터 요일 계산
const getWeekdayKo = (dateStr) => {
  if (!dateStr) return '';
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return '';
  return ['일', '월', '화', '수', '목', '금', '토'][d.getDay()];
};

// 날짜 문자열로부터 짧은 표시 라벨 생성 (예: 1/17)
const formatShortDate = (dateStr) => {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parseInt(parts[1], 10)}/${parseInt(parts[2], 10)}`;
};

// 다음 날짜 문자열 계산 (YYYY-MM-DD)
const getNextDateStr = (dateStr) => {
  const base = dateStr ? new Date(`${dateStr}T00:00:00`) : new Date();
  base.setDate(base.getDate() + 1);
  const y = base.getFullYear();
  const m = String(base.getMonth() + 1).padStart(2, '0');
  const d = String(base.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

// 오늘 날짜 문자열 (YYYY-MM-DD)
const getTodayStr = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

// 초기 빈 상태 (예시/더미 일정 없음)
const createInitialState = () => {
  const today = getTodayStr();
  return {
    tripInfo: {
      title: '우리의 여행',
      subtitle: '함께 만드는 소중한 일정표',
      coverImage: '',
    },
    days: [
      {
        id: 'day_1',
        dayNumber: 1,
        date: today,
        label: formatShortDate(today),
        weekday: getWeekdayKo(today),
      },
    ],
    events: [],
    supabaseConfig: {
      url: '',
      anonKey: '',
      tripId: '',
      enabled: false,
    },
  };
};

// =============================================================================
// 2. 메인 앱 컴포넌트
// =============================================================================

export default function App() {
  // ---------- 상태 관리 ----------
  const [data, setData] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.tripInfo && Array.isArray(parsed.days)) {
          return parsed;
        }
      }
    } catch (err) {
      console.error('로컬 저장소 불러오기 실패:', err);
    }
    return createInitialState();
  });

  const [selectedDayId, setSelectedDayId] = useState(() => {
    return data.days[0]?.id || null;
  });

  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [toast, setToast] = useState(null);
  const [expandedMemoIds, setExpandedMemoIds] = useState({});

  // 모달 상태
  const [showTripEditModal, setShowTripEditModal] = useState(false);
  const [showEventModal, setShowEventModal] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [showDayModal, setShowDayModal] = useState(false);
  const [editingDay, setEditingDay] = useState(null);
  const [showBackupModal, setShowBackupModal] = useState(false);
  const [showSupabaseModal, setShowSupabaseModal] = useState(false);
  const [showPrintView, setShowPrintView] = useState(false);

  // Supabase 동기화 상태 (연결 전에는 local 폴백)
  const [syncStatus, setSyncStatus] = useState('local'); // 'local' | 'syncing' | 'synced' | 'error'
  const [lastSavedAt, setLastSavedAt] = useState(null);

  const fileInputRef = useRef(null);
  const toastTimerRef = useRef(null);

  // ---------- 토스트 메시지 ----------
  const showToast = (message, type = 'success') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, type });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 2400);
  };

  // ---------- localStorage 자동 저장 ----------
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      setLastSavedAt(new Date());
    } catch (err) {
      console.error('로컬 저장소 저장 실패:', err);
      showToast('저장 공간이 부족하여 일부 데이터가 저장되지 않았습니다.', 'error');
    }
  }, [data]);

  // ---------- 선택된 날짜 유효성 보정 ----------
  useEffect(() => {
    if (data.days.length > 0 && !data.days.some((d) => d.id === selectedDayId)) {
      setSelectedDayId(data.days[0].id);
    }
  }, [data.days, selectedDayId]);

  // ---------- 온라인/오프라인 상태 감지 ----------
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      showToast('인터넷에 다시 연결되었습니다.');
    };
    const handleOffline = () => {
      setIsOnline(false);
      showToast('오프라인 모드로 전환되었습니다.', 'info');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // ---------- PWA manifest & Service Worker 동적 등록 안내 ----------
  useEffect(() => {
    try {
      // iOS Safari 전체 화면(standalone) 메타 태그 보강
      const ensureMeta = (name, content) => {
        let el = document.querySelector(`meta[name="${name}"]`);
        if (!el) {
          el = document.createElement('meta');
          el.name = name;
          document.head.appendChild(el);
        }
        el.content = content;
      };
      ensureMeta('apple-mobile-web-app-capable', 'yes');
      ensureMeta('apple-mobile-web-app-status-bar-style', 'default');
      ensureMeta('theme-color', '#f8fafc');
    } catch (err) {
      // 무시
    }
  }, []);

  // ---------- 현재 선택된 날짜 및 시간순 정렬된 일정 ----------
  const currentDay = useMemo(
    () => data.days.find((d) => d.id === selectedDayId) || data.days[0] || null,
    [data.days, selectedDayId]
  );

  const sortedEventsForCurrentDay = useMemo(() => {
    if (!currentDay) return [];
    return data.events
      .filter((ev) => ev.dayId === currentDay.id)
      .sort((a, b) => {
        const timeA = a.type === 'transport' ? a.departureTime || '99:99' : a.time || '99:99';
        const timeB = b.type === 'transport' ? b.departureTime || '99:99' : b.time || '99:99';
        if (timeA !== timeB) return timeA.localeCompare(timeB);
        return (a.createdAt || 0) - (b.createdAt || 0);
      });
  }, [data.events, currentDay]);

  // ---------- 클립보드 복사 ----------
  const copyToClipboard = async (text, label = '복사되었습니다.') => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      showToast(label);
    } catch (err) {
      showToast('복사에 실패했습니다.', 'error');
    }
  };

  // ---------- 날짜 추가 ----------
  const handleAddDay = () => {
    const lastDay = data.days[data.days.length - 1];
    const nextDate = getNextDateStr(lastDay?.date);
    const nextDayNumber = data.days.length + 1;
    const newDay = {
      id: `day_${generateId()}`,
      dayNumber: nextDayNumber,
      date: nextDate,
      label: formatShortDate(nextDate),
      weekday: getWeekdayKo(nextDate),
    };
    setData((prev) => ({
      ...prev,
      days: [...prev.days, newDay],
    }));
    setSelectedDayId(newDay.id);
    showToast(`Day ${nextDayNumber}이 추가되었습니다.`);
  };

  // ---------- 날짜 수정 저장 ----------
  const handleSaveDay = (updatedDay) => {
    setData((prev) => ({
      ...prev,
      days: prev.days.map((d) => (d.id === updatedDay.id ? updatedDay : d)),
    }));
    setShowDayModal(false);
    setEditingDay(null);
    showToast('날짜 정보가 수정되었습니다.');
  };

  // ---------- 날짜 삭제 ----------
  const handleDeleteDay = (dayId) => {
    if (data.days.length <= 1) {
      showToast('최소 1개의 날짜는 남겨두어야 합니다.', 'error');
      return;
    }
    setData((prev) => {
      const remainingDays = prev.days
        .filter((d) => d.id !== dayId)
        .map((d, idx) => ({ ...d, dayNumber: idx + 1 }));
      const remainingEvents = prev.events.filter((ev) => ev.dayId !== dayId);
      return {
        ...prev,
        days: remainingDays,
        events: remainingEvents,
      };
    });
    setShowDayModal(false);
    setEditingDay(null);
    showToast('날짜와 해당 일정이 삭제되었습니다.');
  };

  // ---------- 일정 저장 (추가/수정) ----------
  const handleSaveEvent = (eventPayload) => {
    setData((prev) => {
      const exists = prev.events.some((ev) => ev.id === eventPayload.id);
      if (exists) {
        return {
          ...prev,
          events: prev.events.map((ev) => (ev.id === eventPayload.id ? eventPayload : ev)),
        };
      }
      return {
        ...prev,
        events: [...prev.events, eventPayload],
      };
    });
    setShowEventModal(false);
    setEditingEvent(null);
    showToast(editingEvent ? '일정이 수정되었습니다.' : '새 일정이 추가되었습니다.');
  };

  // ---------- 일정 삭제 ----------
  const handleDeleteEvent = (eventId) => {
    setData((prev) => ({
      ...prev,
      events: prev.events.filter((ev) => ev.id !== eventId),
    }));
    setShowEventModal(false);
    setEditingEvent(null);
    showToast('일정이 삭제되었습니다.');
  };

  // ---------- 구글맵 열기 ----------
  const openGoogleMaps = (event) => {
    if (event.mapUrl && event.mapUrl.trim()) {
      window.open(event.mapUrl.trim(), '_blank', 'noopener,noreferrer');
      return;
    }
    const queryTarget =
      event.type === 'transport'
        ? event.arrivalPlace || event.departurePlace || event.title
        : event.placeName || event.title;
    if (!queryTarget) {
      showToast('검색할 장소명이 없습니다.', 'error');
      return;
    }
    const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(queryTarget)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  // ---------- 비상용 텍스트 백업 생성 ----------
  const generateBackupText = () => {
    const lines = [];
    lines.push(`✈️ ${data.tripInfo.title || '여행 일정표'}`);
    if (data.tripInfo.subtitle) lines.push(data.tripInfo.subtitle);
    lines.push(`생성일시: ${new Date().toLocaleString('ko-KR')}`);
    lines.push('====================================');
    lines.push('');

    data.days.forEach((day) => {
      lines.push(`[Day ${day.dayNumber}] ${day.label || day.date} ${day.weekday ? `(${day.weekday})` : ''}`);
      lines.push('------------------------------------');

      const dayEvents = data.events
        .filter((ev) => ev.dayId === day.id)
        .sort((a, b) => {
          const timeA = a.type === 'transport' ? a.departureTime || '99:99' : a.time || '99:99';
          const timeB = b.type === 'transport' ? b.departureTime || '99:99' : b.time || '99:99';
          return timeA.localeCompare(timeB);
        });

      if (dayEvents.length === 0) {
        lines.push('  • 등록된 일정 없음');
      } else {
        dayEvents.forEach((ev) => {
          const typeMeta = EVENT_TYPES[ev.type] || EVENT_TYPES.other;
          if (ev.type === 'transport') {
            const timeRange = [ev.departureTime, ev.arrivalTime].filter(Boolean).join(' ~ ');
            lines.push(`  • ${timeRange || '시간 미정'} [${typeMeta.label}] ${ev.transportNumber || ''} ${ev.departurePlace || ''} → ${ev.arrivalPlace || ''}`.trim());
          } else {
            const resLabel = RESERVATION_STATUS[ev.reservationStatus]?.label || '';
            lines.push(`  • ${ev.time || '시간 미정'} [${typeMeta.label}] ${ev.placeName || '장소 미정'}${resLabel ? ` (${resLabel})` : ''}`);
          }
          if (ev.reservationNumber) {
            lines.push(`    - 예약번호: ${ev.reservationNumber}`);
          }
          if (ev.mapUrl) {
            lines.push(`    - 지도: ${ev.mapUrl}`);
          }
          if (ev.memo) {
            lines.push(`    - 메모: ${ev.memo.replace(/\n/g, ' / ')}`);
          }
        });
      }
      lines.push('');
    });

    return lines.join('\n');
  };

  const handleDownloadTxt = () => {
    const content = generateBackupText();
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeTitle = (data.tripInfo.title || '여행일정').replace(/[^\w가-힣-]/g, '_');
    a.download = `${safeTitle}_비상백업.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('텍스트(.txt) 백업 파일이 다운로드되었습니다.');
  };

  // ---------- 메모 펼침/접힘 토글 ----------
  const toggleMemo = (id) => {
    setExpandedMemoIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  // ===========================================================================
  // 렌더링: 인쇄/PDF 전용 요약 뷰
  // ===========================================================================
  if (showPrintView) {
    return (
      <div className="min-h-screen bg-white text-slate-900 p-6 max-w-2xl mx-auto">
        <style>{`
          @media print {
            .no-print { display: none !important; }
            body { background: white !important; }
            .print-break { break-inside: avoid; }
          }
        `}</style>
        <div className="no-print flex items-center justify-between gap-2 mb-6 pb-4 border-b border-slate-200 sticky top-0 bg-white/95 backdrop-blur py-3">
          <button
            onClick={() => setShowPrintView(false)}
            className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-sm font-medium active:scale-95 transition"
          >
            ← 돌아가기
          </button>
          <button
            onClick={() => window.print()}
            className="px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold flex items-center gap-2 active:scale-95 transition"
          >
            <Printer className="w-4 h-4" />
            인쇄 / PDF 저장
          </button>
        </div>

        <header className="mb-6 pb-4 border-b-2 border-slate-900">
          <h1 className="text-2xl font-bold tracking-tight">{data.tripInfo.title || '여행 일정표'}</h1>
          {data.tripInfo.subtitle && (
            <p className="text-slate-600 mt-1 text-sm">{data.tripInfo.subtitle}</p>
          )}
          <p className="text-xs text-slate-400 mt-2">
            출력일: {new Date().toLocaleDateString('ko-KR')} · 총 {data.days.length}일 · 일정 {data.events.length}건
          </p>
        </header>

        <div className="space-y-6">
          {data.days.map((day) => {
            const dayEvents = data.events
              .filter((ev) => ev.dayId === day.id)
              .sort((a, b) => {
                const timeA = a.type === 'transport' ? a.departureTime || '99:99' : a.time || '99:99';
                const timeB = b.type === 'transport' ? b.departureTime || '99:99' : b.time || '99:99';
                return timeA.localeCompare(timeB);
              });

            return (
              <section key={day.id} className="print-break">
                <h2 className="text-base font-bold bg-slate-100 px-3 py-2 rounded-lg mb-2 flex items-center justify-between">
                  <span>Day {day.dayNumber} · {day.label || day.date} {day.weekday ? `(${day.weekday})` : ''}</span>
                  <span className="text-xs font-medium text-slate-500">{dayEvents.length}건</span>
                </h2>
                {dayEvents.length === 0 ? (
                  <p className="text-xs text-slate-400 px-3 py-2">등록된 일정이 없습니다.</p>
                ) : (
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-300 text-left text-slate-500">
                        <th className="py-1.5 px-2 w-24">시간</th>
                        <th className="py-1.5 px-2 w-20">유형</th>
                        <th className="py-1.5 px-2">내용 / 장소</th>
                        <th className="py-1.5 px-2 w-28">예약번호</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dayEvents.map((ev) => {
                        const meta = EVENT_TYPES[ev.type] || EVENT_TYPES.other;
                        return (
                          <tr key={ev.id} className="border-b border-slate-200 align-top">
                            <td className="py-2 px-2 font-mono text-slate-700 whitespace-nowrap">
                              {ev.type === 'transport'
                                ? `${ev.departureTime || '--:--'}${ev.arrivalTime ? `~${ev.arrivalTime}` : ''}`
                                : ev.time || '--:--'}
                            </td>
                            <td className="py-2 px-2 font-medium text-slate-700 whitespace-nowrap">
                              {meta.label}
                            </td>
                            <td className="py-2 px-2">
                              <div className="font-semibold text-slate-900">
                                {ev.type === 'transport'
                                  ? `${ev.departurePlace || ''} → ${ev.arrivalPlace || ''} ${ev.transportNumber ? `(${ev.transportNumber})` : ''}`
                                  : ev.placeName || '장소 미정'}
                              </div>
                              {ev.memo && (
                                <div className="text-slate-600 mt-1 whitespace-pre-wrap leading-relaxed">
                                  {ev.memo}
                                </div>
                              )}
                            </td>
                            <td className="py-2 px-2 font-mono text-slate-700">
                              {ev.reservationNumber || '-'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </section>
            );
          })}
        </div>
      </div>
    );
  }

  // ===========================================================================
  // 렌더링: 메인 모바일 우선 UI
  // ===========================================================================
  return (
    <div className="min-h-screen bg-slate-100 flex justify-center">
      {/* 인쇄용 숨김 스타일 & 스크롤바 유틸 */}
      <style>{`
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
        @supports (padding-bottom: env(safe-area-inset-bottom)) {
          .safe-bottom { padding-bottom: calc(env(safe-area-inset-bottom) + 1rem); }
        }
      `}</style>

      {/* 모바일 앱 컨테이너 (max-w-md 중앙 정렬) */}
      <div className="w-full max-w-md min-h-screen bg-[#fafaf9] shadow-xl flex flex-col relative pb-28">
        {/* 오프라인 상태 배지 */}
        {!isOnline && (
          <div className="sticky top-0 z-40 bg-amber-500 text-white text-xs font-medium px-4 py-2 flex items-center justify-center gap-1.5 shadow-sm">
            <WifiOff className="w-3.5 h-3.5" />
            <span>오프라인 모드(저장된 일정 표시 중)</span>
          </div>
        )}

        {/* 상단 유틸 헤더 */}
        <header className="px-4 pt-3 pb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setShowSupabaseModal(true)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-medium border transition active:scale-95 ${
                data.supabaseConfig?.enabled
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-white text-slate-600 border-slate-200'
              }`}
              title="동기화 설정"
            >
              {data.supabaseConfig?.enabled ? (
                <Cloud className="w-3.5 h-3.5" />
              ) : (
                <CloudOff className="w-3.5 h-3.5" />
              )}
              <span>{data.supabaseConfig?.enabled ? '동기화 켜짐' : '로컬 저장 중'}</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setShowBackupModal(true)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-slate-200 text-slate-700 text-xs font-semibold shadow-sm hover:bg-slate-50 active:scale-95 transition"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-slate-600" />
              <span>비상용 백업</span>
            </button>
          </div>
        </header>

        {/* 히어로 헤더 카드 (여행 제목, 부제, 대표 사진) */}
        <section className="px-4 mb-3">
          <div
            onClick={() => setShowTripEditModal(true)}
            className="relative rounded-3xl overflow-hidden shadow-sm border border-slate-200/80 bg-white cursor-pointer group active:scale-[0.99] transition"
          >
            {data.tripInfo.coverImage ? (
              <div className="relative h-44 w-full">
                <img
                  src={data.tripInfo.coverImage}
                  alt={data.tripInfo.title || '여행 대표 사진'}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-900/75 via-slate-900/20 to-transparent" />
                <div className="absolute top-3 right-3 bg-black/40 backdrop-blur-md text-white px-2.5 py-1 rounded-full text-[11px] font-medium flex items-center gap-1">
                  <Edit3 className="w-3 h-3" />
                  편집
                </div>
                <div className="absolute bottom-4 left-4 right-4 text-white">
                  <h1 className="text-2xl font-bold tracking-tight drop-shadow-sm">
                    {data.tripInfo.title || '우리의 여행'}
                  </h1>
                  {data.tripInfo.subtitle && (
                    <p className="text-white/90 text-xs mt-1 font-medium drop-shadow-sm">
                      {data.tripInfo.subtitle}
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="p-5 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white relative">
                <div className="absolute top-3.5 right-3.5 bg-white/15 backdrop-blur-sm text-white/95 px-2.5 py-1 rounded-full text-[11px] font-medium flex items-center gap-1">
                  <ImageIcon className="w-3 h-3" />
                  사진·제목 편집
                </div>
                <div className="pr-24">
                  <h1 className="text-2xl font-bold tracking-tight">
                    {data.tripInfo.title || '우리의 여행'}
                  </h1>
                  <p className="text-slate-300 text-xs mt-1.5">
                    {data.tripInfo.subtitle || '여기를 눌러 대표 사진과 제목을 설정하세요'}
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* 가로 스크롤 날짜 탭 + 날짜 추가 */}
        <section className="sticky top-0 z-20 bg-[#fafaf9]/95 backdrop-blur-md border-b border-slate-200/70 pt-1 pb-2.5">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar px-4">
            {data.days.map((day) => {
              const isSelected = currentDay?.id === day.id;
              return (
                <button
                  key={day.id}
                  onClick={() => {
                    if (isSelected) {
                      setEditingDay(day);
                      setShowDayModal(true);
                    } else {
                      setSelectedDayId(day.id);
                    }
                  }}
                  className={`flex-shrink-0 px-3.5 py-2 rounded-2xl border text-left transition active:scale-95 ${
                    isSelected
                      ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-1">
                    <span className="text-xs font-bold whitespace-nowrap">Day {day.dayNumber}</span>
                    {isSelected && <Edit3 className="w-2.5 h-2.5 opacity-75" />}
                  </div>
                  <div
                    className={`text-[11px] whitespace-nowrap mt-0.5 ${
                      isSelected ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {day.label || day.date}
                    {day.weekday ? ` (${day.weekday})` : ''}
                  </div>
                </button>
              );
            })}

            <button
              onClick={handleAddDay}
              className="flex-shrink-0 px-3 py-2.5 rounded-2xl border border-dashed border-slate-300 bg-white/70 text-slate-600 text-xs font-semibold flex items-center gap-1 hover:bg-white active:scale-95 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>날짜 추가</span>
            </button>
          </div>
        </section>

        {/* 선택된 날짜 헤더 */}
        {currentDay && (
          <div className="px-4 pt-4 pb-2 flex items-center justify-between">
            <button
              onClick={() => {
                setEditingDay(currentDay);
                setShowDayModal(true);
              }}
              className="flex items-center gap-2 text-left group active:opacity-75 transition"
            >
              <div>
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-1.5">
                  Day {currentDay.dayNumber} · {currentDay.label || currentDay.date}
                  {currentDay.weekday && (
                    <span className="text-sm font-semibold text-slate-500">({currentDay.weekday})</span>
                  )}
                  <Edit3 className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-700 transition" />
                </h2>
                <p className="text-[11px] text-slate-500">
                  탭하여 날짜·라벨 수정 · 일정 {sortedEventsForCurrentDay.length}건
                </p>
              </div>
            </button>
          </div>
        )}

        {/* 일정 카드 리스트 */}
        <main className="px-4 space-y-3 flex-1">
          {sortedEventsForCurrentDay.length === 0 ? (
            <div className="mt-6 rounded-3xl border border-dashed border-slate-300 bg-white/80 p-8 text-center">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
                <Calendar className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-slate-800">아직 등록된 일정이 없습니다</h3>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                아래 <span className="font-semibold text-slate-700">[일정 추가(+)]</span> 버튼을 눌러
                <br />항공/기차, 숙소, 예약 장소 등을 기록해 보세요.
              </p>
            </div>
          ) : (
            sortedEventsForCurrentDay.map((ev) => {
              const typeMeta = EVENT_TYPES[ev.type] || EVENT_TYPES.other;
              const Icon = typeMeta.icon;
              const isMemoExpanded = !!expandedMemoIds[ev.id];
              const resMeta = RESERVATION_STATUS[ev.reservationStatus];

              return (
                <article
                  key={ev.id}
                  className={`bg-white rounded-2xl border border-slate-200/80 border-l-4 ${typeMeta.accentBorder} shadow-sm overflow-hidden transition`}
                >
                  <div className="p-3.5">
                    {/* 상단: 유형 태그 + 시간 + 편집 버튼 */}
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center flex-wrap gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${typeMeta.badgeBg} ${typeMeta.badgeText} ${typeMeta.badgeBorder}`}
                        >
                          <Icon className="w-3 h-3" />
                          {typeMeta.label}
                        </span>

                        {ev.type !== 'transport' && resMeta && (
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${resMeta.className}`}
                          >
                            {resMeta.label}
                          </span>
                        )}
                      </div>

                      <button
                        onClick={() => {
                          setEditingEvent(ev);
                          setShowEventModal(true);
                        }}
                        className="p-1.5 -mr-1 -mt-1 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 active:scale-90 transition"
                        title="일정 수정"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                    </div>

                    {/* 본문: 항공/기차 vs 일반/숙소/예약 */}
                    {ev.type === 'transport' ? (
                      <div>
                        <div className="flex items-center gap-2 text-slate-900">
                          <div className="flex-1 min-w-0">
                            <div className="text-base font-bold font-mono leading-tight">
                              {ev.departureTime || '--:--'}
                            </div>
                            <div className="text-xs font-medium text-slate-600 truncate mt-0.5">
                              {ev.departurePlace || '출발지 미정'}
                            </div>
                          </div>
                          <div className="flex flex-col items-center px-2 text-slate-400">
                            <ArrowRight className="w-4 h-4" />
                            {ev.transportNumber && (
                              <span className="text-[10px] font-mono font-semibold text-sky-700 bg-sky-50 px-1.5 py-0.5 rounded mt-0.5">
                                {ev.transportNumber}
                              </span>
                            )}
                          </div>
                          <div className="flex-1 min-w-0 text-right">
                            <div className="text-base font-bold font-mono leading-tight">
                              {ev.arrivalTime || '--:--'}
                            </div>
                            <div className="text-xs font-medium text-slate-600 truncate mt-0.5">
                              {ev.arrivalPlace || '도착지 미정'}
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start gap-2.5">
                        <div className="text-sm font-bold font-mono text-slate-700 bg-slate-100 px-2 py-1 rounded-lg flex-shrink-0">
                          {ev.time || '--:--'}
                        </div>
                        <div className="min-w-0 flex-1 pt-0.5">
                          <h3 className="text-[15px] font-bold text-slate-900 leading-snug break-words">
                            {ev.placeName || '장소명 미정'}
                          </h3>
                        </div>
                      </div>
                    )}

                    {/* 예약번호 칩 + 구글맵 버튼 */}
                    <div className="mt-3 flex items-center flex-wrap gap-2">
                      {ev.reservationNumber && (
                        <button
                          onClick={() => copyToClipboard(ev.reservationNumber, '예약번호가 복사되었습니다.')}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 font-mono hover:bg-slate-100 active:scale-95 transition"
                        >
                          <span className="text-[10px] text-slate-400 font-sans font-medium">예약</span>
                          <span className="font-semibold">{ev.reservationNumber}</span>
                          <Copy className="w-3 h-3 text-slate-400" />
                        </button>
                      )}

                      {(ev.mapUrl || ev.placeName || ev.departurePlace || ev.arrivalPlace) && (
                        <button
                          onClick={() => openGoogleMaps(ev)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-50 border border-blue-200/80 text-blue-700 text-xs font-semibold hover:bg-blue-100 active:scale-95 transition ml-auto"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          <span>구글맵 보기</span>
                          <ExternalLink className="w-3 h-3 opacity-70" />
                        </button>
                      )}
                    </div>

                    {/* 메모 영역 (2줄 미리보기 + 탭하여 펼치기/접기) */}
                    {ev.memo && (
                      <div
                        onClick={() => toggleMemo(ev.id)}
                        className="mt-3 pt-2.5 border-t border-slate-100 cursor-pointer group"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p
                            className={`text-xs text-slate-600 leading-relaxed whitespace-pre-wrap flex-1 ${
                              isMemoExpanded ? '' : 'line-clamp-2'
                            }`}
                          >
                            {ev.memo}
                          </p>
                          <span className="text-slate-400 group-hover:text-slate-600 flex-shrink-0 mt-0.5">
                            {isMemoExpanded ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </main>

        {/* 하단 고정 [일정 추가(+)] 플로팅 버튼 */}
        <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md px-4 pt-2 pb-4 safe-bottom pointer-events-none z-30 flex justify-center">
          <button
            onClick={() => {
              setEditingEvent(null);
              setShowEventModal(true);
            }}
            className="pointer-events-auto inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-slate-900 text-white text-sm font-bold shadow-lg shadow-slate-900/25 hover:bg-slate-800 active:scale-95 transition"
          >
            <Plus className="w-5 h-5" />
            <span>일정 추가</span>
          </button>
        </div>

        {/* 토스트 메시지 */}
        {toast && (
          <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] px-4 py-2.5 rounded-full bg-slate-900/95 text-white text-xs font-medium shadow-lg flex items-center gap-2 max-w-[90vw]">
            {toast.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />
            ) : (
              <Check className="w-4 h-4 text-emerald-400 flex-shrink-0" />
            )}
            <span className="truncate">{toast.message}</span>
          </div>
        )}

        {/* 모달들 */}
        {showTripEditModal && (
          <TripEditModal
            tripInfo={data.tripInfo}
            onClose={() => setShowTripEditModal(false)}
            onSave={(newInfo) => {
              setData((prev) => ({ ...prev, tripInfo: newInfo }));
              setShowTripEditModal(false);
              showToast('여행 정보가 저장되었습니다.');
            }}
            showToast={showToast}
          />
        )}

        {showDayModal && editingDay && (
          <DayEditModal
            day={editingDay}
            canDelete={data.days.length > 1}
            onClose={() => {
              setShowDayModal(false);
              setEditingDay(null);
            }}
            onSave={handleSaveDay}
            onDelete={handleDeleteDay}
          />
        )}

        {showEventModal && currentDay && (
          <EventFormModal
            dayId={currentDay.id}
            initialEvent={editingEvent}
            onClose={() => {
              setShowEventModal(false);
              setEditingEvent(null);
            }}
            onSave={handleSaveEvent}
            onDelete={handleDeleteEvent}
            showToast={showToast}
          />
        )}

        {showBackupModal && (
          <BackupModal
            backupText={generateBackupText()}
            onClose={() => setShowBackupModal(false)}
            onDownload={handleDownloadTxt}
            onCopy={() => copyToClipboard(generateBackupText(), '전체 일정이 클립보드에 복사되었습니다.')}
            onOpenPrint={() => {
              setShowBackupModal(false);
              setShowPrintView(true);
            }}
          />
        )}

        {showSupabaseModal && (
          <SupabaseConfigModal
            config={data.supabaseConfig}
            onClose={() => setShowSupabaseModal(false)}
            onSave={(newConfig) => {
              setData((prev) => ({ ...prev, supabaseConfig: newConfig }));
              setShowSupabaseModal(false);
              showToast(
                newConfig.enabled
                  ? 'Supabase 설정이 저장되었습니다.'
                  : '로컬 저장 모드로 전환되었습니다.'
              );
            }}
            showToast={showToast}
          />
        )}
      </div>
    </div>
  );
}

// =============================================================================
// 3. 여행 정보(제목, 부제, 대표 사진) 편집 모달
// =============================================================================

function TripEditModal({ tripInfo, onClose, onSave, showToast }) {
  const [title, setTitle] = useState(tripInfo.title || '');
  const [subtitle, setSubtitle] = useState(tripInfo.subtitle || '');
  const [coverImage, setCoverImage] = useState(tripInfo.coverImage || '');
  const fileRef = useRef(null);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      showToast('이미지 크기는 3MB 이하로 선택해 주세요.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCoverImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center">
      <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-slate-900">여행 정보 설정</h3>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-slate-100 text-slate-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">여행 제목</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="예: 도쿄 4박 5일 커플 여행"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">부제 (선택)</label>
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="예: 2027.01.17 - 01.21"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">대표 사진</label>
            {coverImage && (
              <div className="relative h-36 rounded-2xl overflow-hidden mb-2.5 border border-slate-200">
                <img src={coverImage} alt="미리보기" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => setCoverImage('')}
                  className="absolute top-2 right-2 p-1.5 rounded-full bg-black/60 text-white hover:bg-black/80"
                  title="사진 삭제"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            )}

            <div className="flex gap-2 mb-2">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200 active:scale-95 transition"
              >
                <Upload className="w-3.5 h-3.5" />
                사진 파일 업로드
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            <input
              type="url"
              value={coverImage.startsWith('data:') ? '' : coverImage}
              onChange={(e) => setCoverImage(e.target.value)}
              placeholder="또는 이미지 URL 직접 입력 (https://...)"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-slate-900"
            />
          </div>
        </div>

        <div className="mt-6 flex gap-2">
          <button
            onClick={onClose}
            className="flex-1 py-3 rounded-xl bg-slate-100 text-slate-700 text-sm font-semibold active:scale-95 transition"
          >
            취소
          </button>
          <button
            onClick={() => onSave({ title: title.trim() || '우리의 여행', subtitle: subtitle.trim(), coverImage })}
            className="flex-1 py-3 rounded-xl bg-slate-900 text-white text-sm font-semibold active:scale-95 transition"
          >
            저장
          </button>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// 4. 날짜 수정 / 삭제 모달
// =============================================================================

function DayEditModal({ day, canDelete, onClose, onSave, onDelete }) {
  const [date, setDate] = useState(day.date || getTodayStr());
  const [label, setLabel] = useState(day.label || formatShortDate(day.date));
  const [weekday, setWeekday] = useState(day.weekday || getWeekdayKo(day.date));

  const handleDateChange = (val) => {
    setDate(val);
    setLabel(formatShortDate(val));
    setWeekday(getWeekdayKo(val));
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center">
      <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-slate-900">Day {day.dayNumber} 날짜 수정</h3>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-slate-100 text-slate-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">실제 날짜 선택</label>
            <input
              type="date"
              value={date}
              onChange={(e) => handleDateChange(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-slate-900"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">표시 라벨 (예: 1/17)</label>
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">요일</label>
              <input
                type="text"
                value={weekday}
                onChange={(e) => setWeekday(e.target.value)}
                placeholder="예: 토"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-slate-900"
              />
            </div>
          </div>
        </div>

        <div className="mt-6 flex items-center gap-2">
          {canDelete && (
            <button
              onClick={() => onDelete(day.id)}
              className="px-4 py-3 rounded-xl bg-rose-50 text-rose-600 text-sm font-semibold active:scale-95 transition flex items-center gap-1"
            >
              <Trash2 className="w-4 h-4" />
              삭제
            </button>
          )}
          <button
            onClick={() => onSave({ ...day, date, label: label.trim() || formatShortDate(date), weekday: weekday.trim() })}
            className="flex-1 py-3 rounded-xl bg-slate-900 text-white text-sm font-semibold active:scale-95 transition"
          >
            수정 완료
          </button>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// 5. 일정 추가 / 수정 바텀 시트 모달
// =============================================================================

function EventFormModal({ dayId, initialEvent, onClose, onSave, onDelete, showToast }) {
  const [type, setType] = useState(initialEvent?.type || 'visit');
  const [time, setTime] = useState(initialEvent?.time || '');
  const [departureTime, setDepartureTime] = useState(initialEvent?.departureTime || '');
  const [arrivalTime, setArrivalTime] = useState(initialEvent?.arrivalTime || '');
  const [transportNumber, setTransportNumber] = useState(initialEvent?.transportNumber || '');
  const [departurePlace, setDeparturePlace] = useState(initialEvent?.departurePlace || '');
  const [arrivalPlace, setArrivalPlace] = useState(initialEvent?.arrivalPlace || '');
  const [placeName, setPlaceName] = useState(initialEvent?.placeName || '');
  const [reservationStatus, setReservationStatus] = useState(
    initialEvent?.reservationStatus || 'none'
  );
  const [reservationNumber, setReservationNumber] = useState(initialEvent?.reservationNumber || '');
  const [mapUrl, setMapUrl] = useState(initialEvent?.mapUrl || '');
  const [memo, setMemo] = useState(initialEvent?.memo || '');

  const handleSearchPlace = () => {
    const query = type === 'transport' ? arrivalPlace || departurePlace : placeName;
    if (!query || !query.trim()) {
      showToast('먼저 장소명을 입력해 주세요.', 'error');
      return;
    }
    const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query.trim())}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleSubmit = () => {
    if (type === 'transport' && !departurePlace.trim() && !arrivalPlace.trim() && !transportNumber.trim()) {
      showToast('출발지, 도착지 또는 편명 중 하나는 입력해 주세요.', 'error');
      return;
    }
    if (type !== 'transport' && !placeName.trim()) {
      showToast('장소명을 입력해 주세요.', 'error');
      return;
    }

    onSave({
      id: initialEvent?.id || generateId(),
      dayId: initialEvent?.dayId || dayId,
      createdAt: initialEvent?.createdAt || Date.now(),
      type,
      time,
      departureTime,
      arrivalTime,
      transportNumber: transportNumber.trim(),
      departurePlace: departurePlace.trim(),
      arrivalPlace: arrivalPlace.trim(),
      placeName: placeName.trim(),
      reservationStatus,
      reservationNumber: reservationNumber.trim(),
      mapUrl: mapUrl.trim(),
      memo: memo.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end justify-center">
      <div className="w-full max-w-md bg-white rounded-t-3xl p-5 max-h-[92vh] overflow-y-auto shadow-2xl safe-bottom">
        {/* 핸들 바 */}
        <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-3" />

        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-slate-900">
            {initialEvent ? '일정 수정' : '새 일정 추가'}
          </h3>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-slate-100 text-slate-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 일정 유형 선택 */}
        <div className="mb-4">
          <label className="block text-xs font-semibold text-slate-600 mb-2">일정 유형</label>
          <div className="flex flex-wrap gap-1.5">
            {Object.values(EVENT_TYPES).map((t) => {
              const Icon = t.icon;
              const active = type === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setType(t.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition active:scale-95 ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 유형별 동적 입력 폼 */}
        <div className="space-y-3.5">
          {type === 'transport' ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">출발 시간</label>
                  <input
                    type="time"
                    value={departureTime}
                    onChange={(e) => setDepartureTime(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">도착 시간</label>
                  <input
                    type="time"
                    value={arrivalTime}
                    onChange={(e) => setArrivalTime(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">편명 / 열차번호</label>
                <input
                  type="text"
                  value={transportNumber}
                  onChange={(e) => setTransportNumber(e.target.value)}
                  placeholder="예: KE703, 신칸센 노조미 24호"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">출발지</label>
                  <input
                    type="text"
                    value={departurePlace}
                    onChange={(e) => setDeparturePlace(e.target.value)}
                    placeholder="예: 인천공항 T2"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">도착지</label>
                  <input
                    type="text"
                    value={arrivalPlace}
                    onChange={(e) => setArrivalPlace(e.target.value)}
                    placeholder="예: 나리타공항 T1"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-slate-900"
                  />
                </div>
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">시간</label>
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">장소명</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={placeName}
                    onChange={(e) => setPlaceName(e.target.value)}
                    placeholder="예: 시부야 스카이, 신주쿠 호텔"
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-slate-900"
                  />
                  <button
                    type="button"
                    onClick={handleSearchPlace}
                    className="px-3 py-2.5 rounded-xl bg-blue-50 text-blue-700 border border-blue-200 text-xs font-semibold flex items-center gap-1 flex-shrink-0 active:scale-95 transition"
                  >
                    <Search className="w-3.5 h-3.5" />
                    장소 검색
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">예약 여부</label>
                <div className="grid grid-cols-3 gap-2">
                  {Object.entries(RESERVATION_STATUS).map(([key, meta]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setReservationStatus(key)}
                      className={`py-2 rounded-xl text-xs font-semibold border transition ${
                        reservationStatus === key
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}
                    >
                      {meta.label}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* 공통 필드 */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">예약번호 (선택)</label>
            <input
              type="text"
              value={reservationNumber}
              onChange={(e) => setReservationNumber(e.target.value)}
              placeholder="예: ABC12345"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono focus:outline-none focus:border-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              구글맵 직접 URL (선택)
            </label>
            <input
              type="url"
              value={mapUrl}
              onChange={(e) => setMapUrl(e.target.value)}
              placeholder="비워두면 장소명으로 구글맵이 열립니다"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">메모 (선택)</label>
            <textarea
              rows={3}
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              placeholder="예약 확인 번호, 주의사항, 준비물, 동선 팁 등을 자유롭게 적으세요."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm leading-relaxed focus:outline-none focus:border-slate-900 resize-none"
            />
          </div>
        </div>

        <div className="mt-6 flex items-center gap-2">
          {initialEvent && (
            <button
              onClick={() => onDelete(initialEvent.id)}
              className="px-4 py-3.5 rounded-xl bg-rose-50 text-rose-600 text-sm font-semibold active:scale-95 transition"
            >
              삭제
            </button>
          )}
          <button
            onClick={handleSubmit}
            className="flex-1 py-3.5 rounded-xl bg-slate-900 text-white text-sm font-bold active:scale-95 transition"
          >
            {initialEvent ? '수정 저장' : '일정 추가'}
          </button>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// 6. 비상용 백업 모달
// =============================================================================

function BackupModal({ backupText, onClose, onDownload, onCopy, onOpenPrint }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center">
      <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-slate-700" />
            비상용 백업
          </h3>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-slate-100 text-slate-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-slate-500 leading-relaxed mb-4">
          로밍이 끊기거나 배터리가 부족할 때를 대비해 전체 일정을 텍스트 파일이나 PDF로 저장해 두세요.
        </p>

        <div className="space-y-2.5">
          <button
            onClick={onDownload}
            className="w-full p-3.5 rounded-2xl border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center gap-3 text-left active:scale-[0.99] transition"
          >
            <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-700 flex-shrink-0">
              <Download className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-slate-900">텍스트(.txt) 파일 다운로드</div>
              <div className="text-[11px] text-slate-500">전체 일정을 날짜·시간순으로 정리해 저장</div>
            </div>
          </button>

          <button
            onClick={onCopy}
            className="w-full p-3.5 rounded-2xl border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center gap-3 text-left active:scale-[0.99] transition"
          >
            <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-700 flex-shrink-0">
              <Copy className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-slate-900">클립보드에 전체 복사</div>
              <div className="text-[11px] text-slate-500">카카오톡·메모장 등에 바로 붙여넣기</div>
            </div>
          </button>

          <button
            onClick={onOpenPrint}
            className="w-full p-3.5 rounded-2xl border border-slate-900 bg-slate-900 text-white flex items-center gap-3 text-left active:scale-[0.99] transition"
          >
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center text-white flex-shrink-0">
              <Printer className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-bold">인쇄 · PDF 저장용 요약 화면</div>
              <div className="text-[11px] text-slate-300">아이폰 공유 메뉴에서 'PDF로 저장' 가능</div>
            </div>
          </button>
        </div>

        <button
          onClick={onClose}
          className="mt-4 w-full py-3 rounded-xl bg-slate-100 text-slate-700 text-sm font-semibold active:scale-95 transition"
        >
          닫기
        </button>
      </div>
    </div>
  );
}

// =============================================================================
// 7. Supabase 실시간 동기화 설정 모달
// =============================================================================

function SupabaseConfigModal({ config, onClose, onSave, showToast }) {
  const [url, setUrl] = useState(config?.url || '');
  const [anonKey, setAnonKey] = useState(config?.anonKey || '');
  const [tripId, setTripId] = useState(config?.tripId || '');
  const [enabled, setEnabled] = useState(!!config?.enabled);
  const [testing, setTesting] = useState(false);

  const handleTest = async () => {
    if (!url.trim() || !anonKey.trim()) {
      showToast('Supabase URL과 Anon Key를 입력해 주세요.', 'error');
      return;
    }
    setTesting(true);
    try {
      const cleanUrl = url.trim().replace(/\/$/, '');
      const res = await fetch(`${cleanUrl}/rest/v1/`, {
        headers: {
          apikey: anonKey.trim(),
        },
      });
      if (res.ok || res.status === 404 || res.status === 401) {
        showToast('Supabase 서버에 연결할 수 있습니다.');
      } else {
        showToast(`응답 코드 확인 필요 (${res.status})`, 'info');
      }
    } catch (err) {
      showToast('연결 테스트에 실패했습니다. URL과 네트워크를 확인하세요.', 'error');
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center">
      <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Cloud className="w-5 h-5 text-slate-700" />
            Supabase 동기화 설정
          </h3>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-slate-100 text-slate-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-slate-500 leading-relaxed mb-4">
          두 사람이 같은 <span className="font-semibold text-slate-700">여행 ID</span>로 실시간 일정을 공유하려면 Supabase 정보를 입력하세요.
          연결 전에도 모든 데이터는 이 기기의 <span className="font-semibold text-slate-700">localStorage</span>에 안전하게 자동 저장됩니다.
        </p>

        <div className="space-y-3">
          <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
            <span className="text-xs font-semibold text-slate-700">실시간 동기화 사용</span>
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="w-4 h-4 accent-slate-900"
            />
          </label>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Supabase URL</label>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://xxxx.supabase.co"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono focus:outline-none focus:border-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Anon Public Key</label>
            <input
              type="password"
              value={anonKey}
              onChange={(e) => setAnonKey(e.target.value)}
              placeholder="eyJhbGciOi..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono focus:outline-none focus:border-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">공유 여행 ID</label>
            <input
              type="text"
              value={tripId}
              onChange={(e) => setTripId(e.target.value)}
              placeholder="예: tokyo-2027-couple"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono focus:outline-none focus:border-slate-900"
            />
          </div>

          <button
            type="button"
            onClick={handleTest}
            disabled={testing}
            className="w-full py-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-slate-200 active:scale-95 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${testing ? 'animate-spin' : ''}`} />
            {testing ? '연결 확인 중...' : '연결 테스트'}
          </button>
        </div>

        <div className="mt-5 flex gap-2">
          <button
            onClick={onClose}
            className="flex-1 py-3 rounded-xl bg-slate-100 text-slate-700 text-sm font-semibold active:scale-95 transition"
          >
            취소
          </button>
          <button
            onClick={() =>
              onSave({
                url: url.trim(),
                anonKey: anonKey.trim(),
                tripId: tripId.trim(),
                enabled,
              })
            }
            className="flex-1 py-3 rounded-xl bg-slate-900 text-white text-sm font-semibold active:scale-95 transition"
          >
            설정 저장
          </button>
        </div>
      </div>
    </div>
  );
}
