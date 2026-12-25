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
  ChevronLeft,
  ChevronRight,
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
  CalendarDays,
  List,
  Menu,
  Compass,
} from 'lucide-react';
import { createClient } from '@supabase/supabase-js';

const STORAGE_KEY_V3 = 'couple_trip_planner_v5_list';
const LEGACY_STORAGE_KEY_V2 = 'couple_trip_planner_v2';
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

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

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
  return WEEKDAYS[d.getDay()];
};

const toDateKey = (year, monthIndex, day) =>
  `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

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
    const dateKey = toDateKey(cursor.getFullYear(), cursor.getMonth(), cursor.getDate());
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

const makeMockTrip = () => ({
  id: 'trip-mel-tas-14',
  title: '호주 멜버른 7일 + 태즈메니아 7일 (14일)',
  subtitle: '12사도, 그레이트 오션 로드, 크래들 마운틴 트래킹까지!',
  coverImage: '',
  startDate: '2027-02-01',
  endDate: '2027-02-14',
  days: [
    {
      id: 'mel-d1',
      date: '2027-02-01',
      label: '멜버른 도착 & 시내 첫 산책',
      items: [
        {
          id: 'm1-1',
          type: 'transport',
          startTime: '08:00',
          endTime: '11:30',
          placeName: '인천공항 → 멜버른 툴라마린 공항 (MEL)',
          flightNumber: '예시 편명 (입력하세요)',
          bookingCode: '',
          isReserved: true,
          mapUrl: '',
          memo: '도착 후 스카이버스(SkyBus)를 타고 서던크로스 역으로 이동하면 시내까지 약 30분 소요.',
        },
        {
          id: 'm1-2',
          type: 'hotel',
          time: '14:00',
          placeName: '멜버른 CBD 숙소 체크인',
          isReserved: true,
          mapUrl: '',
          memo: '무료 트램 존(Free Tram Zone) 안쪽 숙소가 이동하기 매우 편리합니다.',
        },
        {
          id: 'm1-3',
          type: 'place',
          time: '16:30',
          placeName: '플린더스 스트리트 역 & 페더레이션 스퀘어',
          isReserved: false,
          mapUrl: '',
          memo: '멜버른 대표 랜드마크에서 사진 찍고 야라강(Yarra River) 변 따라 천천히 산책하기.',
        },
        {
          id: 'm1-4',
          type: 'place',
          time: '18:30',
          placeName: '사우스뱅크 야라강 저녁 식사',
          isReserved: false,
          mapUrl: '',
          memo: '야경 보며 가볍게 스테이크나 파스타로 첫날 마무리.',
        },
      ],
    },
    {
      id: 'mel-d2',
      date: '2027-02-02',
      label: '멜버른 시티 투어 & 카페 골목',
      items: [
        {
          id: 'm2-1',
          type: 'place',
          time: '09:30',
          placeName: '퀸 빅토리아 마켓',
          isReserved: false,
          mapUrl: '',
          memo: '수요일·금요일·주말에 특히 활기참. 잼 도넛(American Doughnut Kitchen)과 신선한 과일 추천.',
        },
        {
          id: 'm2-2',
          type: 'place',
          time: '12:00',
          placeName: '디그레이브스 스트리트 (Degraves St)',
          isReserved: false,
          mapUrl: '',
          memo: '멜버른의 유명한 노천 카페 골목에서 플랫화이트 한 잔과 브런치.',
        },
        {
          id: 'm2-3',
          type: 'place',
          time: '14:00',
          placeName: '빅토리아 주립 도서관 (State Library Victoria)',
          isReserved: false,
          mapUrl: '',
          memo: '라 트로브 열람실(La Trobe Reading Room) 위층에서 내려다보는 돔 천장 뷰가 핵심.',
        },
        {
          id: 'm2-4',
          type: 'place',
          time: '16:00',
          placeName: '호시어 레인 & 로열 아케이드',
          isReserved: false,
          mapUrl: '',
          memo: '벽화 골목(Hosier Lane)과 클래식한 아케이드 쇼핑 거리 구경.',
        },
      ],
    },
    {
      id: 'mel-d3',
      date: '2027-02-03',
      label: '그레이트 오션 로드 & 12사도',
      items: [
        {
          id: 'm3-1',
          type: 'reserved',
          time: '07:30',
          placeName: '그레이트 오션 로드 일일 투어 (또는 렌터카 출발)',
          isReserved: true,
          mapUrl: '',
          memo: '이동 거리가 긴 날이라 간식, 물, 바람막이 챙기기. 일일 투어 이용 시 운전 부담 없이 편안함.',
        },
        {
          id: 'm3-2',
          type: 'place',
          time: '11:00',
          placeName: '아폴로 베이 (Apollo Bay)',
          isReserved: false,
          mapUrl: '',
          memo: '바다 보며 점심 식사. 이동 중 케넷 리버(Kennett River)에서 야생 코알라 관찰 포인트 들르기.',
        },
        {
          id: 'm3-3',
          type: 'place',
          time: '14:00',
          placeName: '12사도 바위 (The Twelve Apostles)',
          isReserved: false,
          mapUrl: '',
          memo: '그레이트 오션 로드의 하이라이트! 바닷바람이 매우 강하니 겉옷과 선글라스 필수.',
        },
        {
          id: 'm3-4',
          type: 'place',
          time: '15:30',
          placeName: '로크 아드 협곡 (Loch Ard Gorge)',
          isReserved: false,
          mapUrl: '',
          memo: '12사도에서 차로 약 10분. 계단으로 내려가 가까이서 보는 해안 절벽이 정말 멋집니다.',
        },
      ],
    },
    {
      id: 'mel-d4',
      date: '2027-02-04',
      label: '퍼핑 빌리 & 야라 밸리',
      items: [
        {
          id: 'm4-1',
          type: 'reserved',
          time: '10:00',
          placeName: '퍼핑 빌리 증기기관차 (Puffing Billy Railway)',
          isReserved: true,
          mapUrl: '',
          memo: '사전 예약 필수! 발을 밖으로 내밀고 탈 수 있는 구간(Belgrave ↔ Lakeside)이 인기.',
        },
        {
          id: 'm4-2',
          type: 'place',
          time: '13:30',
          placeName: '야라 밸리 와이너리 & 쇼콜라티에',
          isReserved: false,
          mapUrl: '',
          memo: '도멘 샹동(Domaine Chandon) 스파클링 와인 테이스팅과 초콜릿 공방 방문.',
        },
      ],
    },
    {
      id: 'mel-d5',
      date: '2027-02-05',
      label: '필립 아일랜드 펭귄 퍼레이드',
      items: [
        {
          id: 'm5-1',
          type: 'place',
          time: '11:30',
          placeName: '브라이튼 비치 배싱 박스',
          isReserved: false,
          mapUrl: '',
          memo: '알록달록한 해변 오두막 앞에서 기념 사진 촬영.',
        },
        {
          id: 'm5-2',
          type: 'place',
          time: '15:00',
          placeName: '노비스 센터 (The Nobbies Centre)',
          isReserved: false,
          mapUrl: '',
          memo: '시원한 해안 산책로 데크를 걸으며 바다와 펭귄 둥지 구경.',
        },
        {
          id: 'm5-3',
          type: 'reserved',
          time: '19:30',
          placeName: '필립 아일랜드 펭귄 퍼레이드',
          isReserved: true,
          mapUrl: '',
          memo: '해 질 녘 엄청난 수의 꼬마 펭귄들이 뭍으로 올라오는 장관! 밤에는 쌀쌀하니 두꺼운 겉옷 챙기기 (사진 촬영 금지).',
        },
      ],
    },
    {
      id: 'mel-d6',
      date: '2027-02-06',
      label: '감성 골목 피츠로이 & 세인트 킬다',
      items: [
        {
          id: 'm6-1',
          type: 'place',
          time: '10:30',
          placeName: '피츠로이 (Fitzroy) 브런치 & 빈티지 숍',
          isReserved: false,
          mapUrl: '',
          memo: '거트루드 스트리트와 브런즈윅 스트리트 일대 로컬 소품숍, 베이커리(Lune 등) 탐방.',
        },
        {
          id: 'm6-2',
          type: 'place',
          time: '14:30',
          placeName: '로열 보타닉 가든 빅토리아',
          isReserved: false,
          mapUrl: '',
          memo: '넓고 평화로운 공원. 전쟁기념관(Shrine of Remembrance) 전망대에서 시티 뷰 보기.',
        },
        {
          id: 'm6-3',
          type: 'place',
          time: '17:30',
          placeName: '세인트 킬다 비치 & 루나 파크',
          isReserved: false,
          mapUrl: '',
          memo: '해변 산책하며 노을 감상. 저녁은 애클랜드 스트리트(Acland St) 베이커리나 레스토랑.',
        },
      ],
    },
    {
      id: 'mel-d7',
      date: '2027-02-07',
      label: '멜버른 여유 & 기념품 쇼핑',
      items: [
        {
          id: 'm7-1',
          type: 'place',
          time: '10:30',
          placeName: '사우스 멜버른 마켓',
          isReserved: false,
          mapUrl: '',
          memo: '신선한 굴, 딤섬, 크루아상(Agathe Patisserie) 등 로컬 먹거리 천국.',
        },
        {
          id: 'm7-2',
          type: 'place',
          time: '14:00',
          placeName: '멜버른 센트럴 & 버크 스트리트 쇼핑',
          isReserved: false,
          mapUrl: '',
          memo: '내일 태즈메니아 이동 전 등산/방풍 복장이나 간식 미리 챙기기.',
        },
      ],
    },
    {
      id: 'tas-d8',
      date: '2027-02-08',
      label: '태즈메니아 호바트 입성',
      items: [
        {
          id: 't8-1',
          type: 'transport',
          startTime: '09:30',
          endTime: '10:45',
          placeName: '멜버른 (MEL) → 호바트 (HBA)',
          flightNumber: '예시 국내선',
          isReserved: true,
          mapUrl: '',
          memo: '태즈메니아는 렌터카 픽업 추천! 공항에서 바로 수령 가능.',
        },
        {
          id: 't8-2',
          type: 'hotel',
          time: '13:00',
          placeName: '호바트 워터프런트 숙소 체크인',
          isReserved: true,
          mapUrl: '',
          memo: '살라망카 근처 숙소가 도보 이동과 식사에 좋습니다.',
        },
        {
          id: 't8-3',
          type: 'place',
          time: '15:00',
          placeName: '살라망카 플레이스 & 배터리 포인트',
          isReserved: false,
          mapUrl: '',
          memo: '역사적인 사암 건물과 예쁜 골목 산책. 토요일이라면 살라망카 마켓 필수!',
        },
      ],
    },
    {
      id: 'tas-d9',
      date: '2027-02-09',
      label: '브루니 아일랜드 미식 & 해안',
      items: [
        {
          id: 't9-1',
          type: 'place',
          time: '09:00',
          placeName: '케터링 선착장 → 브루니 아일랜드 페리',
          isReserved: false,
          mapUrl: '',
          memo: '차째로 페리 탑승(약 20분). 왕복 티켓 구매.',
        },
        {
          id: 't9-2',
          type: 'place',
          time: '11:30',
          placeName: '더 넥 전망대 (The Neck Lookout)',
          isReserved: false,
          mapUrl: '',
          memo: '양쪽 바다를 가르는 좁은 지형. 브루니 아일랜드 최고 포토존.',
        },
        {
          id: 't9-3',
          type: 'place',
          time: '13:00',
          placeName: '브루니 아일랜드 치즈 컴퍼니 & 오이스터',
          isReserved: false,
          mapUrl: '',
          memo: '신선한 자연산 굴과 수제 치즈 테이스팅. 운 좋으면 화이트 왈라비 발견!',
        },
      ],
    },
    {
      id: 'tas-d10',
      date: '2027-02-10',
      label: '호바트 웰링턴 산 & MONA 미술관',
      items: [
        {
          id: 't10-1',
          type: 'place',
          time: '09:30',
          placeName: '마운트 웰링턴 (kunanyi / Mount Wellington)',
          isReserved: false,
          mapUrl: '',
          memo: '정상에서 내려다보는 호바트 전경. 여름에도 정상은 춥고 바람이 세니 바람막이 필수.',
        },
        {
          id: 't10-2',
          type: 'reserved',
          time: '13:00',
          placeName: 'MONA (구·신 미술관)',
          isReserved: true,
          mapUrl: '',
          memo: '세계적으로 유명한 독특한 현대미술관. 시내에서 페리 타고 이동하면 더 재미있음.',
        },
      ],
    },
    {
      id: 'tas-d11',
      date: '2027-02-11',
      label: '프레이시넷 & 와인글래스 베이',
      items: [
        {
          id: 't11-1',
          type: 'transport',
          startTime: '09:00',
          endTime: '11:40',
          placeName: '호바트 → 콜스 베이 (Coles Bay)',
          isReserved: false,
          mapUrl: '',
          memo: '동부 해안 드라이브 코스. 태즈메니아 국립공원 패스(Parks Pass) 미리 구매해 두기.',
        },
        {
          id: 't11-2',
          type: 'place',
          time: '13:00',
          placeName: '와인글래스 베이 전망대 트래킹',
          isReserved: false,
          mapUrl: '',
          memo: '전망대까지 왕복 약 1시간 30분~2시간. 물과 편한 운동화/등산화 착용.',
        },
        {
          id: 't11-3',
          type: 'hotel',
          time: '17:00',
          placeName: '콜스 베이 숙소 체크인',
          isReserved: true,
          mapUrl: '',
          memo: '석양에 붉게 물드는 해저드 산맥(The Hazards) 감상.',
        },
      ],
    },
    {
      id: 'tas-d12',
      date: '2027-02-12',
      label: '크래들 마운틴으로 이동',
      items: [
        {
          id: 't12-1',
          type: 'transport',
          startTime: '09:00',
          endTime: '12:30',
          placeName: '콜스 베이 → 론세스턴 → 크래들 마운틴',
          isReserved: false,
          mapUrl: '',
          memo: '중간에 론세스턴 캐터랙트 고지(Cataract Gorge)에서 점심 및 공작새/산책 구경 추천.',
        },
        {
          id: 't12-2',
          type: 'hotel',
          time: '16:00',
          placeName: '크래들 마운틴 롯지/숙소 체크인',
          isReserved: true,
          mapUrl: '',
          memo: '저녁 무렵 숙소 주변 산책로에서 야생 웜뱃(Wombat)을 아주 가까이서 볼 수 있습니다.',
        },
      ],
    },
    {
      id: 'tas-d13',
      date: '2027-02-13',
      label: '크래들 마운틴 트래킹 데이!',
      items: [
        {
          id: 't13-1',
          type: 'place',
          time: '08:30',
          placeName: '크래들 마운틴 방문자 센터 셔틀 탑승',
          isReserved: false,
          mapUrl: '',
          memo: '차량은 방문자 센터에 주차하고 무료 셔틀버스를 타고 도브 레이크로 진입.',
        },
        {
          id: 't13-2',
          type: 'place',
          time: '09:00',
          placeName: '도브 레이크 서킷 트래킹 (Dove Lake Circuit)',
          isReserved: false,
          mapUrl: '',
          memo: '약 6km / 2~3시간 코스. 호수 뒤로 솟은 크래들 마운틴의 웅장한 뷰. 우비/바람막이·등산스틱·간식 필수!',
        },
        {
          id: 't13-3',
          type: 'place',
          time: '13:30',
          placeName: '마리온스 룩아웃 (Marions Lookout) - 선택 코스',
          isReserved: false,
          mapUrl: '',
          memo: '체력이 괜찮다면 정상 아래 전망대까지! 왕복 추가 1시간 30분~2시간 소요.',
        },
        {
          id: 't13-4',
          type: 'place',
          time: '17:30',
          placeName: '로니 크릭 (Ronny Creek) 웜뱃 관찰 & 휴식',
          isReserved: false,
          mapUrl: '',
          memo: '데크 위를 걸으며 풀 뜯는 웜뱃 구경 후 숙소에서 따뜻한 저녁.',
        },
      ],
    },
    {
      id: 'tas-d14',
      date: '2027-02-14',
      label: '론세스턴 이동 & 귀국/복귀',
      items: [
        {
          id: 't14-1',
          type: 'transport',
          startTime: '09:30',
          endTime: '11:45',
          placeName: '크래들 마운틴 → 론세스턴 공항 (LST)',
          isReserved: false,
          mapUrl: '',
          memo: '이동 중 셰필드(Sheffield) 벽화 마을에 잠시 들러 커피 한 잔 하기 좋음.',
        },
        {
          id: 't14-2',
          type: 'transport',
          startTime: '14:30',
          endTime: '15:40',
          placeName: '론세스턴 (LST) → 멜버른 (MEL)',
          flightNumber: '예시 복귀편',
          isReserved: true,
          mapUrl: '',
          memo: '렌터카 반납 여유 시간 1시간 이상 확보. 멜버른 도착 후 한국 귀국편 환승.',
        },
      ],
    },
  ],
  updatedAt: new Date().toISOString(),
});

const normalizeTrip = (raw) => ({
  id: raw?.id || uid(),
  title: raw?.title ?? '우리의 여행 일정',
  subtitle: raw?.subtitle ?? '',
  coverImage: raw?.coverImage ?? '',
  startDate: raw?.startDate ?? '',
  endDate: raw?.endDate ?? '',
  days: Array.isArray(raw?.days) ? raw.days : [],
  updatedAt: raw?.updatedAt ?? new Date().toISOString(),
});

const loadInitialStore = () => {
  try {
    const rawV3 = localStorage.getItem(STORAGE_KEY_V3);
    if (rawV3) {
      const parsed = JSON.parse(rawV3);
      if (parsed && Array.isArray(parsed.trips) && parsed.trips.length > 0) {
        const trips = parsed.trips.map(normalizeTrip);
        const activeTripId = trips.some((t) => t.id === parsed.activeTripId)
          ? parsed.activeTripId
          : trips[0].id;
        return { trips, activeTripId, updatedAt: parsed.updatedAt || new Date().toISOString() };
      }
    }
    
  } catch {
    // ignore storage errors
  }
  const mock = makeMockTrip();
  return { trips: [mock], activeTripId: mock.id, updatedAt: new Date().toISOString() };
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

const countTripItems = (trip) =>
  (trip?.days || []).reduce((sum, d) => sum + (d.items?.length || 0), 0);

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
      lines.push(`• ${timeLabel} [${cat.label}] ${item.placeName || ''}`);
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
  const [store, setStore] = useState(loadInitialStore);
  const [viewMode, setViewMode] = useState('list'); // 'list' | 'calendar'
  const [selectedDayId, setSelectedDayId] = useState('ALL');

  const trip = useMemo(
    () => store.trips.find((t) => t.id === store.activeTripId) || store.trips[0],
    [store.trips, store.activeTripId]
  );

  const [calendarMonth, setCalendarMonth] = useState(() => {
    const baseDateStr = trip?.startDate || trip?.days?.[0]?.date;
    if (baseDateStr) {
      const d = new Date(baseDateStr + 'T00:00:00');
      if (!Number.isNaN(d.getTime())) {
        return { year: d.getFullYear(), month: d.getMonth() };
      }
    }
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [selectedCalDate, setSelectedCalDate] = useState(
    () => trip?.startDate || trip?.days?.[0]?.date || ''
  );

  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [expandedMemos, setExpandedMemos] = useState({});
  const [toast, setToast] = useState('');

  // Trip List & New Trip Modals
  const [tripListOpen, setTripListOpen] = useState(false);
  const [newTripModalOpen, setNewTripModalOpen] = useState(false);
  const [newTripDraft, setNewTripDraft] = useState({
    title: '',
    subtitle: '',
    startDate: '',
    endDate: '',
  });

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
  const [targetDayId, setTargetDayId] = useState('');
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
      localStorage.setItem(STORAGE_KEY_V3, JSON.stringify(store));
    } catch {
      showToast('저장 공간이 부족해 사진 크기를 줄여 주세요.');
    }
  }, [store]);

  useEffect(() => {
    if (selectedDayId !== 'ALL' && !trip.days.some((d) => d.id === selectedDayId)) {
      setSelectedDayId('ALL');
    }
  }, [trip.days, selectedDayId]);

  // Sync with Supabase (supports both multi-trip store & legacy single-trip payload)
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
      const applyRemote = (remoteData) => {
        if (!remoteData) return;
        if (Array.isArray(remoteData.trips) && remoteData.trips.length > 0) {
          const trips = remoteData.trips.map(normalizeTrip);
          setStore((prev) => ({
            trips,
            activeTripId: trips.some((t) => t.id === prev.activeTripId)
              ? prev.activeTripId
              : trips[0].id,
            updatedAt: remoteData.updatedAt || new Date().toISOString(),
          }));
        } else if (Array.isArray(remoteData.days)) {
          const single = normalizeTrip(remoteData);
          setStore({
            trips: [single],
            activeTripId: single.id,
            updatedAt: remoteData.updatedAt || new Date().toISOString(),
          });
        }
      };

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
        if (data?.data) applyRemote(data.data);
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
            if (payload.new?.data) applyRemote(payload.new.data);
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

  const pushToSupabase = (nextStore) => {
    if (supabaseRef.current && sbCfg.tripId && isOnline) {
      supabaseRef.current
        .from('trips')
        .upsert({
          id: sbCfg.tripId,
          data: { trips: nextStore.trips, updatedAt: nextStore.updatedAt },
          updated_at: nextStore.updatedAt,
        })
        .then(({ error }) => {
          if (error) setSbStatus('error');
          else setSbStatus('connected');
        });
    }
  };

  const updateStore = (updater, shouldSync = true) => {
    setStore((prev) => {
      const nextBase = typeof updater === 'function' ? updater(prev) : updater;
      const next = { ...nextBase, updatedAt: new Date().toISOString() };
      if (shouldSync) pushToSupabase(next);
      return next;
    });
  };

  const updateTrip = (updater) => {
    updateStore((prev) => {
      const nextTrips = prev.trips.map((t) => {
        if (t.id !== prev.activeTripId) return t;
        const updated = typeof updater === 'function' ? updater(t) : updater;
        return { ...updated, updatedAt: new Date().toISOString() };
      });
      return { ...prev, trips: nextTrips };
    });
  };

  const focusCalendarOnDate = (dateStr) => {
    if (!dateStr) return;
    const d = new Date(dateStr + 'T00:00:00');
    if (Number.isNaN(d.getTime())) return;
    setCalendarMonth({ year: d.getFullYear(), month: d.getMonth() });
    setSelectedCalDate(dateStr);
  };

  // Trip list handlers
  const selectTrip = (tripId) => {
    const target = store.trips.find((t) => t.id === tripId);
    if (!target) return;
    updateStore((prev) => ({ ...prev, activeTripId: tripId }), false);
    setSelectedDayId('ALL');
    const firstDate = target.startDate || target.days?.[0]?.date;
    if (firstDate) focusCalendarOnDate(firstDate);
    setTripListOpen(false);
    showToast(`'${target.title}' 여행으로 이동했습니다.`);
  };

  const openCreateTripModal = () => {
    setNewTripDraft({ title: '', subtitle: '', startDate: '', endDate: '' });
    setNewTripModalOpen(true);
  };

  const createNewTrip = () => {
    const title = newTripDraft.title.trim() || '새 여행 일정';
    let days = [];
    if (newTripDraft.startDate && newTripDraft.endDate) {
      const generated = buildDaysFromRange(newTripDraft.startDate, newTripDraft.endDate, []);
      if (!generated) {
        showToast('도착일은 출발일과 같거나 이후여야 합니다.');
        return;
      }
      days = generated;
    }

    const newTrip = {
      id: uid(),
      title,
      subtitle: newTripDraft.subtitle.trim(),
      coverImage: '',
      startDate: newTripDraft.startDate,
      endDate: newTripDraft.endDate,
      days,
      updatedAt: new Date().toISOString(),
    };

    updateStore((prev) => ({
      ...prev,
      trips: [newTrip, ...prev.trips],
      activeTripId: newTrip.id,
    }));

    setSelectedDayId('ALL');
    if (newTrip.startDate) focusCalendarOnDate(newTrip.startDate);
    setNewTripModalOpen(false);
    setTripListOpen(false);
    showToast(`'${title}' 여행을 새로 추가했습니다.`);
  };

  const deleteTripById = (tripId, e) => {
    e.stopPropagation();
    if (store.trips.length <= 1) {
      showToast('최소 1개의 여행은 남겨 두어야 합니다.');
      return;
    }
    const target = store.trips.find((t) => t.id === tripId);
    if (!window.confirm(`'${target?.title || '이 여행'}'의 모든 일정을 삭제할까요?`)) return;

    updateStore((prev) => {
      const remaining = prev.trips.filter((t) => t.id !== tripId);
      const nextActiveId =
        prev.activeTripId === tripId ? remaining[0].id : prev.activeTripId;
      return { ...prev, trips: remaining, activeTripId: nextActiveId };
    });
    showToast('여행을 목록에서 삭제했습니다.');
  };

  const dayMapByDate = useMemo(() => {
    const map = new Map();
    trip.days.forEach((d, idx) => {
      if (d.date) map.set(d.date, { day: d, index: idx });
    });
    return map;
  }, [trip.days]);

  const visibleDays = useMemo(() => {
    if (selectedDayId === 'ALL') return trip.days;
    return trip.days.filter((d) => d.id === selectedDayId);
  }, [trip.days, selectedDayId]);

  const calendarCells = useMemo(() => {
    const { year, month } = calendarMonth;
    const firstDayWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstDayWeekday; i += 1) {
      cells.push(null);
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      cells.push({ day, dateKey: toDateKey(year, month, day) });
    }
    return cells;
  }, [calendarMonth]);

  const moveCalendarMonth = (delta) => {
    setCalendarMonth((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  const switchToCalendar = () => {
    setViewMode('calendar');
    const target =
      (selectedDayId !== 'ALL'
        ? trip.days.find((d) => d.id === selectedDayId)?.date
        : '') ||
      selectedCalDate ||
      trip.startDate ||
      trip.days[0]?.date;
    if (target) focusCalendarOnDate(target);
  };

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
    const img = new Image();
    img.onload = () => {
      const MAX_WIDTH = 900;
      const scale = Math.min(1, MAX_WIDTH / img.width);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      // 고화질 원본을 가벼운 JPEG(약 80~150KB)로 자동 압축
      const compressed = canvas.toDataURL('image/jpeg', 0.72);
      setHeroDraft((prev) => ({ ...prev, coverImage: compressed }));
    };
    img.src = String(reader.result || '');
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

    if (heroDraft.startDate) focusCalendarOnDate(heroDraft.startDate);
    setSelectedDayId('ALL');
    setHeroModalOpen(false);
    showToast(
      generatedDays
        ? `저장 완료! ${generatedDays.length}일 일정이 생성되었습니다.`
        : '여행 정보를 저장했습니다.'
    );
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
    focusCalendarOnDate(rangeDraft.startDate);
    setSelectedDayId('ALL');
    setRangeModalOpen(false);
    showToast(`${generated.length}일 일정이 한 번에 생성되었습니다.`);
  };

  // Day handlers
  const openAddDay = (prefillDate = '') => {
    let nextDate = prefillDate;
    if (!nextDate) {
      const lastDay = trip.days[trip.days.length - 1];
      if (lastDay?.date) {
        const d = new Date(lastDay.date + 'T00:00:00');
        if (!Number.isNaN(d.getTime())) {
          d.setDate(d.getDate() + 1);
          nextDate = toDateKey(d.getFullYear(), d.getMonth(), d.getDate());
        }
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
      updateTrip((prev) => {
        const merged = [...prev.days, newDay].sort((a, b) =>
          (a.date || '9999-99-99').localeCompare(b.date || '9999-99-99')
        );
        return { ...prev, days: merged };
      });
      if (dayDraft.date) setSelectedCalDate(dayDraft.date);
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
  const openAddItem = (dayIdArg) => {
    if (!trip.days.length) {
      openRangeModal();
      return;
    }
    const calDayId =
      viewMode === 'calendar' && selectedCalDate
        ? dayMapByDate.get(selectedCalDate)?.day?.id
        : '';
    const defaultDayId =
      dayIdArg || calDayId || (selectedDayId !== 'ALL' ? selectedDayId : trip.days[0].id);
    setTargetDayId(defaultDayId);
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

  const openEditItem = (dayId, item) => {
    setTargetDayId(dayId);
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
        const filtered = (d.items || []).filter((it) => it.id !== payload.id);
        if (d.id !== targetDayId) return { ...d, items: filtered };
        return { ...d, items: sortItemsByTime([...filtered, payload]) };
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
      days: prev.days.map((d) => ({
        ...d,
        items: (d.items || []).filter((it) => it.id !== editingItemId),
      })),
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

  const renderItemCard = (dayId, item) => {
    const cat = getCategoryMeta(item.type);
    const Icon = cat.icon;
    const isMemoOpen = Boolean(expandedMemos[item.id]);
    const hasMemo = Boolean(item.memo && item.memo.trim());
    return (
      <article
        key={item.id}
        className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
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
            onClick={() => openEditItem(dayId, item)}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 shrink-0"
            aria-label="일정 수정"
          >
            <Edit3 className="w-4 h-4" />
          </button>
        </div>

        <h3 className="text-[15px] font-bold text-slate-900 mt-2 leading-snug">
          {item.placeName}
        </h3>

        {(item.flightNumber || item.bookingCode) && (
          <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
            {item.flightNumber && (
              <span className="px-2 py-0.5 rounded-lg bg-sky-50 text-sky-800 font-medium">
                편명: {item.flightNumber}
              </span>
            )}
            {item.bookingCode && (
              <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 font-mono font-semibold inline-flex items-center gap-1">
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
                <span className={isMemoOpen ? 'font-semibold text-slate-700' : 'truncate'}>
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

        {trip.days.map((day, idx) => (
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
        ))}
      </div>
    );
  }

  const selectedCalEntry = selectedCalDate ? dayMapByDate.get(selectedCalDate) : null;

  return (
    <div className="min-h-[100dvh] bg-slate-100 flex justify-center">
      <div className="w-full max-w-[430px] min-h-[100dvh] bg-slate-50 text-slate-900 relative shadow-md pb-[calc(6rem+env(safe-area-inset-bottom))]">
        <style>{`
          .no-scrollbar::-webkit-scrollbar { display: none; }
          .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
        `}</style>

        {!isOnline && (
          <div className="sticky top-0 z-40 bg-amber-500 text-white text-xs font-semibold px-4 py-1.5 flex items-center justify-center gap-1.5">
            <WifiOff className="w-3.5 h-3.5" />
            오프라인 모드(저장된 일정 표시 중)
          </div>
        )}

        {/* Header */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-100 px-4 pt-[calc(0.6rem+env(safe-area-inset-top))] pb-2.5 flex items-center justify-between gap-2">
          <button
            onClick={() => setTripListOpen(true)}
            className="px-2.5 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold flex items-center gap-1.5 shrink-0"
          >
            <Menu className="w-4 h-4" />
            <span>여행 목록</span>
            <span className="px-1.5 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] leading-none">
              {store.trips.length}
            </span>
          </button>

          <div className="flex items-center gap-1.5">
            <span
              className="inline-flex items-center gap-1 text-[11px] text-slate-500 mr-1"
              title={
                sbStatus === 'connected'
                  ? '실시간 공유 중'
                  : sbStatus === 'error'
                  ? '동기화 확인 필요'
                  : '기기 자동 저장'
              }
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  sbStatus === 'connected'
                    ? 'bg-emerald-500'
                    : sbStatus === 'error'
                    ? 'bg-rose-500'
                    : 'bg-slate-300'
                }`}
              />
            </span>
            <button
              onClick={() => setBackupModalOpen(true)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" />
              백업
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

        {/* Hero Section: Title ABOVE Cover Photo */}
        <section className="px-4 pt-3 pb-2">
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="px-4 pt-3.5 pb-3 flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1 text-center">
  <h1 className="text-lg font-bold text-slate-900 leading-snug break-words">
    {trip.title || '우리의 여행 일정'}
  </h1>
  {trip.subtitle && (
    <p className="text-xs text-slate-500 mt-1 break-keep">{trip.subtitle}</p>
  )}
  {trip.startDate && trip.endDate && (
    <div className="flex justify-center mt-2">
      <p className="inline-flex items-center justify-center gap-1 text-[11px] font-semibold text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full whitespace-nowrap">
        <CalendarRange className="w-3 h-3 shrink-0" />
        <span>
          {trip.startDate} ~ {trip.endDate} ({trip.days.length}일)
        </span>
      </p>
    </div>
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
              className="w-full block h-36 bg-gradient-to-br from-indigo-500 to-violet-500 relative overflow-hidden"
              aria-label="대표 사진 편집"
            >
              {trip.coverImage ? (
                <img
                  src={trip.coverImage}
                  alt="여행 대표 사진"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-white/85 gap-1">
                  <ImageIcon className="w-9 h-9 opacity-75" />
                  <span className="text-xs font-medium">탭해서 대표 사진 넣기</span>
                </div>
              )}
            </button>
          </div>
        </section>

        {/* View Mode Toggle: 날짜별 보기 | 전체 캘린더 */}
        <div className="px-4 pt-2 pb-1">
          <div className="grid grid-cols-2 gap-1 bg-slate-200/70 p-1 rounded-xl">
            <button
              onClick={() => setViewMode('list')}
              className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                viewMode === 'list'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              날짜별 보기
            </button>
            <button
              onClick={switchToCalendar}
              className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                viewMode === 'calendar'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" />
              전체 캘린더
            </button>
          </div>
        </div>

        {/* LIST VIEW */}
        {viewMode === 'list' && (
          <>
            <nav className="sticky top-[52px] z-20 bg-slate-50/95 backdrop-blur px-4 py-2.5 flex items-center gap-2 overflow-x-auto no-scrollbar border-b border-slate-200/70">
              <button
                onClick={() => setSelectedDayId('ALL')}
                className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all ${
                  selectedDayId === 'ALL'
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                전체
              </button>
              {trip.days.map((day, idx) => {
                const active = day.id === selectedDayId;
                return (
                  <button
                    key={day.id}
                    onClick={() => setSelectedDayId(day.id)}
                    className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all border ${
                      active
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    Day {idx + 1}
                    {day.date ? ` - ${formatShortDate(day.date)}` : ''}
                  </button>
                );
              })}
              <button
                onClick={openRangeModal}
                className="shrink-0 px-3 py-2 rounded-xl text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center gap-1"
              >
                <CalendarRange className="w-3.5 h-3.5" />
                기간 설정
              </button>
              <button
                onClick={() => openAddDay()}
                className="shrink-0 px-3 py-2 rounded-xl text-xs font-semibold bg-white text-slate-600 border border-dashed border-slate-300 flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                하루 추가
              </button>
            </nav>

            <main className="px-4 pt-4 space-y-6">
              {trip.days.length === 0 ? (
                <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-7 text-center">
                  <p className="text-sm font-semibold text-slate-700 mb-1">
                    아직 생성된 날짜가 없습니다
                  </p>
                  <p className="text-xs text-slate-400 mb-4">
                    여행 기간을 한 번에 입력하면 모든 날짜가 아래로 쭉 생성됩니다.
                  </p>
                  <button
                    onClick={openRangeModal}
                    className="px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <CalendarRange className="w-4 h-4" />
                    여행 기간 한 번에 넣기
                  </button>
                </div>
              ) : (
                visibleDays.map((day) => {
                  const dayIndex = trip.days.findIndex((d) => d.id === day.id);
                  const items = sortItemsByTime(day.items || []);
                  return (
                    <section key={day.id} className="space-y-2.5">
                      <div className="flex items-center justify-between bg-white px-3.5 py-2.5 rounded-xl border border-slate-200/90">
                        <button
                          onClick={() => openEditDay(day)}
                          className="text-left min-w-0 flex-1"
                        >
                          <div className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                            <span className="text-indigo-600">Day {dayIndex + 1}</span>
                            {day.date && (
                              <span className="text-slate-700">
                                {formatShortDate(day.date)} ({getDayOfWeek(day.date)})
                              </span>
                            )}
                          </div>
                          {day.label && (
                            <p className="text-xs text-slate-500 truncate mt-0.5">{day.label}</p>
                          )}
                        </button>
                        <button
                          onClick={() => openAddItem(day.id)}
                          className="shrink-0 ml-2 px-2.5 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-semibold flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          추가
                        </button>
                      </div>

                      {items.length === 0 ? (
                        <div className="bg-white/70 rounded-2xl border border-dashed border-slate-200 py-5 px-4 text-center text-xs text-slate-400">
                          등록된 일정이 없습니다. 우측 상단 <strong>+ 추가</strong>를 눌러 채워 보세요.
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {items.map((item) => renderItemCard(day.id, item))}
                        </div>
                      )}
                    </section>
                  );
                })
              )}
            </main>
          </>
        )}

        {/* CALENDAR VIEW */}
        {viewMode === 'calendar' && (
          <main className="px-4 pt-3 space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-3.5">
              <div className="flex items-center justify-between mb-3">
                <button
                  onClick={() => moveCalendarMonth(-1)}
                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
                  aria-label="이전 달"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <div className="text-sm font-bold text-slate-900">
                  {calendarMonth.year}년 {calendarMonth.month + 1}월
                </div>
                <button
                  onClick={() => moveCalendarMonth(1)}
                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
                  aria-label="다음 달"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-7 text-center mb-1">
                {WEEKDAYS.map((w, i) => (
                  <div
                    key={w}
                    className={`text-[11px] font-semibold py-1 ${
                      i === 0 ? 'text-rose-500' : i === 6 ? 'text-blue-500' : 'text-slate-400'
                    }`}
                  >
                    {w}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1">
                {calendarCells.map((cell, idx) => {
                  if (!cell) return <div key={`empty-${idx}`} className="h-14" />;
                  const entry = dayMapByDate.get(cell.dateKey);
                  const isSelected = selectedCalDate === cell.dateKey;
                  const weekday = idx % 7;
                  const items = entry ? entry.day.items || [] : [];
                  const uniqueTypes = [...new Set(items.map((it) => it.type))].slice(0, 3);

                  return (
                    <button
                      key={cell.dateKey}
                      onClick={() => setSelectedCalDate(cell.dateKey)}
                      className={`h-14 rounded-xl flex flex-col items-center justify-start pt-1.5 px-0.5 transition-all border ${
                        isSelected
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                          : entry
                          ? 'bg-indigo-50/80 text-slate-900 border-indigo-200'
                          : 'bg-white text-slate-600 border-transparent hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className={`text-xs font-bold leading-none ${
                          isSelected
                            ? 'text-white'
                            : weekday === 0
                            ? 'text-rose-500'
                            : weekday === 6
                            ? 'text-blue-600'
                            : 'text-slate-800'
                        }`}
                      >
                        {cell.day}
                      </span>
                      {entry && (
                        <span
                          className={`text-[9px] font-bold mt-0.5 leading-none ${
                            isSelected ? 'text-indigo-100' : 'text-indigo-600'
                          }`}
                        >
                          D{entry.index + 1}
                        </span>
                      )}
                      {uniqueTypes.length > 0 && (
                        <div className="flex items-center gap-0.5 mt-1">
                          {uniqueTypes.map((t) => (
                            <span
                              key={t}
                              className={`w-1.5 h-1.5 rounded-full ${
                                isSelected ? 'bg-white' : getCategoryMeta(t).dotClass
                              }`}
                            />
                          ))}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
                {CATEGORIES.slice(0, 4).map((cat) => (
                  <span
                    key={cat.id}
                    className="inline-flex items-center gap-1 text-[10px] text-slate-500"
                  >
                    <span className={`w-2 h-2 rounded-full ${cat.dotClass}`} />
                    {cat.label}
                  </span>
                ))}
              </div>
            </div>

            {selectedCalDate && (
              <section className="space-y-2.5">
                {selectedCalEntry ? (
                  <>
                    <div className="flex items-center justify-between bg-white px-3.5 py-2.5 rounded-xl border border-slate-200/90">
                      <button
                        onClick={() => openEditDay(selectedCalEntry.day)}
                        className="text-left min-w-0 flex-1"
                      >
                        <div className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                          <span className="text-indigo-600">
                            Day {selectedCalEntry.index + 1}
                          </span>
                          <span>
                            {formatShortDate(selectedCalDate)} ({getDayOfWeek(selectedCalDate)})
                          </span>
                        </div>
                        {selectedCalEntry.day.label && (
                          <p className="text-xs text-slate-500 truncate mt-0.5">
                            {selectedCalEntry.day.label}
                          </p>
                        )}
                      </button>
                      <button
                        onClick={() => openAddItem(selectedCalEntry.day.id)}
                        className="shrink-0 ml-2 px-2.5 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-semibold flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        추가
                      </button>
                    </div>

                    {(selectedCalEntry.day.items || []).length === 0 ? (
                      <div className="bg-white/70 rounded-2xl border border-dashed border-slate-200 py-5 px-4 text-center text-xs text-slate-400">
                        이 날짜에 등록된 일정이 없습니다.
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {sortItemsByTime(selectedCalEntry.day.items || []).map((item) =>
                          renderItemCard(selectedCalEntry.day.id, item)
                        )}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-5 text-center">
                    <p className="text-xs font-semibold text-slate-700 mb-1">
                      {formatShortDate(selectedCalDate)} ({getDayOfWeek(selectedCalDate)})
                    </p>
                    <p className="text-xs text-slate-400 mb-3">
                      아직 여행 일정에 포함되지 않은 날짜입니다.
                    </p>
                    <button
                      onClick={() => openAddDay(selectedCalDate)}
                      className="px-3.5 py-2 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      이 날짜를 일정에 추가하기
                    </button>
                  </div>
                )}
              </section>
            )}
          </main>
        )}

        {/* Fixed Bottom Floating Add Button */}
        <div className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 w-full max-w-[430px] px-4 z-20 pointer-events-none">
          <button
            onClick={() => openAddItem()}
            className="pointer-events-auto ml-auto flex items-center gap-1.5 px-5 py-3.5 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-lg shadow-indigo-600/30 active:scale-95 transition-transform"
          >
            <Plus className="w-5 h-5" />
            일정 추가
          </button>
        </div>

        {/* Toast */}
        {toast && (
          <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white text-xs font-medium px-4 py-2 rounded-full shadow-lg flex items-center gap-1.5 whitespace-nowrap">
            <Check className="w-3.5 h-3.5 text-emerald-400" />
            {toast}
          </div>
        )}

        {/* Trip List Menu Modal / Sheet */}
        {tripListOpen && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center">
            <div className="bg-white w-full max-w-[430px] rounded-t-3xl sm:rounded-3xl p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] max-h-[88dvh] flex flex-col">
              <div className="flex items-center justify-between mb-3 shrink-0">
                <h2 className="text-base font-bold flex items-center gap-2">
                  <Compass className="w-5 h-5 text-indigo-600" />
                  내 여행 목록 ({store.trips.length})
                </h2>
                <button
                  onClick={() => setTripListOpen(false)}
                  className="p-1 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <button
                onClick={openCreateTripModal}
                className="w-full py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm flex items-center justify-center gap-1.5 mb-3 shrink-0"
              >
                <Plus className="w-4 h-4" />
                새 여행 추가하기
              </button>

              <div className="space-y-2.5 overflow-y-auto pr-0.5">
                {store.trips.map((t) => {
                  const isActive = t.id === store.activeTripId;
                  const itemCount = countTripItems(t);
                  return (
                    <div
                      key={t.id}
                      onClick={() => selectTrip(t.id)}
                      className={`p-3 rounded-2xl border flex items-center gap-3 cursor-pointer transition-all ${
                        isActive
                          ? 'bg-indigo-50/80 border-indigo-400 shadow-sm'
                          : 'bg-slate-50 border-slate-200 hover:border-indigo-200'
                      }`}
                    >
                      <div className="w-14 h-14 rounded-xl overflow-hidden bg-gradient-to-br from-indigo-500 to-violet-500 shrink-0 flex items-center justify-center">
                        {t.coverImage ? (
                          <img
                            src={t.coverImage}
                            alt={t.title}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Plane className="w-6 h-6 text-white/90" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <h3 className="text-sm font-bold text-slate-900 truncate">
                            {t.title || '제목 없는 여행'}
                          </h3>
                          {isActive && (
                            <span className="shrink-0 px-1.5 py-0.5 rounded-full bg-indigo-600 text-white text-[9px] font-bold">
                              선택됨
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                          {t.startDate && t.endDate
                            ? `${t.startDate} ~ ${t.endDate}`
                            : '여행 기간 미설정'}
                        </p>
                        <p className="text-[11px] text-indigo-600 font-semibold mt-0.5">
                          {t.days.length}일 · 일정 {itemCount}개
                        </p>
                      </div>
                      {store.trips.length > 1 && (
                        <button
                          onClick={(e) => deleteTripById(t.id, e)}
                          className="p-2 rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-600 shrink-0"
                          aria-label="여행 삭제"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* New Trip Modal */}
        {newTripModalOpen && (
          <div className="fixed inset-0 z-[60] bg-black/50 flex items-end sm:items-center justify-center">
            <div className="bg-white w-full max-w-[430px] rounded-t-3xl sm:rounded-3xl p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold">새 여행 추가</h2>
                <button
                  onClick={() => setNewTripModalOpen(false)}
                  className="p-1 text-slate-400"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    여행 제목
                  </label>
                  <input
                    value={newTripDraft.title}
                    onChange={(e) =>
                      setNewTripDraft((p) => ({ ...p, title: e.target.value }))
                    }
                    placeholder="예: 오사카 3박 4일 먹방 여행"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    간단한 메모 / 부제 (선택)
                  </label>
                  <input
                    value={newTripDraft.subtitle}
                    onChange={(e) =>
                      setNewTripDraft((p) => ({ ...p, subtitle: e.target.value }))
                    }
                    placeholder="예: 벚꽃 시즌 기념 여행"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div className="bg-indigo-50/70 border border-indigo-100 rounded-2xl p-3">
                  <p className="text-xs font-semibold text-indigo-700 mb-2 flex items-center gap-1">
                    <CalendarRange className="w-3.5 h-3.5" />
                    여행 기간 (입력 시 날짜 자동 생성)
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">출발일</label>
                      <input
                        type="date"
                        value={newTripDraft.startDate}
                        onChange={(e) =>
                          setNewTripDraft((p) => ({ ...p, startDate: e.target.value }))
                        }
                        className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">도착일</label>
                      <input
                        type="date"
                        value={newTripDraft.endDate}
                        onChange={(e) =>
                          setNewTripDraft((p) => ({ ...p, endDate: e.target.value }))
                        }
                        className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                      />
                    </div>
                  </div>
                </div>
                <button
                  onClick={createNewTrip}
                  className="w-full py-3 rounded-xl bg-indigo-600 text-white font-bold text-sm mt-1"
                >
                  여행 생성하고 이동하기
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Hero Edit Modal */}
        {heroModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center">
            <div className="bg-white w-full max-w-[430px] rounded-t-3xl sm:rounded-3xl p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] max-h-[90dvh] overflow-y-auto">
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
                    여행 기간 (날짜별 일정 자동 생성)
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
                        onChange={(e) =>
                          setHeroDraft((p) => ({ ...p, endDate: e.target.value }))
                        }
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
                        제거
                      </button>
                    )}
                  </div>
                  <input
                    value={heroDraft.coverImage}
                    onChange={(e) =>
                      setHeroDraft((p) => ({ ...p, coverImage: e.target.value }))
                    }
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
            <div className="bg-white w-full max-w-[430px] rounded-t-3xl sm:rounded-3xl p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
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
                출발일과 도착일을 선택하면 Day 1부터 마지막 날까지 한 번에 생성됩니다. 기존 날짜의 일정은 그대로 유지됩니다.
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
                    onChange={(e) =>
                      setRangeDraft((p) => ({ ...p, endDate: e.target.value }))
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>
              <button
                onClick={applyDateRange}
                className="w-full py-3 rounded-xl bg-indigo-600 text-white font-bold text-sm"
              >
                날짜별 일정 한 번에 생성하기
              </button>
            </div>
          </div>
        )}

        {/* Day Add/Edit Modal */}
        {dayModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center">
            <div className="bg-white w-full max-w-[430px] rounded-t-3xl sm:rounded-3xl p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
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
                    하루 테마/제목 (선택)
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
            <div className="bg-white w-full max-w-[430px] rounded-t-3xl sm:rounded-3xl p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] max-h-[92dvh] overflow-y-auto">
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
                  <label className="block text-xs font-semibold text-slate-600 mb-1">날짜 선택</label>
                  <select
                    value={targetDayId}
                    onChange={(e) => setTargetDayId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    {trip.days.map((d, i) => (
                      <option key={d.id} value={d.id}>
                        Day {i + 1} {d.date ? `(${formatShortDate(d.date)})` : ''}{' '}
                        {d.label ? `- ${d.label}` : ''}
                      </option>
                    ))}
                  </select>
                </div>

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
                        onChange={(e) =>
                          setItemDraft((p) => ({ ...p, startTime: e.target.value }))
                        }
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">도착 시간</label>
                      <input
                        type="time"
                        value={itemDraft.endTime}
                        onChange={(e) =>
                          setItemDraft((p) => ({ ...p, endTime: e.target.value }))
                        }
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
                      onChange={(e) =>
                        setItemDraft((p) => ({ ...p, placeName: e.target.value }))
                      }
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
                      검색
                    </a>
                  </div>
                </div>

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
                    onChange={(e) =>
                      setItemDraft((p) => ({ ...p, bookingCode: e.target.value }))
                    }
                    placeholder="예: ABC12345"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono"
                  />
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
                    메모 (예약 확인 번호, 준비물, 동선 팁 등)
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
            <div className="bg-white w-full max-w-[430px] rounded-t-3xl sm:rounded-3xl p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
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
                    <div className="text-xs text-slate-500">현재 여행 일정을 보기 좋게 저장합니다</div>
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
            <div className="bg-white w-full max-w-[430px] rounded-t-3xl sm:rounded-3xl p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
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
                비워 두면 기기 내부(localStorage)에만 자동 저장됩니다. 두 사람이 같은 정보를 입력하면 모든 여행 목록이 실시간으로 동기화됩니다.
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
                  placeholder="공유 그룹 ID (예: couple-trips)"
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
    </div>
  );
}
