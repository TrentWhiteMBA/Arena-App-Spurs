import React, { useState, useRef, useEffect } from 'react';
import {
  Calendar as CalendarIcon, CheckCircle2, AlertOctagon,
  Plus, ChevronLeft, ChevronRight, Users, X,
  UserPlus, UploadCloud, Volume2, VolumeX, Sparkles,
  ArrowRight, RotateCcw, Home, CalendarCheck,
  BookmarkPlus, Edit3, Strikethrough, Sofa, Wrench, Activity,
  Send, Trophy, Search, ShieldCheck, Lock, Unlock, Clock, PhoneOff, Bell,
  Layers, Music, Disc, Phone, LogOut, Radio, Headphones, UserCheck, ExternalLink,
  SkipBack, SkipForward
} from 'lucide-react';
import {
  mountVaultTriggerScene,
  mountTrophyRevealScene,
  mountStrikeHoopScene,
} from './three/spursThreeEngines';
import { SpursTransitionSplash } from './components/SpursTransitionSplash';
import { SpursCrestLogo } from './components/SpursCrestLogo';
import fiestaArenaBackdropImg from './assets/images/fiesta_arena_backdrop_1797133402088.jpg';

// --- TYPES (FIRESTORE-READY DOCUMENT SCHEMAS) ---
type ArenaLevel = 'EVENT LEVEL' | 'CHARTER' | 'PLAZA' | 'TERRACE' | 'BALCONY' | 'HOT SHEET';
type DeptOwner = 'ARENA OPS' | 'GREG / FURNITURE';
type CheckInShift = 'AM' | 'MID' | 'EVENT';
type ShiftBlock = CheckInShift | 'OFF' | 'CALL-IN';
type ScheduleWeekStatus = 'WEEK 1: FINAL SCHEDULE' | 'WEEK 2: DRAFT SCHEDULE';
type ArenaThemeMode = 'SPURS_SILVER' | 'FIESTA_CLASSIC';

export interface TrackItem {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  url: string;
  notes: number[];
  tempo: number;
}

export interface ChannelItem {
  id: string;
  name: string;
  kind: 'PODCAST' | 'RADIO';
  info: string;
  url: string;
}

export interface SeasonGameSpec {
  key: string;
  dateLabel: string;
  monthLabel: string;
  matchup: string;
  time: string;
  venue: string;
  isHome: boolean;
  status: 'FINAL' | 'UPCOMING';
  result?: string;
  weekMode: 'WEEK 1: FINAL' | 'WEEK 2: DRAFT';
}

export interface TaskItem {
  id: string;
  level: ArenaLevel;
  text: string;
  assignedTo: string | null;
  assignedShift?: ShiftBlock;
  targetShiftBlock?: CheckInShift;
  status: 'open' | 'claimed' | 'completed' | 'missed' | 'cancelled';
  time: string;
  dept: DeptOwner;
  roomTag?: string;
  modNote?: string;
}

export interface PresetTemplate {
  id: string;
  title: string;
  category: 'GAMEDAY / BOWL' | 'STAR & LOCKER ROOMS' | 'FAN ZONE & BALCONY' | 'ADA & CONCERT';
  level: ArenaLevel;
  dept: DeptOwner;
  roomTag?: string;
  defaultTargetShift?: CheckInShift;
  items: { text: string; dept: DeptOwner; cancelled?: boolean }[];
}

export interface CrewMember {
  id: string;
  name: string;
  role: 'LEAD' | 'CREW' | 'RIGGER' | 'TECH' | 'MANAGEMENT';
  category: 'LEADS' | 'CREW' | 'SPECIALTY';
  shift: ShiftBlock;
  callTime: string;
  phone?: string;
  isOnFloor: boolean;
  checkedOutAt?: string;
  isCallInOut?: boolean;
  callInReason?: string;
  replacedBy?: string;
}

export interface DateScheduleAssignment {
  shift: ShiftBlock;
  callTime: string;
  isCallInOut?: boolean;
  callInReason?: string;
  replacedBy?: string;
}

export interface CalendarEvent {
  id: string;
  dateKey: string;
  title: string;
  opponent?: string;
  config: 'CLASSIC COURT' | 'CUP COURT' | 'CONCERT' | 'EXPO' | 'RENTAL COURT' | 'OFF';
  isHome: boolean;
  time: string;
  resultOrTime: string;
  venue?: string;
  dateLabel?: string;
  monthLabel?: string;
  gameStatus?: 'FINAL' | 'UPCOMING';
  leads: string;
  tasks: TaskItem[];
}

export interface AuditEntry {
  id: string;
  operator: string;
  shift: ShiftBlock;
  action: string;
  target: string;
  timestamp: string;
}

export interface FloorMessage {
  id: string;
  sender: string;
  role: string;
  shift: ShiftBlock;
  text: string;
  timestamp: string;
  isLead?: boolean;
}

export interface AssignmentNotification {
  id: string;
  targetUserId?: string;
  targetShift?: CheckInShift;
  targetLabel: string;
  assignedBy: string;
  taskId: string;
  taskText: string;
  level: ArenaLevel;
  roomTag?: string;
  timestamp: string;
  readByUserIds: string[];
  dingPlayedForUserIds: string[];
}

const STORAGE_KEYS = {
  ROSTER: 'spurs_ops_roster_v3',
  EVENTS: 'spurs_ops_events_v3',
  PRESETS: 'spurs_ops_presets_v2',
  AUDIT: 'spurs_ops_audit_v2',
  COMMS: 'spurs_ops_comms_v2',
  WEEK_STATUS: 'spurs_ops_week_status_v2',
  SHIFT_OVERRIDES: 'spurs_ops_shift_overrides_v1',
  NOTIFS: 'spurs_ops_notifs_v1',
};

const TRACKS: TrackItem[] = [
  { id: 'space-jam', title: 'Space Jam Theme Song', subtitle: "Quad City DJ's • Welcome Anthem", badge: 'WELCOME', url: 'https://youtu.be/J9FImc2LOr8?is=VdSCZorWnjv6qCAf', notes: [130.81, 155.56, 174.61, 196.0, 233.08, 196.0], tempo: 240 },
  { id: 'fly', title: 'I Believe I Can Fly', subtitle: 'R. Kelly • Arena Anthem', badge: 'ANTHEM', url: 'https://youtu.be/kFN3l2NuoE0?is=fZqB2i3GZudKrYon', notes: [146.83, 185.0, 220.0, 293.66, 246.94, 220.0], tempo: 310 },
  { id: 'mix-clean', title: 'Basketball Pregame Warm up Mix (Clean)', subtitle: 'Coach Burger Direct', badge: 'WARMUP', url: 'https://youtu.be/3m48Hm_cCoQ?is=rtBwUky52x92iepD', notes: [110, 130.81, 146.83, 164.81, 146.83, 130.81], tempo: 250 },
  { id: 'mix-2026', title: 'BASKETBALL PREGAME MIX 2026 | Ultimate Hype Warm Up Mix', subtitle: 'DJ Swiff', badge: 'HYPE', url: 'https://youtu.be/r4lBzuqA6vM?is=IBRUU34oCzCWpqku', notes: [146.83, 174.61, 196.0, 220.0, 261.63, 220.0], tempo: 220 },
  { id: 'playlist', title: 'Arena Hoops Playlist', subtitle: 'PL381A133A81E98884', badge: 'PLAYLIST', url: 'https://youtube.com/playlist?list=PL381A133A81E98884&si=UhnOLwArhRVVYvOh', notes: [123.47, 146.83, 164.81, 196.0, 220.0, 164.81], tempo: 245 }
];

const CHANNELS: ChannelItem[] = [
  { id: 'c1', name: "GIL'S ARENA", kind: 'PODCAST', info: 'NBA Locker Room Show', url: 'https://www.youtube.com/@GilsArena' },
  { id: 'c2', name: 'THE BAJA', kind: 'PODCAST', info: 'Sports & Culture', url: 'https://www.youtube.com/results?search_query=The+Baja+Podcast' },
  { id: 'c3', name: 'ESPN', kind: 'RADIO', info: 'Live Sports Wire', url: 'https://www.espn.com/radio/' },
  { id: 'c4', name: 'STEPHEN A. SMITH', kind: 'PODCAST', info: 'Sports Debate', url: 'https://www.youtube.com/@stephenasmith' },
  { id: 'c5', name: '520 PODCAST', kind: 'PODCAST', info: 'Hoops & Crew Talk', url: 'https://www.youtube.com/@club520podcast' },
  { id: 'c6', name: 'THE TRUTH HURTS', kind: 'PODCAST', info: 'Candid Breakdowns', url: 'https://www.youtube.com/results?search_query=The+Truth+Hurts+NBA+Podcast' },
  { id: 'c7', name: "RICHARD JEFFERSON'S PODCAST", kind: 'PODCAST', info: 'Championship View', url: 'https://www.youtube.com/@RoadTrippinShow' },
  { id: 'c8', name: 'SAN ANTONIO SPORTS RADIO', kind: 'RADIO', info: 'Spurs & SA Talk', url: 'https://www.iheart.com/live/ticket-760-sa-3897/' }
];

function getTrackEmbedUrl(track: TrackItem): string {
  const originParam =
    typeof window !== 'undefined' && window.location?.origin
      ? `&origin=${encodeURIComponent(window.location.origin)}`
      : '';
  const baseParams = `autoplay=1&enablejsapi=1&playsinline=1&rel=0${originParam}`;
  if (track.url.includes('playlist?list=')) {
    const listId = track.url.split('list=')[1]?.split('&')[0] || 'PL381A133A81E98884';
    return `https://www.youtube.com/embed/videoseries?list=${listId}&${baseParams}`;
  }
  const videoId = track.url.includes('youtu.be/')
    ? track.url.split('youtu.be/')[1]?.split('?')[0]
    : track.url.split('v=')[1]?.split('&')[0] || 'J9FImc2LOr8';
  return `https://www.youtube.com/embed/${videoId}?${baseParams}&loop=1&playlist=${videoId}`;
}

function createSilentWavDataUri(): string {
  if (typeof window === 'undefined') return '';
  const sampleCount = 8000;
  const headerSize = 44;
  const totalSize = headerSize + sampleCount;
  const bytes = new Uint8Array(totalSize);
  const view = new DataView(bytes.buffer);
  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) bytes[offset + i] = s.charCodeAt(i);
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, totalSize - 8, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 8000, true);
  view.setUint32(28, 8000, true);
  view.setUint16(32, 1, true);
  view.setUint16(34, 8, true);
  writeStr(36, 'data');
  view.setUint32(40, sampleCount, true);
  bytes.fill(128, headerSize);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return `data:audio/wav;base64,${window.btoa(bin)}`;
}

const SEASON_GAMES: SeasonGameSpec[] = [
  { key: '2026-10-20', dateLabel: 'TUE, OCT 20', monthLabel: 'OCT 2026', matchup: 'SPURS VS. OKLAHOMA CITY THUNDER', time: '8:30 PM CT', venue: 'Frost Bank Center', isHome: true, status: 'FINAL', result: 'L 104–116', weekMode: 'WEEK 1: FINAL' },
  { key: '2026-10-23', dateLabel: 'FRI, OCT 23', monthLabel: 'OCT 2026', matchup: 'SPURS VS. HOUSTON ROCKETS', time: '8:30 PM CT', venue: 'Moody Center (Austin)', isHome: true, status: 'FINAL', result: 'L 110–114', weekMode: 'WEEK 1: FINAL' },
  { key: '2026-10-24', dateLabel: 'SAT, OCT 24', monthLabel: 'OCT 2026', matchup: 'SPURS @ DALLAS MAVERICKS', time: '7:00 PM CT', venue: 'American Airlines Center', isHome: false, status: 'FINAL', result: 'W 122–106', weekMode: 'WEEK 1: FINAL' },
  { key: '2026-10-27', dateLabel: 'TUE, OCT 27', monthLabel: 'OCT 2026', matchup: 'SPURS VS. SACRAMENTO KINGS', time: '7:00 PM CT', venue: 'Frost Bank Center', isHome: true, status: 'FINAL', result: 'W 130–103', weekMode: 'WEEK 1: FINAL' },
  { key: '2026-10-28', dateLabel: 'WED, OCT 28', monthLabel: 'OCT 2026', matchup: 'SPURS @ UTAH JAZZ', time: '8:00 PM CT', venue: 'Delta Center', isHome: false, status: 'FINAL', result: 'W 117–111 (OT)', weekMode: 'WEEK 1: FINAL' },
  { key: '2026-10-31', dateLabel: 'SAT, OCT 31', monthLabel: 'OCT 2026', matchup: 'SPURS VS. MINNESOTA TIMBERWOLVES', time: '7:00 PM CT', venue: 'Frost Bank Center', isHome: true, status: 'FINAL', result: 'W 121–111', weekMode: 'WEEK 1: FINAL' },
  { key: '2026-11-02', dateLabel: 'MON, NOV 2', monthLabel: 'NOV 2026', matchup: 'SPURS VS. UTAH JAZZ', time: '7:30 PM CT', venue: 'Frost Bank Center', isHome: true, status: 'FINAL', result: 'W 119–97', weekMode: 'WEEK 1: FINAL' },
  { key: '2026-11-04', dateLabel: 'WED, NOV 4', monthLabel: 'NOV 2026', matchup: 'SPURS VS. DALLAS MAVERICKS', time: '8:30 PM CT', venue: 'Frost Bank Center', isHome: true, status: 'FINAL', result: 'W 112–111', weekMode: 'WEEK 1: FINAL' },
  { key: '2026-11-06', dateLabel: 'FRI, NOV 6', monthLabel: 'NOV 2026', matchup: 'SPURS @ SACRAMENTO KINGS (NBA CUP)', time: '9:00 PM CT', venue: 'Golden 1 Center', isHome: false, status: 'FINAL', result: 'W 124–109', weekMode: 'WEEK 1: FINAL' },
  { key: '2026-11-07', dateLabel: 'SAT, NOV 7', monthLabel: 'NOV 2026', matchup: 'SPURS @ PORTLAND TRAIL BLAZERS', time: '9:00 PM CT', venue: 'Moda Center', isHome: false, status: 'FINAL', result: 'W 125–103', weekMode: 'WEEK 1: FINAL' },
  { key: '2026-11-09', dateLabel: 'MON, NOV 9', monthLabel: 'NOV 2026', matchup: 'SPURS @ PHOENIX SUNS', time: '8:00 PM CT', venue: 'Mortgage Matchup Center', isHome: false, status: 'FINAL', result: 'W 122–96', weekMode: 'WEEK 1: FINAL' },
  { key: '2026-11-11', dateLabel: 'WED, NOV 11', monthLabel: 'NOV 2026', matchup: 'SPURS @ CHICAGO BULLS', time: '7:00 PM CT', venue: 'United Center', isHome: false, status: 'FINAL', result: 'W 124–119', weekMode: 'WEEK 1: FINAL' },
  { key: '2026-11-13', dateLabel: 'FRI, NOV 13', monthLabel: 'NOV 2026', matchup: 'SPURS VS. GOLDEN STATE WARRIORS (NBA CUP)', time: '8:30 PM CT', venue: 'Frost Bank Center', isHome: true, status: 'FINAL', result: 'W 123–85', weekMode: 'WEEK 1: FINAL' },
  { key: '2026-11-15', dateLabel: 'SUN, NOV 15', monthLabel: 'NOV 2026', matchup: 'SPURS @ UTAH JAZZ', time: '4:00 PM CT', venue: 'Delta Center', isHome: false, status: 'FINAL', result: 'W 110–102', weekMode: 'WEEK 1: FINAL' },
  { key: '2026-11-17', dateLabel: 'TUE, NOV 17', monthLabel: 'NOV 2026', matchup: 'SPURS VS. DETROIT PISTONS', time: '7:00 PM CT', venue: 'Frost Bank Center', isHome: true, status: 'FINAL', result: 'L 93–105', weekMode: 'WEEK 1: FINAL' },
  { key: '2026-11-19', dateLabel: 'THU, NOV 19', monthLabel: 'NOV 2026', matchup: 'SPURS VS. LA CLIPPERS', time: '7:00 PM CT', venue: 'Frost Bank Center', isHome: true, status: 'FINAL', result: 'W 124–112', weekMode: 'WEEK 1: FINAL' },
  { key: '2026-11-21', dateLabel: 'SAT, NOV 21', monthLabel: 'NOV 2026', matchup: 'SPURS VS. NEW ORLEANS PELICANS', time: '7:00 PM CT', venue: 'Frost Bank Center', isHome: true, status: 'FINAL', result: 'W 114–91', weekMode: 'WEEK 1: FINAL' },
  { key: '2026-11-23', dateLabel: 'MON, NOV 23', monthLabel: 'NOV 2026', matchup: 'SPURS @ SACRAMENTO KINGS', time: '9:00 PM CT', venue: 'Golden 1 Center', isHome: false, status: 'FINAL', result: 'W 123–107', weekMode: 'WEEK 1: FINAL' },
  { key: '2026-11-25', dateLabel: 'WED, NOV 25', monthLabel: 'NOV 2026', matchup: 'SPURS @ PORTLAND TRAIL BLAZERS (NBA CUP)', time: '9:00 PM CT', venue: 'Moda Center', isHome: false, status: 'FINAL', result: 'L 111–116', weekMode: 'WEEK 1: FINAL' },
  { key: '2026-11-27', dateLabel: 'FRI, NOV 27', monthLabel: 'NOV 2026', matchup: 'SPURS VS. LOS ANGELES LAKERS (NBA CUP)', time: '8:30 PM CT', venue: 'Frost Bank Center', isHome: true, status: 'FINAL', result: 'W 99–96', weekMode: 'WEEK 1: FINAL' },
  { key: '2026-11-29', dateLabel: 'SUN, NOV 29', monthLabel: 'NOV 2026', matchup: 'SPURS VS. BOSTON CELTICS', time: '3:00 PM CT', venue: 'Frost Bank Center', isHome: true, status: 'FINAL', result: 'W 126–105', weekMode: 'WEEK 1: FINAL' },
  { key: '2026-11-30', dateLabel: 'MON, NOV 30', monthLabel: 'NOV 2026', matchup: 'SPURS @ MILWAUKEE BUCKS', time: '7:00 PM CT', venue: 'Fiserv Forum', isHome: false, status: 'FINAL', result: 'L 125–132', weekMode: 'WEEK 1: FINAL' },
  { key: '2026-12-02', dateLabel: 'WED, DEC 2', monthLabel: 'DEC 2026', matchup: 'SPURS VS. TORONTO RAPTORS', time: '7:00 PM CT', venue: 'Frost Bank Center', isHome: true, status: 'FINAL', result: 'W 120–109', weekMode: 'WEEK 1: FINAL' },
  { key: '2026-12-04', dateLabel: 'FRI, DEC 4', monthLabel: 'DEC 2026', matchup: 'SPURS @ DALLAS MAVERICKS (NBA CUP QF)', time: '8:30 PM CT', venue: 'American Airlines Center', isHome: false, status: 'FINAL', result: 'W 129–122', weekMode: 'WEEK 1: FINAL' },
  { key: '2026-12-08', dateLabel: 'TUE, DEC 8', monthLabel: 'DEC 2026', matchup: 'SPURS @ MEMPHIS GRIZZLIES (NBA CUP SF)', time: '8:30 PM CT', venue: 'FedExForum', isHome: false, status: 'FINAL', result: 'W 109–91', weekMode: 'WEEK 1: FINAL' },
  { key: '2026-12-11', dateLabel: 'FRI, DEC 11', monthLabel: 'DEC 2026', matchup: 'SPURS VS. BOSTON CELTICS (NBA CUP FINAL)', time: '7:00 PM CT', venue: 'Hinkle Fieldhouse', isHome: false, status: 'FINAL', result: 'L 84–94', weekMode: 'WEEK 1: FINAL' },
  { key: '2026-12-13', dateLabel: 'SUN, DEC 13', monthLabel: 'DEC 2026', matchup: 'SPURS VS. LA CLIPPERS', time: '6:00 PM CT', venue: 'Frost Bank Center', isHome: true, status: 'UPCOMING', weekMode: 'WEEK 1: FINAL' },
  { key: '2026-12-15', dateLabel: 'TUE, DEC 15', monthLabel: 'DEC 2026', matchup: 'SPURS @ CLEVELAND CAVALIERS', time: '7:00 PM CT', venue: 'Rocket Arena', isHome: false, status: 'UPCOMING', weekMode: 'WEEK 1: FINAL' },
  { key: '2026-12-16', dateLabel: 'WED, DEC 16', monthLabel: 'DEC 2026', matchup: 'SPURS @ TORONTO RAPTORS', time: '6:30 PM CT', venue: 'Scotiabank Arena', isHome: false, status: 'UPCOMING', weekMode: 'WEEK 1: FINAL' },
  { key: '2026-12-18', dateLabel: 'FRI, DEC 18', monthLabel: 'DEC 2026', matchup: 'SPURS VS. CHICAGO BULLS', time: '7:00 PM CT', venue: 'Frost Bank Center', isHome: true, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2026-12-20', dateLabel: 'SUN, DEC 20', monthLabel: 'DEC 2026', matchup: 'SPURS @ NEW ORLEANS PELICANS', time: '6:00 PM CT', venue: 'Smoothie King Center', isHome: false, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2026-12-21', dateLabel: 'MON, DEC 21', monthLabel: 'DEC 2026', matchup: 'SPURS VS. MILWAUKEE BUCKS', time: '7:00 PM CT', venue: 'Frost Bank Center', isHome: true, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2026-12-23', dateLabel: 'WED, DEC 23', monthLabel: 'DEC 2026', matchup: 'SPURS @ BROOKLYN NETS', time: '6:30 PM CT', venue: 'Barclays Center', isHome: false, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2026-12-25', dateLabel: 'FRI, DEC 25', monthLabel: 'DEC 2026', matchup: 'SPURS @ NEW YORK KNICKS', time: '11:00 AM CT', venue: 'Madison Square Garden', isHome: false, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2026-12-27', dateLabel: 'SUN, DEC 27', monthLabel: 'DEC 2026', matchup: 'SPURS VS. ATLANTA HAWKS', time: '6:00 PM CT', venue: 'Frost Bank Center', isHome: true, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2026-12-29', dateLabel: 'TUE, DEC 29', monthLabel: 'DEC 2026', matchup: 'SPURS @ MEMPHIS GRIZZLIES', time: '7:00 PM CT', venue: 'FedExForum', isHome: false, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2026-12-31', dateLabel: 'THU, DEC 31', monthLabel: 'DEC 2026', matchup: 'SPURS @ CHARLOTTE HORNETS', time: '12:00 PM CT', venue: 'Spectrum Center', isHome: false, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2027-01-01', dateLabel: 'FRI, JAN 1', monthLabel: 'JAN 2027', matchup: 'SPURS @ WASHINGTON WIZARDS', time: '4:00 PM CT', venue: 'Capital One Arena', isHome: false, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2027-01-03', dateLabel: 'SUN, JAN 3', monthLabel: 'JAN 2027', matchup: 'SPURS @ MINNESOTA TIMBERWOLVES', time: '6:00 PM CT', venue: 'Target Center', isHome: false, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2027-01-06', dateLabel: 'WED, JAN 6', monthLabel: 'JAN 2027', matchup: 'SPURS VS. INDIANA PACERS', time: '7:00 PM CT', venue: 'Frost Bank Center', isHome: true, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2027-01-08', dateLabel: 'FRI, JAN 8', monthLabel: 'JAN 2027', matchup: 'SPURS VS. MEMPHIS GRIZZLIES', time: '7:00 PM CT', venue: 'Frost Bank Center', isHome: true, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2027-01-10', dateLabel: 'SUN, JAN 10', monthLabel: 'JAN 2027', matchup: 'SPURS @ ATLANTA HAWKS', time: '2:00 PM CT', venue: 'State Farm Arena', isHome: false, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2027-01-14', dateLabel: 'THU, JAN 14', monthLabel: 'JAN 2027', matchup: 'SPURS VS. NEW ORLEANS PELICANS (PARIS)', time: '1:00 PM CT', venue: 'Accor Arena (Paris)', isHome: true, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2027-01-17', dateLabel: 'SUN, JAN 17', monthLabel: 'JAN 2027', matchup: 'SPURS @ NEW ORLEANS PELICANS (MANCHESTER)', time: '9:30 AM CT', venue: 'Co-op Live (Manchester)', isHome: false, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2027-01-20', dateLabel: 'WED, JAN 20', monthLabel: 'JAN 2027', matchup: 'SPURS VS. MIAMI HEAT', time: '8:30 PM CT', venue: 'Frost Bank Center', isHome: true, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2027-01-22', dateLabel: 'FRI, JAN 22', monthLabel: 'JAN 2027', matchup: 'SPURS VS. MINNESOTA TIMBERWOLVES', time: '8:30 PM CT', venue: 'Frost Bank Center', isHome: true, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2027-01-24', dateLabel: 'SUN, JAN 24', monthLabel: 'JAN 2027', matchup: 'SPURS VS. PORTLAND TRAIL BLAZERS', time: '2:30 PM CT', venue: 'Frost Bank Center', isHome: true, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2027-01-26', dateLabel: 'TUE, JAN 26', monthLabel: 'JAN 2027', matchup: 'SPURS VS. HOUSTON ROCKETS', time: '7:00 PM CT', venue: 'Frost Bank Center', isHome: true, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2027-01-27', dateLabel: 'WED, JAN 27', monthLabel: 'JAN 2027', matchup: 'SPURS VS. CHARLOTTE HORNETS', time: '7:00 PM CT', venue: 'Frost Bank Center', isHome: true, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2027-01-30', dateLabel: 'SAT, JAN 30', monthLabel: 'JAN 2027', matchup: 'SPURS @ GOLDEN STATE WARRIORS', time: '4:30 PM CT', venue: 'Chase Center', isHome: false, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2027-02-01', dateLabel: 'MON, FEB 1', monthLabel: 'FEB 2027', matchup: 'SPURS @ GOLDEN STATE WARRIORS', time: '9:00 PM CT', venue: 'Chase Center', isHome: false, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2027-02-02', dateLabel: 'TUE, FEB 2', monthLabel: 'FEB 2027', matchup: 'SPURS @ LA CLIPPERS', time: '9:30 PM CT', venue: 'Intuit Dome', isHome: false, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2027-02-04', dateLabel: 'THU, FEB 4', monthLabel: 'FEB 2027', matchup: 'SPURS VS. ORLANDO MAGIC', time: '7:00 PM CT', venue: 'Frost Bank Center', isHome: true, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2027-02-06', dateLabel: 'SAT, FEB 6', monthLabel: 'FEB 2027', matchup: 'SPURS VS. LOS ANGELES LAKERS', time: '7:30 PM CT', venue: 'Frost Bank Center', isHome: true, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2027-02-13', dateLabel: 'SAT, FEB 13', monthLabel: 'FEB 2027', matchup: 'SPURS @ ORLANDO MAGIC', time: '6:00 PM CT', venue: 'Kia Center', isHome: false, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2027-02-15', dateLabel: 'MON, FEB 15', monthLabel: 'FEB 2027', matchup: 'SPURS @ MIAMI HEAT', time: '4:00 PM CT', venue: 'Kaseya Center', isHome: false, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2027-02-18', dateLabel: 'THU, FEB 18', monthLabel: 'FEB 2027', matchup: 'SPURS @ MINNESOTA TIMBERWOLVES', time: '6:30 PM CT', venue: 'Target Center', isHome: false, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2027-02-26', dateLabel: 'FRI, FEB 26', monthLabel: 'FEB 2027', matchup: 'SPURS VS. MEMPHIS GRIZZLIES', time: '7:00 PM CT', venue: 'Moody Center (Austin)', isHome: true, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2027-02-28', dateLabel: 'SUN, FEB 28', monthLabel: 'FEB 2027', matchup: 'SPURS VS. DENVER NUGGETS', time: '7:00 PM CT', venue: 'Moody Center (Austin)', isHome: true, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2027-03-03', dateLabel: 'WED, MAR 3', monthLabel: 'MAR 2027', matchup: 'SPURS @ DENVER NUGGETS', time: '9:00 PM CT', venue: 'Ball Arena', isHome: false, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2027-03-09', dateLabel: 'TUE, MAR 9', monthLabel: 'MAR 2027', matchup: 'SPURS VS. WASHINGTON WIZARDS', time: '7:00 PM CT', venue: 'Frost Bank Center', isHome: true, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2027-03-11', dateLabel: 'THU, MAR 11', monthLabel: 'MAR 2027', matchup: 'SPURS VS. PHILADELPHIA 76ERS', time: '6:30 PM CT', venue: 'Frost Bank Center', isHome: true, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2027-03-16', dateLabel: 'TUE, MAR 16', monthLabel: 'MAR 2027', matchup: 'SPURS @ HOUSTON ROCKETS', time: '7:30 PM CT', venue: 'Toyota Center', isHome: false, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2027-03-18', dateLabel: 'THU, MAR 18', monthLabel: 'MAR 2027', matchup: 'SPURS VS. BROOKLYN NETS', time: '7:00 PM CT', venue: 'Frost Bank Center', isHome: true, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2027-03-19', dateLabel: 'FRI, MAR 19', monthLabel: 'MAR 2027', matchup: 'SPURS VS. DALLAS MAVERICKS', time: '7:00 PM CT', venue: 'Frost Bank Center', isHome: true, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2027-03-21', dateLabel: 'SUN, MAR 21', monthLabel: 'MAR 2027', matchup: 'SPURS @ PHILADELPHIA 76ERS', time: '6:30 PM CT', venue: 'Wells Fargo Center', isHome: false, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2027-03-24', dateLabel: 'WED, MAR 24', monthLabel: 'MAR 2027', matchup: 'SPURS @ BOSTON CELTICS', time: '6:30 PM CT', venue: 'TD Garden', isHome: false, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2027-03-25', dateLabel: 'THU, MAR 25', monthLabel: 'MAR 2027', matchup: 'SPURS @ INDIANA PACERS', time: '6:00 PM CT', venue: 'Gainbridge Fieldhouse', isHome: false, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2027-03-27', dateLabel: 'SAT, MAR 27', monthLabel: 'MAR 2027', matchup: 'SPURS @ DETROIT PISTONS', time: '2:00 PM CT', venue: 'Little Caesars Arena', isHome: false, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2027-03-29', dateLabel: 'MON, MAR 29', monthLabel: 'MAR 2027', matchup: 'SPURS VS. PHOENIX SUNS', time: '8:30 PM CT', venue: 'Frost Bank Center', isHome: true, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2027-03-31', dateLabel: 'WED, MAR 31', monthLabel: 'MAR 2027', matchup: 'SPURS VS. PHOENIX SUNS', time: '7:00 PM CT', venue: 'Frost Bank Center', isHome: true, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2027-04-02', dateLabel: 'FRI, APR 2', monthLabel: 'APR 2027', matchup: 'SPURS @ LA CLIPPERS', time: '9:30 PM CT', venue: 'Intuit Dome', isHome: false, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2027-04-06', dateLabel: 'TUE, APR 6', monthLabel: 'APR 2027', matchup: 'SPURS VS. SACRAMENTO KINGS', time: '7:00 PM CT', venue: 'Frost Bank Center', isHome: true, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2027-04-07', dateLabel: 'WED, APR 7', monthLabel: 'APR 2027', matchup: 'SPURS VS. CLEVELAND CAVALIERS', time: '6:30 PM CT', venue: 'Frost Bank Center', isHome: true, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' },
  { key: '2027-04-11', dateLabel: 'SUN, APR 11', monthLabel: 'APR 2027', matchup: 'SPURS VS. PORTLAND TRAIL BLAZERS', time: '7:30 PM CT', venue: 'Frost Bank Center', isHome: true, status: 'UPCOMING', weekMode: 'WEEK 2: DRAFT' }
];

function isoToCalendarKey(isoKey: string): string {
  const [y, m, d] = isoKey.split('-').map(n => parseInt(n, 10));
  if (!y || !m || !d) return isoKey;
  return `${y}-${m - 1}-${d}`;
}

function getTeamCode(matchup: string): string {
  if (matchup.includes('OKLAHOMA CITY')) return 'OKC';
  if (matchup.includes('HOUSTON')) return 'HOU';
  if (matchup.includes('DALLAS')) return 'DAL';
  if (matchup.includes('SACRAMENTO')) return 'SAC';
  if (matchup.includes('UTAH')) return 'UTA';
  if (matchup.includes('MINNESOTA')) return 'MIN';
  if (matchup.includes('PORTLAND')) return 'POR';
  if (matchup.includes('PHOENIX')) return 'PHX';
  if (matchup.includes('CHICAGO')) return 'CHI';
  if (matchup.includes('GOLDEN STATE')) return 'GSW';
  if (matchup.includes('DETROIT')) return 'DET';
  if (matchup.includes('CLIPPERS')) return 'LAC';
  if (matchup.includes('PELICANS')) return 'NOP';
  if (matchup.includes('LAKERS')) return 'LAL';
  if (matchup.includes('BOSTON')) return 'BOS';
  if (matchup.includes('MILWAUKEE')) return 'MIL';
  if (matchup.includes('TORONTO')) return 'TOR';
  if (matchup.includes('MEMPHIS')) return 'MEM';
  if (matchup.includes('CLEVELAND')) return 'CLE';
  if (matchup.includes('BROOKLYN')) return 'BKN';
  if (matchup.includes('KNICKS')) return 'NYK';
  if (matchup.includes('ATLANTA')) return 'ATL';
  if (matchup.includes('CHARLOTTE')) return 'CHA';
  if (matchup.includes('WASHINGTON')) return 'WAS';
  if (matchup.includes('INDIANA')) return 'IND';
  if (matchup.includes('MIAMI')) return 'MIA';
  if (matchup.includes('ORLANDO')) return 'ORL';
  if (matchup.includes('DENVER')) return 'DEN';
  if (matchup.includes('PHILADELPHIA')) return 'PHI';
  return 'SAS';
}

const DEFAULT_CALL_TIMES: Record<ShiftBlock, string> = {
  AM: '3:30 AM - 12:00 PM',
  MID: '11:00 AM - 7:00 PM',
  EVENT: '5:00 PM - 12:30 AM',
  OFF: 'OFF TODAY',
  'CALL-IN': 'CALL-IN OUT TODAY',
};

function toCheckInShift(shift: ShiftBlock): CheckInShift {
  return shift === 'AM' || shift === 'MID' || shift === 'EVENT' ? shift : 'AM';
}

function readStored<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

interface LegacyNotification {
  id: string;
  targetUserId?: string;
  targetUserName?: string;
  targetShift?: CheckInShift;
  targetLabel?: string;
  assignedBy: string;
  taskId: string;
  taskText: string;
  level: ArenaLevel;
  roomTag?: string;
  timestamp: string;
  read?: boolean;
  dingPlayed?: boolean;
  readByUserIds?: string[];
  dingPlayedForUserIds?: string[];
}

function normalizeNotifications(stored: LegacyNotification[]): AssignmentNotification[] {
  if (!Array.isArray(stored)) return [];
  return stored.map(n => ({
    id: n.id,
    targetUserId: n.targetUserId,
    targetShift: n.targetShift,
    targetLabel: n.targetLabel || n.targetUserName || (n.targetShift ? `${n.targetShift} SHIFT SQUAD` : 'CREW'),
    assignedBy: n.assignedBy,
    taskId: n.taskId,
    taskText: n.taskText,
    level: n.level,
    roomTag: n.roomTag,
    timestamp: n.timestamp,
    readByUserIds: Array.isArray(n.readByUserIds)
      ? n.readByUserIds
      : n.read && n.targetUserId
      ? [n.targetUserId]
      : [],
    dingPlayedForUserIds: Array.isArray(n.dingPlayedForUserIds)
      ? n.dingPlayedForUserIds
      : n.dingPlayed && n.targetUserId
      ? [n.targetUserId]
      : [],
  }));
}

function computeShiftCountdown(shift: ShiftBlock, callTime: string): {
  display: string;
  endLabel: string;
  isUrgent: boolean;
  isEnded: boolean;
} {
  if (shift === 'OFF' || shift === 'CALL-IN') {
    return { display: 'OFF DUTY', endLabel: shift, isUrgent: false, isEnded: false };
  }

  const now = new Date();
  let endHour = 12;
  let endMinute = 0;
  let endLabel = '12:00 PM';

  const endMatch = callTime.match(/-\s*(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (endMatch) {
    let h = parseInt(endMatch[1], 10);
    const m = parseInt(endMatch[2], 10);
    const mer = endMatch[3].toUpperCase();
    endLabel = `${h}:${String(m).padStart(2, '0')} ${mer}`;
    if (mer === 'PM' && h !== 12) h += 12;
    if (mer === 'AM' && h === 12) h = 0;
    endHour = h;
    endMinute = m;
  } else if (shift === 'MID') {
    endHour = 19;
    endMinute = 0;
    endLabel = '7:00 PM';
  } else if (shift === 'EVENT') {
    endHour = 0;
    endMinute = 30;
    endLabel = '12:30 AM';
  }

  const target = new Date(now);
  target.setHours(endHour, endMinute, 0, 0);

  if (endHour < 6 && now.getHours() >= 12) {
    target.setDate(target.getDate() + 1);
  }

  const diffMs = target.getTime() - now.getTime();
  if (diffMs <= 0) {
    return { display: '00:00:00', endLabel: `ENDED (${endLabel})`, isUrgent: true, isEnded: true };
  }

  const totalSec = Math.floor(diffMs / 1000);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;

  const formatted = `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  return {
    display: formatted,
    endLabel: `ENDS ${endLabel}`,
    isUrgent: totalSec <= 1800,
    isEnded: false
  };
}

const INITIAL_ROSTER: CrewMember[] = [
  { id: 'l1', name: 'MICHAEL VILLA', role: 'LEAD', category: 'LEADS', shift: 'AM', callTime: '3:30 AM - 12:00 PM', phone: '210-555-0141', isOnFloor: true },
  { id: 'l2', name: 'TRENTON SAEGER', role: 'LEAD', category: 'LEADS', shift: 'MID', callTime: '11:00 AM - 7:00 PM', phone: '210-555-0142', isOnFloor: true },
  { id: 'l3', name: 'DAVID REYES', role: 'LEAD', category: 'LEADS', shift: 'EVENT', callTime: '5:00 PM - 12:30 AM', isOnFloor: false },
  { id: 'l4', name: 'JAY J GONZALES', role: 'LEAD', category: 'LEADS', shift: 'EVENT', callTime: '5:00 PM - 12:30 AM', isOnFloor: false },
  { id: 'l5', name: 'CINDY CASTANEDA', role: 'LEAD', category: 'LEADS', shift: 'MID', callTime: '11:00 AM - 7:00 PM', phone: '210-555-0145', isOnFloor: false },
  { id: 'l6', name: 'NICK COTTER', role: 'LEAD', category: 'LEADS', shift: 'EVENT', callTime: '5:00 PM - 12:30 AM', isOnFloor: false },
  { id: 'c12', name: 'TRENT WHITE', role: 'CREW', category: 'CREW', shift: 'AM', callTime: '3:30 AM - 12:00 PM', phone: '210-555-0191', isOnFloor: true },
  { id: 'c1', name: 'MELVIN SAYLES', role: 'CREW', category: 'CREW', shift: 'AM', callTime: '3:30 AM - 12:00 PM', phone: '210-555-0111', isOnFloor: true },
  { id: 'c2', name: 'MARIA VARGAS', role: 'CREW', category: 'CREW', shift: 'MID', callTime: '11:00 AM - 7:00 PM', phone: '210-555-0112', isOnFloor: true },
  { id: 'c3', name: 'JOEJOE JACKSON', role: 'CREW', category: 'CREW', shift: 'EVENT', callTime: '5:00 PM - 12:30 AM', isOnFloor: false },
  { id: 'c4', name: 'AARON REFF', role: 'CREW', category: 'CREW', shift: 'MID', callTime: '11:00 AM - 7:00 PM', isOnFloor: false },
  { id: 'c5', name: 'ABIGAIL DIAZ', role: 'CREW', category: 'CREW', shift: 'EVENT', callTime: '5:00 PM - 12:30 AM', isOnFloor: false },
  { id: 'c6', name: 'WILL FRENCH', role: 'CREW', category: 'CREW', shift: 'AM', callTime: '3:30 AM - 12:00 PM', isOnFloor: true },
  { id: 'c7', name: 'ISAIAH NATERAS', role: 'CREW', category: 'CREW', shift: 'EVENT', callTime: '5:00 PM - 12:30 AM', isOnFloor: false },
  { id: 'c8', name: 'BRYAN BRUNNER', role: 'CREW', category: 'CREW', shift: 'MID', callTime: '11:00 AM - 7:00 PM', isOnFloor: true },
  { id: 'c9', name: 'CADEN CARTER', role: 'CREW', category: 'CREW', shift: 'CALL-IN', callTime: 'CALL-IN OUT TODAY', isOnFloor: false, isCallInOut: true, callInReason: 'CALLED OUT SICK' },
  { id: 'c10', name: 'MARCUS KUHN', role: 'CREW', category: 'CREW', shift: 'MID', callTime: '11:00 AM - 7:00 PM', isOnFloor: false },
  { id: 'c11', name: 'DARION DAVIS', role: 'CREW', category: 'CREW', shift: 'EVENT', callTime: '5:00 PM - 12:30 AM', isOnFloor: false },
  { id: 'c13', name: 'DILLON KEMPF', role: 'CREW', category: 'CREW', shift: 'OFF', callTime: 'OFF TODAY', isOnFloor: false },
  { id: 'c14', name: 'JULIO SEPULVEDA', role: 'CREW', category: 'CREW', shift: 'AM', callTime: '3:30 AM - 12:00 PM', isOnFloor: true },
  { id: 'c15', name: 'LEONARD DILLARD', role: 'CREW', category: 'CREW', shift: 'EVENT', callTime: '5:00 PM - 12:30 AM', isOnFloor: false },
  { id: 'c16', name: 'CHRIS BLANKENSHIP', role: 'CREW', category: 'CREW', shift: 'EVENT', callTime: '5:00 PM - 12:30 AM', isOnFloor: false },
  { id: 'c17', name: 'JON GUEVARA', role: 'CREW', category: 'CREW', shift: 'MID', callTime: '11:00 AM - 7:00 PM', isOnFloor: false },
  { id: 's1', name: 'ANTHONY MARTINEZ', role: 'RIGGER', category: 'SPECIALTY', shift: 'AM', callTime: '3:30 AM - 12:00 PM', isOnFloor: true },
  { id: 's2', name: 'COLIN SERKOWSKI (CS)', role: 'MANAGEMENT', category: 'SPECIALTY', shift: 'MID', callTime: '4:00 AM - 7:00 PM', phone: '210-555-0199', isOnFloor: true },
  { id: 's3', name: 'GREG (FURNITURE LEAD)', role: 'MANAGEMENT', category: 'SPECIALTY', shift: 'MID', callTime: '11:00 AM - 7:00 PM', phone: '210-555-0188', isOnFloor: true },
  { id: 's4', name: 'BM (FOREMAN)', role: 'MANAGEMENT', category: 'SPECIALTY', shift: 'AM', callTime: '3:30 AM - 12:00 PM', isOnFloor: true },
  { id: 's5', name: 'AA (ELECTRICAL)', role: 'MANAGEMENT', category: 'SPECIALTY', shift: 'EVENT', callTime: '5:00 PM - 12:30 AM', isOnFloor: false },
];

function backfillRoster(stored: CrewMember[]): CrewMember[] {
  const initialMap = new Map(INITIAL_ROSTER.map(m => [m.id, m]));
  return stored.map(m => {
    const base = initialMap.get(m.id);
    return {
      ...m,
      phone: m.phone || base?.phone,
      callTime: m.callTime || base?.callTime || DEFAULT_CALL_TIMES[m.shift] || '3:30 AM - 12:00 PM',
    };
  });
}

const INITIAL_SORTED_TRENT_IDX = Math.max(
  0,
  [...INITIAL_ROSTER].sort((a, b) => a.name.localeCompare(b.name)).findIndex(m => m.id === 'c12')
);

const INITIAL_PRESETS: PresetTemplate[] = [
  {
    id: 'p-star-b44',
    title: 'STAR ROOM SPEC: B44 / JANE (CONCERT)',
    category: 'STAR & LOCKER ROOMS',
    level: 'EVENT LEVEL',
    dept: 'ARENA OPS',
    roomTag: 'ROOM B44 (JANE)',
    defaultTargetShift: 'MID',
    items: [
      { text: 'SET P&D + (1) 6FT TABLE + TABLE LINEN + (2) FOLDING CHAIRS + EXTENSION CORD + POWER STRIP', dept: 'ARENA OPS' },
      { text: 'STAGE LOVESEAT / LOUNGE CHAIR + FLOOR LAMP', dept: 'GREG / FURNITURE' },
      { text: 'STRIKE OFFICE SIZE TRASH CAN (CANCELED PER CONCERT STAFF)', dept: 'ARENA OPS', cancelled: true },
    ]
  },
  {
    id: 'p-locker-reset',
    title: 'LOCKER ROOMS & STAR 1-6 STRIKE / TSO',
    category: 'STAR & LOCKER ROOMS',
    level: 'EVENT LEVEL',
    dept: 'ARENA OPS',
    roomTag: 'BOH LOCKER CORRIDOR',
    defaultTargetShift: 'AM',
    items: [
      { text: 'LEAVE SILVER LR & INTERVIEW B AS-IS (SET FOR TSO)', dept: 'ARENA OPS' },
      { text: 'STRIKE (3) 8FT TABLES OUTSIDE VISITOR LR -> STORE IN NEARBY PRE-CAST', dept: 'ARENA OPS' },
      { text: 'STRIKE (1) 8FT & (1) 6FT TABLE + 2 CHAIRS IN VISITOR LR & AUX OFFICE', dept: 'ARENA OPS' },
      { text: 'STRIKE COUCH IN STAR 1 -> STORE IN BLACK LR CLOSET', dept: 'GREG / FURNITURE' },
      { text: 'REMOVE ALL CONCERT CHAIRS FROM STAR 2, 3, 4, 5 & 6', dept: 'ARENA OPS' },
      { text: 'REMOVE (2) BIKES IN OFFICIALS LR -> STORE IN VISITING WEIGHT ROOM', dept: 'ARENA OPS' },
      { text: 'STRIKE (2) 8FT TABLES IN BLACK LR OFFICE -> LEAN IN BLACK LR CLOSET & CLOSE CURTAIN', dept: 'ARENA OPS' },
      { text: 'REMOVE WELLNESS ROOM FURNITURE -> CLUMP IN FAMILY ROOM', dept: 'GREG / FURNITURE' },
      { text: 'STRIKE INTERVIEW A: (3) STAGE DECKS TO BALL BOYS RM, BACKDROP BEHIND DRAPE, CUPS/SKIRT TO CONCERT RM', dept: 'ARENA OPS' },
    ]
  },
  {
    id: 'p-court-strike',
    title: 'POST-GAME COURT & MARSHALING STRIKE',
    category: 'GAMEDAY / BOWL',
    level: 'EVENT LEVEL',
    dept: 'ARENA OPS',
    roomTag: 'BOWL / MARSHALING',
    defaultTargetShift: 'EVENT',
    items: [
      { text: 'REMOVE ALL STRAPS & (2) 8FT BROADCAST TABLES BEHIND SCORERS -> BEHIND COURTSIDE CLUB VINYL', dept: 'ARENA OPS' },
      { text: 'REMOVE TABLE EXTENDER (WITH MIC) & ALL (4) BENCH SLIM JIMS -> TO CONCERT ROOM', dept: 'ARENA OPS' },
      { text: 'REMOVE (6) STANCHIONS WEST GOAL + (5) AT 115 SLASH + (3) WEST TUNNEL -> TO ICE ROOM', dept: 'ARENA OPS' },
      { text: 'REMOVE SILVER HI-TOP & HI-CHAIR IN WEST TUNNEL -> TAKE TO UNDER 111', dept: 'GREG / FURNITURE' },
      { text: 'TAKE RENTED TABLES & CHAIRS UNDER 115 -> TO GREG\'S FURNITURE AREA', dept: 'GREG / FURNITURE' },
      { text: 'STRIKE (3) COVERED BIKE RACKS IN MARSHALING ONTO CART UNDER 111', dept: 'ARENA OPS' },
      { text: 'FLIP 125 MEDIA TABLE & 128 CAMERA SLASH TO CONCERT MODE (INSTALL BOWL SEATS)', dept: 'ARENA OPS' },
    ]
  },
  {
    id: 'p-fanzone-balcony',
    title: 'HEB FAN ZONE (SEC 220) & BALCONY STANCHIONS',
    category: 'FAN ZONE & BALCONY',
    level: 'BALCONY',
    dept: 'ARENA OPS',
    roomTag: 'SEC 220 / BALCONY',
    defaultTargetShift: 'MID',
    items: [
      { text: 'STRIKE ALL ROUND TABLES/CHAIRS & RESET HEB FAN ZONE (CARTS IN NEARBY VOMS)', dept: 'ARENA OPS' },
      { text: 'PLACE (6) SILVER RECTANGULAR TABLES UNDERNEATH TVS (3 EACH SIDE) WITH RED STOOLS — KEEP CENTER CLEAR FOR VENDOR', dept: 'ARENA OPS' },
      { text: 'STORE (10) EXTRA RED STOOLS AT SEC. 220 IN SEC. 213 VESTIBULE CLOSET (USE LEAD KEYS)', dept: 'ARENA OPS' },
      { text: 'SHIFT 4-5 STANCHIONS AT 209 & 223 TO 211 & 219 SO NW/SE ELEVATORS STAY ACCESSIBLE', dept: 'ARENA OPS' },
    ]
  },
  {
    id: 'p-ada-checks',
    title: 'PRE-DOORS ADA SEATING LOCK & CHALK CHECK',
    category: 'ADA & CONCERT',
    level: 'PLAZA',
    dept: 'ARENA OPS',
    roomTag: 'BOWL ADA ZONES',
    defaultTargetShift: 'AM',
    items: [
      { text: 'ADA CHECK: SEC. 206 & 210 ROWS 3-6 LOCKED & CHALKED 4-18', dept: 'ARENA OPS' },
      { text: 'ADA CHECK: SEC. 107 ROWS 26-27 LOCKED & CHALKED 1-15', dept: 'ARENA OPS' },
      { text: 'ADA CHECK: SEC. 122 ROWS 29-30 LOCKED & CHALKED 1-20 (OR 1-21)', dept: 'ARENA OPS' },
    ]
  }
];

const INITIAL_AUDIT: AuditEntry[] = [
  { id: 'a1', operator: 'MARIA VARGAS', shift: 'MID', action: 'SWISHED', target: 'ADA CHECK: SEC. 107 & 122', timestamp: '6:12 PM' },
  { id: 'a2', operator: 'TRENT WHITE', shift: 'AM', action: 'CLAIMED', target: 'ROOM B44 (JANE) CONCERT SET', timestamp: '5:18 PM' },
  { id: 'a3', operator: 'COLIN SERKOWSKI (CS)', shift: 'MID', action: 'STRUCK', target: 'B44 OFFICE TRASH CAN', timestamp: '5:15 PM' },
];

const INITIAL_FLOOR_MESSAGES: FloorMessage[] = [
  { id: 'm1', sender: 'COLIN SERKOWSKI (CS)', role: 'MANAGEMENT', shift: 'MID', text: 'Season schedule synced through April 2027 (CT). Check ADAs in 107, 122, 206 & 210 before doors.', timestamp: '6:05 PM', isLead: true },
  { id: 'm2', sender: 'MARIA VARGAS', role: 'CREW', shift: 'MID', text: 'Sections 122 and 107 are locked and chalked.', timestamp: '6:12 PM' },
  { id: 'm3', sender: 'TRENT WHITE', role: 'CREW', shift: 'AM', text: 'On my way to B44 (Jane) with P&D and 6ft table.', timestamp: '6:18 PM' },
];

const DEFAULT_GAMEDAY_TASKS: TaskItem[] = [
  { id: 't12-1', level: 'EVENT LEVEL', text: 'SET P&D + (1) 6FT TABLE + TABLE LINEN + (2) FOLDING CHAIRS + POWER STRIP', assignedTo: 'TRENT WHITE', assignedShift: 'AM', targetShiftBlock: 'AM', status: 'claimed', time: '5:15 PM', dept: 'ARENA OPS', roomTag: 'ROOM B44 (JANE)' },
  { id: 't12-2', level: 'EVENT LEVEL', text: 'STAGE LOVESEAT / LOUNGE CHAIR & VISITOR LOCKER ROOM FURNITURE', assignedTo: null, targetShiftBlock: 'MID', status: 'open', time: '5:30 PM', dept: 'GREG / FURNITURE', roomTag: 'STAR / LOCKERS' },
  { id: 't12-3', level: 'EVENT LEVEL', text: 'STRIKE TRASH CAN (CANCELED PER CONCERT STAFF)', assignedTo: null, status: 'cancelled', time: '5:15 PM', dept: 'ARENA OPS', roomTag: 'ROOM B44 (JANE)', modNote: 'STRUCK BY MGMT • CS OVERRIDE' },
  { id: 't12-4', level: 'EVENT LEVEL', text: 'FLIP 125 MEDIA TABLE & 128 CAMERA SLASH TO CONCERT MODE (INSTALL BOWL SEATS)', assignedTo: null, targetShiftBlock: 'EVENT', status: 'open', time: '5:45 PM', dept: 'ARENA OPS', roomTag: 'SEC 125/128' },
  { id: 't12-5', level: 'CHARTER', text: 'VERIFY EAST/WEST ENTRANCE STANCHIONS & COURT SIGNAGE', assignedTo: null, targetShiftBlock: 'MID', status: 'open', time: '6:00 PM', dept: 'ARENA OPS', roomTag: 'CHARTER CONCOURSE' },
  { id: 't12-6', level: 'PLAZA', text: 'ADA SEATING LOCK & CHALK CHECK (SEC. 107, 122, 206 & 210)', assignedTo: 'MARIA VARGAS', assignedShift: 'MID', targetShiftBlock: 'EVENT', status: 'completed', time: '6:10 PM', dept: 'ARENA OPS', roomTag: 'BOWL ADA' },
  { id: 't12-7', level: 'TERRACE', text: 'CLEAR TERRACE RECYCLING BINS PRIOR TO VIP WALKTHROUGH', assignedTo: null, targetShiftBlock: 'EVENT', status: 'open', time: '6:00 PM', dept: 'ARENA OPS', roomTag: 'TERRACE' },
  { id: 't12-8', level: 'BALCONY', text: 'PLACE (6) SILVER TABLES UNDER SEC. 220 TVS WITH RED STOOLS (CENTER CLEAR FOR VENDOR)', assignedTo: null, targetShiftBlock: 'MID', status: 'open', time: '6:25 PM', dept: 'ARENA OPS', roomTag: 'HEB FAN ZONE' },
  { id: 't12-9', level: 'HOT SHEET', text: 'BASKETBALL OPS SCOUTING & ROTATION / PACE NOTES SYNC', assignedTo: null, targetShiftBlock: 'AM', status: 'open', time: '6:40 PM', dept: 'ARENA OPS', roomTag: 'OPS DESK', modNote: 'UPPER MGMT PRIORITY' },
];

function buildSeasonEventsAndStatuses(): {
  events: Record<string, CalendarEvent>;
  weekStatuses: Record<string, ScheduleWeekStatus>;
} {
  const events: Record<string, CalendarEvent> = {};
  const weekStatuses: Record<string, ScheduleWeekStatus> = {};

  SEASON_GAMES.forEach((g, idx) => {
    const calKey = isoToCalendarKey(g.key);
    const isCup = g.matchup.includes('NBA CUP');
    const isFeature = g.key === '2026-12-13' || g.key === '2026-11-12' || g.key === '2026-12-18';
    events[calKey] = {
      id: `sg-${idx}`,
      dateKey: calKey,
      title: g.matchup,
      opponent: getTeamCode(g.matchup),
      config: isCup ? 'CUP COURT' : 'CLASSIC COURT',
      isHome: g.isHome,
      time: g.time,
      resultOrTime: g.result || g.time,
      venue: g.venue,
      dateLabel: g.dateLabel,
      monthLabel: g.monthLabel,
      gameStatus: g.status,
      leads: 'CS: 4a-7p | Michael V. 3:30a-12p | Trenton S. 11a-7p',
      tasks: g.key === '2026-12-13'
        ? DEFAULT_GAMEDAY_TASKS.map(t => ({ ...t }))
        : isFeature
        ? [
            { id: `t-${g.key}-1`, level: 'EVENT LEVEL', text: 'COURT & STANCHION PERIMETER CHECK (WEST TUNNEL & 115 SLASH)', assignedTo: null, targetShiftBlock: 'AM', status: 'open', time: '2:00 PM', dept: 'ARENA OPS', roomTag: 'BOWL' },
            { id: `t-${g.key}-2`, level: 'PLAZA', text: 'ADA SEATING LOCK & CHALK CHECK (SEC. 107, 122, 206 & 210)', assignedTo: null, targetShiftBlock: 'MID', status: 'open', time: '4:30 PM', dept: 'ARENA OPS', roomTag: 'PLAZA ADA' },
          ]
        : [],
    };
    weekStatuses[calKey] = g.weekMode === 'WEEK 1: FINAL' ? 'WEEK 1: FINAL SCHEDULE' : 'WEEK 2: DRAFT SCHEDULE';
  });

  // Preserve Nov 12 ops demo day if not a game day
  if (!events['2026-10-12']) {
    events['2026-10-12'] = {
      id: 'e12',
      dateKey: '2026-10-12',
      title: 'SAN ANTONIO SPURS GAMEDAY / CONCERT FLIP',
      opponent: 'SAS',
      config: 'CUP COURT',
      isHome: true,
      time: '7:30 PM CT',
      resultOrTime: 'LIVE SHIFT',
      venue: 'Frost Bank Center',
      dateLabel: 'THU, NOV 12',
      monthLabel: 'NOV 2026',
      gameStatus: 'FINAL',
      leads: 'CS: 4a-7p | Michael V. 3:30a-12p | Trenton S. 11a-7p',
      tasks: DEFAULT_GAMEDAY_TASKS.map(t => ({ ...t, id: `n12-${t.id}` })),
    };
    weekStatuses['2026-10-12'] = 'WEEK 1: FINAL SCHEDULE';
  }

  return { events, weekStatuses };
}

const SEASON_INIT = buildSeasonEventsAndStatuses();
const INITIAL_EVENTS: Record<string, CalendarEvent> = SEASON_INIT.events;
const INITIAL_WEEK_STATUS: Record<string, ScheduleWeekStatus> = SEASON_INIT.weekStatuses;

const INITIAL_SHIFT_OVERRIDES: Record<string, Record<string, DateScheduleAssignment>> = {
  '2026-11-13': {
    c9: {
      shift: 'CALL-IN',
      callTime: 'CALL-IN OUT (NO CADEN TODAY)',
      isCallInOut: true,
      callInReason: 'CALLED OUT SICK'
    },
  },
  '2026-11-18': {
    c12: { shift: 'MID', callTime: '11:00 AM - 7:00 PM' },
    c2: { shift: 'EVENT', callTime: '5:00 PM - 12:30 AM' },
    c13: { shift: 'AM', callTime: '3:30 AM - 12:00 PM' },
    c9: { shift: 'OFF', callTime: 'OFF TODAY' },
  }
};

const MONTH_NAMES = [
  'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
  'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'
];

// Transparent-Background 3-Stripe Fiesta Spurs U-Spur Logo
function TexasSpursHeaderLogo({
  sizeClass = 'w-12 h-11',
  animatedSheen = true,
}: {
  sizeClass?: string;
  animatedSheen?: boolean;
}) {
  return (
    <SpursCrestLogo
      sizeClass={sizeClass}
      animatedSheen={animatedSheen}
      ariaLabel="San Antonio Spurs 3-Stripe Fiesta Crest"
    />
  );
}

// Reusable Management Live Audit Feed Banner (Firestore-Sync Structured)
function ManagementLiveFeedBanner({
  auditLog,
  compact = false,
}: {
  auditLog: AuditEntry[];
  compact?: boolean;
}) {
  return (
    <div className="rounded-2xl bg-[#0A0C10] border border-[#C4CED4]/35 p-3.5 shadow-lg">
      <div className="flex justify-between items-center mb-2">
        <span className="text-xs font-black uppercase tracking-wider text-white flex items-center gap-1.5">
          <Activity size={14} className="text-[#00B2A9]" /> MANAGEMENT LIVE FEED / AUDIT LOG
        </span>
        <span className="text-[9px] font-mono font-bold text-[#C4CED4] uppercase whitespace-nowrap">
          CREW &amp; LEAD SYNC
        </span>
      </div>

      <div className={`space-y-1.5 overflow-y-auto pr-1 ${compact ? 'max-h-24' : 'max-h-32'}`}>
        {auditLog.map(entry => (
          <div
            key={entry.id}
            className="flex items-center justify-between text-[11px] bg-black/55 px-2.5 py-1.5 rounded-lg border border-white/10"
          >
            <div className="truncate pr-2">
              <span className="font-black text-white">{entry.operator}</span>{' '}
              <span className={`font-black ${
                entry.action === 'SWISHED'
                  ? 'text-[#00B2A9]'
                  : entry.action === 'STRUCK' || entry.action === 'CLANKED' || entry.action === 'UPDATED CALL-IN'
                  ? 'text-[#EF426F]'
                  : 'text-[#FFCD00]'
              }`}>
                {entry.action}
              </span>{' '}
              <span className="text-[#A1A1AA] font-bold">{entry.target}</span>
            </div>
            <span className="text-[9px] font-mono text-[#71717A] flex-shrink-0">{entry.timestamp}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function SpursGoldGradientDefs() {
  return (
    <svg className="absolute w-0 h-0 overflow-hidden pointer-events-none" aria-hidden="true">
      <defs>
        <linearGradient id="spurs-gold-metallic" x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor="#FFFCE6" />
          <stop offset="28%" stopColor="#FDE047" />
          <stop offset="58%" stopColor="#EAB308" />
          <stop offset="85%" stopColor="#B45309" />
          <stop offset="100%" stopColor="#FEF08A" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function EmeraldGoldIconBadge({
  children,
  sizeClass = 'w-10 h-10',
  showEqBadge = false,
  eqActive = false,
  active = false,
}: {
  children: React.ReactNode;
  sizeClass?: string;
  showEqBadge?: boolean;
  eqActive?: boolean;
  active?: boolean;
}) {
  return (
    <span className={`relative inline-flex items-center justify-center flex-shrink-0 ${sizeClass}`}>
      <span
        className={`w-full h-full rounded-full p-[2px] bg-gradient-to-tr from-[#B45309] via-[#FACC15] to-[#FEF08A] flex items-center justify-center transition-transform ${
          active
            ? 'shadow-[0_0_18px_rgba(250,204,21,0.62)] scale-[1.04]'
            : 'shadow-[0_0_12px_rgba(250,204,21,0.34)]'
        }`}
      >
        <span className="w-full h-full rounded-full bg-[radial-gradient(circle_at_35%_28%,#1F2229_0%,#090A0D_65%,#000000_100%)] flex items-center justify-center text-[#FDE68A] [&_svg]:stroke-[url(#spurs-gold-metallic)] [&_svg]:drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
          {children}
        </span>
      </span>
      {showEqBadge && (
        <span className="absolute -bottom-0.5 -right-0.5 w-[44%] h-[44%] min-w-[14px] min-h-[14px] rounded-full bg-[#050608] border-[1.5px] border-[#FACC15] shadow-[0_2px_6px_rgba(0,0,0,0.92)] flex items-end justify-center gap-[1.5px] pb-[20%] pointer-events-none">
          <span
            className={`w-[2px] rounded-full bg-[#CA8A04] ${
              eqActive ? 'h-[44%] animate-pulse' : 'h-[36%]'
            }`}
          />
          <span
            className={`w-[2.5px] rounded-full bg-[#FEF3C7] ${
              eqActive ? 'h-[68%] animate-bounce' : 'h-[58%]'
            }`}
          />
          <span
            className={`w-[2px] rounded-full bg-[#CA8A04] ${
              eqActive ? 'h-[40%] animate-pulse' : 'h-[32%]'
            }`}
          />
        </span>
      )}
    </span>
  );
}

function SwipeableTaskDossierCard({
  task,
  index,
  total,
  meName,
  isAdmin,
  isFiesta,
  onPrev,
  onNext,
  onClaim,
  onUnclaim,
  onOpenAssign,
  onEdit,
  onStrike,
  onShot,
}: {
  task: TaskItem;
  index: number;
  total: number;
  meName: string;
  isAdmin: boolean;
  isFiesta: boolean;
  onPrev: () => void;
  onNext: () => void;
  onClaim: () => void;
  onUnclaim: () => void;
  onOpenAssign: () => void;
  onEdit: () => void;
  onStrike: () => void;
  onShot: (kind: 'done' | 'blocked') => void;
}) {
  const [dx, setDx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const startX = useRef<number | null>(null);
  const startY = useRef<number | null>(null);
  const dxRef = useRef<number>(0);
  const lockAxisRef = useRef<'x' | 'y' | null>(null);
  const pointerIdRef = useRef<number | null>(null);

  const cardSurface = isFiesta
    ? 'bg-[#08171B]/90 border-[#00B2A9]/65 backdrop-blur-md'
    : 'bg-[#0B0E14]/90 border-[#C4CED4]/40 backdrop-blur-md';

  const commitSwipe = () => {
    const delta = dxRef.current;
    if (delta <= -45 && index < total - 1) {
      onNext();
    } else if (delta >= 45 && index > 0) {
      onPrev();
    }
    startX.current = null;
    startY.current = null;
    dxRef.current = 0;
    lockAxisRef.current = null;
    pointerIdRef.current = null;
    setIsDragging(false);
    setDx(0);
  };

  const canGoPrev = index > 0;
  const canGoNext = index < total - 1;

  return (
    <div className="space-y-3 overflow-hidden">
      <div className="flex items-center justify-between text-xs font-black px-0.5">
        <span className="text-[#C4CED4] uppercase tracking-wider text-[10px]">
          SWIPE CARD LEFT / RIGHT
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!canGoPrev}
            onClick={onPrev}
            className="px-2.5 py-1 rounded-lg bg-white/10 text-white disabled:opacity-30 hover:bg-white hover:text-black transition"
          >
            &lt; Prev
          </button>
          <span className="font-mono text-[#FFCD00]">
            {index + 1} / {total}
          </span>
          <button
            type="button"
            disabled={!canGoNext}
            onClick={onNext}
            className="px-2.5 py-1 rounded-lg bg-white/10 text-white disabled:opacity-30 hover:bg-white hover:text-black transition"
          >
            Next &gt;
          </button>
        </div>
      </div>

      <div
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button, a, input, select')) return;
          startX.current = e.clientX;
          startY.current = e.clientY;
          dxRef.current = 0;
          lockAxisRef.current = null;
          pointerIdRef.current = e.pointerId;
          setIsDragging(true);
        }}
        onPointerMove={(e) => {
          if (startX.current === null || startY.current === null) return;
          if (pointerIdRef.current !== null && e.pointerId !== pointerIdRef.current) return;
          const rawDx = e.clientX - startX.current;
          const rawDy = e.clientY - startY.current;
          if (!lockAxisRef.current && (Math.abs(rawDx) > 8 || Math.abs(rawDy) > 8)) {
            lockAxisRef.current = Math.abs(rawDx) >= Math.abs(rawDy) ? 'x' : 'y';
            if (lockAxisRef.current === 'x') {
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {}
            }
          }
          if (lockAxisRef.current === 'y') return;
          if (lockAxisRef.current === 'x' || Math.abs(rawDx) > 4) {
            const isBlockedEdge = (rawDx > 0 && !canGoPrev) || (rawDx < 0 && !canGoNext);
            const clamped = isBlockedEdge ? rawDx * 0.25 : Math.max(-180, Math.min(180, rawDx));
            dxRef.current = clamped;
            setDx(clamped);
          }
        }}
        onPointerUp={commitSwipe}
        onPointerCancel={commitSwipe}
        style={{
          transform: `translate3d(${dx}px, 0, 0) rotate(${dx * 0.025}deg)`,
        }}
        className={`relative rounded-3xl border-2 p-4 shadow-2xl touch-pan-y select-none cursor-grab active:cursor-grabbing ${cardSurface} ${
          isDragging ? 'transition-none' : 'transition-transform duration-200 ease-out'
        }`}
      >
        {dx < -24 && canGoNext && (
          <div className="absolute top-3 right-3 z-20 px-2.5 py-1 rounded-full bg-[#FFCD00] text-black text-[9px] font-black uppercase shadow pointer-events-none">
            NEXT &rarr;
          </div>
        )}
        {dx > 24 && canGoPrev && (
          <div className="absolute top-3 left-3 z-20 px-2.5 py-1 rounded-full bg-[#5EEAD4] text-black text-[9px] font-black uppercase shadow pointer-events-none">
            &larr; PREV
          </div>
        )}
        <div className="flex items-center justify-between text-[10px] font-black mb-2 gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[#FFCD00] font-mono">No. {String(index + 1).padStart(2, '0')}</span>
            <span className="text-[#5EEAD4] uppercase truncate">{task.roomTag || task.level}</span>
          </div>
          {isAdmin && (
            <div className="flex items-center gap-1.5 flex-shrink-0">
              <button
                type="button"
                onClick={onEdit}
                title="Edit Task / Qty"
                className="p-1 text-[#A1A1AA] hover:text-white transition"
              >
                <Edit3 size={14} />
              </button>
              <button
                type="button"
                onClick={onStrike}
                title="Strike-Through / Cancel"
                className={`p-1 transition ${
                  task.status === 'cancelled' ? 'text-[#EF426F]' : 'text-[#A1A1AA] hover:text-[#EF426F]'
                }`}
              >
                <Strikethrough size={14} />
              </button>
            </div>
          )}
        </div>

        <div className="relative overflow-hidden rounded-2xl bg-[#F4F6F8] text-[#09090B] p-4 min-h-[168px] flex flex-col justify-between shadow-inner">
          <div className="absolute inset-0 flex items-center justify-center opacity-[0.16] pointer-events-none select-none">
            <SpursCrestLogo sizeClass="w-40 h-36" />
          </div>
          <div className="relative z-10 flex justify-between items-center gap-2">
            <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-black/10 backdrop-blur-[1px] flex items-center gap-1">
              {task.dept === 'GREG / FURNITURE' ? <Sofa size={10} /> : <Wrench size={10} />}
              {task.dept} &bull; {task.status}
            </span>
            <span className="text-[10px] font-black uppercase text-black/70">
              {task.targetShiftBlock || task.assignedShift || 'ALL'} SHIFT
            </span>
          </div>

          {task.assignedTo && (
            <div className="relative z-10 my-2 px-3 py-1.5 rounded-lg bg-[#FFCD00] text-black text-[10px] font-black uppercase text-center shadow-sm">
              ASSIGNED: {task.assignedTo}
            </div>
          )}

          <p
            className={`relative z-10 text-sm sm:text-base font-black uppercase leading-snug ${
              task.status === 'cancelled'
                ? 'line-through text-neutral-500 decoration-2 decoration-[#EF426F]'
                : task.status === 'completed'
                ? 'line-through text-neutral-600'
                : ''
            }`}
          >
            {task.text}
          </p>

          {task.modNote && (
            <div className="relative z-10 mt-2">
              <span className="inline-block text-[9px] font-black uppercase px-2 py-0.5 rounded bg-[#EF426F]/15 text-[#9F1239]">
                {task.modNote}
              </span>
            </div>
          )}
        </div>

        {task.status !== 'cancelled' && (
          <div className="mt-3 space-y-2">
            <div className="flex flex-wrap gap-2">
              {task.assignedTo !== meName && (
                <button
                  type="button"
                  onClick={onClaim}
                  className="flex-1 min-w-[110px] py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#FDE047] to-[#EAB308] text-black text-xs font-black uppercase flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition"
                >
                  <Sparkles size={13} /> Claim ({meName.split(' ')[0]})
                </button>
              )}
              {task.assignedTo && (
                <button
                  type="button"
                  onClick={onUnclaim}
                  className="flex-1 min-w-[100px] py-2.5 px-3 rounded-xl bg-white/10 hover:bg-[#EF426F]/25 border border-white/25 hover:border-[#EF426F]/60 text-white text-xs font-black uppercase flex items-center justify-center gap-1.5 active:scale-95 transition"
                >
                  <X size={13} /> Unclaim
                </button>
              )}
              {isAdmin && (
                <button
                  type="button"
                  onClick={onOpenAssign}
                  className="flex-1 min-w-[96px] py-2.5 px-3 rounded-xl bg-white/10 border border-white/20 text-white text-xs font-black uppercase flex items-center justify-center gap-1.5 hover:bg-white/20 transition"
                >
                  <Users size={13} /> Assign
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onShot('done')}
                className="py-2.5 px-3 rounded-xl bg-[#00B2A9]/25 hover:bg-[#00B2A9]/35 border border-[#00B2A9] text-white text-xs font-black uppercase flex items-center justify-center gap-1.5 active:scale-95 transition"
              >
                <CheckCircle2 size={14} className="text-[#5EEAD4]" /> SWISH
              </button>
              <button
                type="button"
                onClick={() => onShot('blocked')}
                className="py-2.5 px-3 rounded-xl bg-[#EF426F]/20 hover:bg-[#EF426F]/30 border border-[#EF426F] text-white text-xs font-black uppercase flex items-center justify-center gap-1.5 active:scale-95 transition"
              >
                <AlertOctagon size={14} className="text-[#EF426F]" /> CLANK
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function SpursOpsPulseMaster() {
  // --- 2-STAGE WELCOME FLOW (VAULT TRIGGER -> ROTY TROPHY REVEAL -> CARDS -> APP) ---
  const [appStage, setAppStage] = useState<'VAULT_TRIGGER' | 'TROPHY_REVEAL' | 'ROSTER_CARDS' | 'ACTIVE_APP'>('VAULT_TRIGGER');
  const [activeHub, setActiveHub] = useState<'HOME' | 'SCHEDULE' | 'TASKS' | 'ROSTER'>('TASKS');
  const [appTheme, setAppTheme] = useState<ArenaThemeMode>('SPURS_SILVER');
  const [arenaBackdrop, setArenaBackdrop] = useState<
    'FIESTA_ARENA' | 'ARENA_LIGHTS' | 'COURT_FLOOR' | 'DARK'
  >('ARENA_LIGHTS');
  const cycleArenaBackdrop = () =>
    setArenaBackdrop(b =>
      b === 'FIESTA_ARENA'
        ? 'ARENA_LIGHTS'
        : b === 'ARENA_LIGHTS'
        ? 'COURT_FLOOR'
        : b === 'COURT_FLOOR'
        ? 'DARK'
        : 'FIESTA_ARENA'
    );

  useEffect(() => {
    if (appTheme === 'FIESTA_CLASSIC') {
      setArenaBackdrop('FIESTA_ARENA');
    } else {
      setArenaBackdrop(prev => (prev === 'FIESTA_ARENA' ? 'ARENA_LIGHTS' : prev));
    }
  }, [appTheme]);
  const [splashTransition, setSplashTransition] = useState<{ visible: boolean; label: string }>({
    visible: false,
    label: 'Task HUD',
  });
  const [shotZoom, setShotZoom] = useState<'swish' | 'brick' | null>(null);
  const triggerGoalShot = (kind: 'swish' | 'brick') => {
    setShotZoom(kind);
    window.setTimeout(() => {
      if (shotTriggerRef.current) shotTriggerRef.current(kind);
    }, 50);
  };
  const splashCommitRef = useRef<(() => void) | null>(null);

  const getHubDisplayLabel = (hub: 'HOME' | 'SCHEDULE' | 'TASKS' | 'ROSTER') => {
    if (hub === 'HOME') return 'Home & Squad Pulse';
    if (hub === 'SCHEDULE') return 'Season Schedule';
    if (hub === 'TASKS') return 'Task HUD';
    return 'Master Roster';
  };

  const triggerSplashTransition = (label: string, onCommit: () => void) => {
    splashCommitRef.current = onCommit;
    setSplashTransition({ visible: true, label });
  };

  const navigateToHub = (targetHub: 'HOME' | 'SCHEDULE' | 'TASKS' | 'ROSTER') => {
    if (appStage === 'ACTIVE_APP' && targetHub === activeHub && !splashTransition.visible) return;
    playSound('enter');
    triggerSplashTransition(getHubDisplayLabel(targetHub), () => {
      setActiveHub(targetHub);
      setAppStage('ACTIVE_APP');
    });
  };

  // --- REAL ARENA MUSIC (YOUTUBE) & SPORTS RADIO STATE ---
  const [audioEnabled, setAudioEnabled] = useState<boolean>(true);
  const [activeTrack, setActiveTrack] = useState<TrackItem>(TRACKS[0]);
  const [activeChannel, setActiveChannel] = useState<ChannelItem | null>(null);
  const [isMediaPlaying, setIsMediaPlaying] = useState<boolean>(true);
  const [hasMediaGesture, setHasMediaGesture] = useState<boolean>(false);
  const [showMediaModal, setShowMediaModal] = useState<boolean>(false);
  const ytIframeRef = useRef<HTMLIFrameElement | null>(null);
  const ytPlayerRef = useRef<{
    playVideo?: () => void;
    pauseVideo?: () => void;
    mute?: () => void;
    unMute?: () => void;
    setVolume?: (vol: number) => void;
    getPlayerState?: () => number;
    isMuted?: () => boolean;
    destroy?: () => void;
  } | null>(null);
  const ytPlayingConfirmedRef = useRef<boolean>(false);
  const ytMutedFallbackRef = useRef<boolean>(false);
  const isIntentionalPlayRef = useRef<boolean>(true);
  const bgKeepAliveAudioRef = useRef<HTMLAudioElement | null>(null);
  const [silentKeepAliveSrc] = useState<string>(() => createSilentWavDataUri());

  // --- CREW PHONE / PROFILE LOGIN & SCHEDULE LIST FILTER STATE ---
  const [showProfileModal, setShowProfileModal] = useState<boolean>(false);
  const [profileName, setProfileName] = useState<string>('TRENT WHITE');
  const [profilePhone, setProfilePhone] = useState<string>('210-555-0191');
  const [profileShift, setProfileShift] = useState<CheckInShift>('AM');
  const [scheduleViewMode, setScheduleViewMode] = useState<'CALENDAR' | 'SEASON_LIST'>('CALENDAR');
  const [monthFilter, setMonthFilter] = useState<string>('ALL');

  // --- OPERATOR & STAGGERED SHIFT STATE ---
  const [activeRoster, setActiveRoster] = useState<CrewMember[]>(() =>
    backfillRoster(readStored(STORAGE_KEYS.ROSTER, INITIAL_ROSTER))
  );
  const [currentUserId, setCurrentUserId] = useState<string>('c12'); // Trent White
  const [selectedLoginShift, setSelectedLoginShift] = useState<CheckInShift>('AM');
  const [clockTick, setClockTick] = useState<number>(0);

  // --- ROLE-BASED MANAGER ACCESS (LEADS & MANAGEMENT ONLY + PIN OVERRIDE) ---
  const [adminOverrideUnlocked, setAdminOverrideUnlocked] = useState<boolean>(false);
  const [showAdminPinModal, setShowAdminPinModal] = useState<boolean>(false);
  const [adminPinInput, setAdminPinInput] = useState<string>('');
  const [pendingManagerModal, setPendingManagerModal] = useState<'SCHEDULE_EDITOR' | 'DISPATCH' | 'SUB' | null>(null);

  // --- 2-WEEK SCHEDULE (WEEK 1 FINAL / WEEK 2 DRAFT) & PER-DATE SHIFT OVERRIDES ---
  const [weekStatusMap, setWeekStatusMap] = useState<Record<string, ScheduleWeekStatus>>(() =>
    readStored(STORAGE_KEYS.WEEK_STATUS, INITIAL_WEEK_STATUS)
  );
  const [dateScheduleOverrides, setDateScheduleOverrides] = useState<Record<string, Record<string, DateScheduleAssignment>>>(() =>
    readStored(STORAGE_KEYS.SHIFT_OVERRIDES, INITIAL_SHIFT_OVERRIDES)
  );
  const [showScheduleEditorModal, setShowScheduleEditorModal] = useState<boolean>(false);
  const [scheduleBulkPaste, setScheduleBulkPaste] = useState<string>('');
  const [scheduleSearchFilter, setScheduleSearchFilter] = useState<string>('');
  const [leadsDraftInput, setLeadsDraftInput] = useState<string>('');

  // --- CALL-IN EDIT MODAL STATE (MANAGERS ONLY) ---
  const [editingCallInMember, setEditingCallInMember] = useState<CrewMember | null>(null);
  const [editCallInReason, setEditCallInReason] = useState<string>('CALLED OUT SICK');
  const [editCallInSubName, setEditCallInSubName] = useState<string>('');
  const [editCallInStatus, setEditCallInStatus] = useState<'CALL-IN' | 'LATE' | 'RESTORE_AM' | 'RESTORE_MID' | 'RESTORE_EVENT'>('CALL-IN');

  // --- LIVE MANAGEMENT AUDIT FEED, FLOOR COMMS & ASSIGNMENT NOTIFICATIONS ---
  const [auditLog, setAuditLog] = useState<AuditEntry[]>(() => readStored(STORAGE_KEYS.AUDIT, INITIAL_AUDIT));
  const [showCommsDrawer, setShowCommsDrawer] = useState<boolean>(false);
  const [chatInput, setChatInput] = useState<string>('');
  const [floorMessages, setFloorMessages] = useState<FloorMessage[]>(() => readStored(STORAGE_KEYS.COMMS, INITIAL_FLOOR_MESSAGES));
  const [userNotifications, setUserNotifications] = useState<AssignmentNotification[]>(() =>
    normalizeNotifications(readStored<LegacyNotification[]>(STORAGE_KEYS.NOTIFS, []))
  );
  const [activeToastNotif, setActiveToastNotif] = useState<AssignmentNotification | null>(null);
  const [showNotifDrawer, setShowNotifDrawer] = useState<boolean>(false);

  // --- HORIZONTAL SLIDING CARD DECK & CHECK-IN SEARCH STATE ---
  const [cardOffset, setCardOffset] = useState<number>(INITIAL_SORTED_TRENT_IDX);
  const [isDraggingCard, setIsDraggingCard] = useState<boolean>(false);
  const [rosterSearchQuery, setRosterSearchQuery] = useState<string>('');
  const dragStartXRef = useRef<number | null>(null);
  const dragBaseOffsetRef = useRef<number>(INITIAL_SORTED_TRENT_IDX);

  // --- SCHEDULE & FLOOR STATE ---
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [selectedMonth, setSelectedMonth] = useState<number>(11);
  const [selectedDay, setSelectedDay] = useState<number>(13);
  const [selectedLevel, setSelectedLevel] = useState<ArenaLevel>('EVENT LEVEL');
  const [deptFilter, setDeptFilter] = useState<'ALL' | DeptOwner>('ALL');
  const [shiftTaskFilter, setShiftTaskFilter] = useState<'ALL' | 'MY_SHIFT' | CheckInShift>('ALL');
  const [taskCursor, setTaskCursor] = useState<number>(0);
  const [taskViewMode, setTaskViewMode] = useState<'DOSSIER' | 'LIST'>('DOSSIER');

  // --- PRESET LIBRARY & EVENTS DATABASE ---
  const [presets, setPresets] = useState<PresetTemplate[]>(() => readStored(STORAGE_KEYS.PRESETS, INITIAL_PRESETS));
  const [dispatchTab, setDispatchTab] = useState<'PRESETS' | 'CUSTOM_TEXT' | 'NEW_PRESET'>('PRESETS');
  const [presetCategoryFilter, setPresetCategoryFilter] = useState<string>('ALL');
  const [eventsDatabase, setEventsDatabase] = useState<Record<string, CalendarEvent>>(() => readStored(STORAGE_KEYS.EVENTS, INITIAL_EVENTS));

  // Persist operational state locally (structured for Firestore sync upgrade)
  useEffect(() => {
    try { window.localStorage.setItem(STORAGE_KEYS.ROSTER, JSON.stringify(activeRoster)); } catch {}
  }, [activeRoster]);

  useEffect(() => {
    try { window.localStorage.setItem(STORAGE_KEYS.EVENTS, JSON.stringify(eventsDatabase)); } catch {}
  }, [eventsDatabase]);

  useEffect(() => {
    try { window.localStorage.setItem(STORAGE_KEYS.PRESETS, JSON.stringify(presets)); } catch {}
  }, [presets]);

  useEffect(() => {
    try { window.localStorage.setItem(STORAGE_KEYS.AUDIT, JSON.stringify(auditLog)); } catch {}
  }, [auditLog]);

  useEffect(() => {
    try { window.localStorage.setItem(STORAGE_KEYS.COMMS, JSON.stringify(floorMessages)); } catch {}
  }, [floorMessages]);

  useEffect(() => {
    try { window.localStorage.setItem(STORAGE_KEYS.WEEK_STATUS, JSON.stringify(weekStatusMap)); } catch {}
  }, [weekStatusMap]);

  useEffect(() => {
    try { window.localStorage.setItem(STORAGE_KEYS.SHIFT_OVERRIDES, JSON.stringify(dateScheduleOverrides)); } catch {}
  }, [dateScheduleOverrides]);

  useEffect(() => {
    try { window.localStorage.setItem(STORAGE_KEYS.NOTIFS, JSON.stringify(userNotifications)); } catch {}
  }, [userNotifications]);

  // --- REFS ---
  const vaultThreeRef = useRef<HTMLDivElement | null>(null);
  const trophyThreeRef = useRef<HTMLDivElement | null>(null);
  const hoopThreeRef = useRef<HTMLDivElement | null>(null);
  const vortexCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeAmbientCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const shotTriggerRef = useRef<((type: 'swish' | 'brick') => void) | null>(null);

  const activeDateKey = `${selectedYear}-${selectedMonth}-${selectedDay}`;
  const getWeekStatusForDate = (dateKey: string, dayNum: number): ScheduleWeekStatus =>
    weekStatusMap[dateKey] || (dayNum >= 16 ? 'WEEK 2: DRAFT SCHEDULE' : 'WEEK 1: FINAL SCHEDULE');
  const activeWeekStatus: ScheduleWeekStatus = getWeekStatusForDate(activeDateKey, selectedDay);

  const dayScheduleOverrides = dateScheduleOverrides[activeDateKey] || {};
  const effectiveRoster: CrewMember[] = activeRoster
    .map(member => {
      const ov = dayScheduleOverrides[member.id];
      if (!ov) return member;
      return {
        ...member,
        shift: ov.shift,
        callTime: ov.callTime,
        isCallInOut: ov.isCallInOut ?? ov.shift === 'CALL-IN',
        callInReason: ov.callInReason,
        replacedBy: ov.replacedBy,
        isOnFloor: ov.isCallInOut || ov.shift === 'OFF' || ov.shift === 'CALL-IN' ? false : member.isOnFloor
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  const currentUser = effectiveRoster.find(m => m.id === currentUserId) || effectiveRoster[0];
  const isManager = currentUser.role === 'LEAD' || currentUser.role === 'MANAGEMENT' || adminOverrideUnlocked;
  const isFiesta = appTheme === 'FIESTA_CLASSIC';
  const onFloorSquad = effectiveRoster.filter(m => m.isOnFloor && !m.isCallInOut && m.shift !== 'OFF');
  const myNotifications = userNotifications.filter(
    n => n.targetUserId === currentUserId || (n.targetShift && n.targetShift === currentUser.shift)
  );
  const unreadNotifCount = myNotifications.filter(n => !n.readByUserIds.includes(currentUserId)).length;

  const normalizedRosterQuery = rosterSearchQuery.trim().toLowerCase();
  const filteredRoster = normalizedRosterQuery
    ? effectiveRoster.filter(member =>
        member.name.toLowerCase().includes(normalizedRosterQuery) ||
        member.role.toLowerCase().includes(normalizedRosterQuery) ||
        member.category.toLowerCase().includes(normalizedRosterQuery) ||
        member.shift.toLowerCase().includes(normalizedRosterQuery) ||
        member.callTime.toLowerCase().includes(normalizedRosterQuery) ||
        (member.phone || '').toLowerCase().includes(normalizedRosterQuery)
      )
    : effectiveRoster;

  // Sync login shift pill whenever active date or selected user changes
  useEffect(() => {
    if (currentUser && (currentUser.shift === 'AM' || currentUser.shift === 'MID' || currentUser.shift === 'EVENT')) {
      setSelectedLoginShift(currentUser.shift);
    }
  }, [activeDateKey, currentUser?.id, currentUser?.shift]);

  // Real-Time Shift End Countdown Clock (Ticks every 1s)
  useEffect(() => {
    if (appStage !== 'ACTIVE_APP') return;
    const interval = setInterval(() => {
      setClockTick(t => t + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [appStage]);

  const shiftCountdown = computeShiftCountdown(currentUser.shift, currentUser.callTime);
  const shotClockSeconds = 24 - (clockTick % 24);
  void clockTick;

  // --- MODALS & EDIT STATES ---
  const [showUploadModal, setShowUploadModal] = useState<boolean>(false);
  const [showAddEventModal, setShowAddEventModal] = useState<boolean>(false);
  const [briefTextInput, setBriefTextInput] = useState<string>('');
  const [targetUploadLevel, setTargetUploadLevel] = useState<ArenaLevel>('EVENT LEVEL');
  const [targetUploadDept, setTargetUploadDept] = useState<DeptOwner>('ARENA OPS');
  const [targetUploadShift, setTargetUploadShift] = useState<'ALL' | CheckInShift>('ALL');
  const [targetRoomTag, setTargetRoomTag] = useState<string>('');
  const [uploadSelectedDay, setUploadSelectedDay] = useState<number>(13);
  const [uploadSelectedMonth, setUploadSelectedMonth] = useState<number>(11);
  const [uploadSelectedYear, setUploadSelectedYear] = useState<number>(2026);

  const [newPresetTitle, setNewPresetTitle] = useState<string>('');
  const [newPresetCategory, setNewPresetCategory] = useState<PresetTemplate['category']>('STAR & LOCKER ROOMS');
  const [newPresetLevel, setNewPresetLevel] = useState<ArenaLevel>('EVENT LEVEL');
  const [newPresetDept, setNewPresetDept] = useState<DeptOwner>('ARENA OPS');
  const [newPresetRoom, setNewPresetRoom] = useState<string>('');
  const [newPresetLines, setNewPresetLines] = useState<string>('');

  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [editTaskText, setEditTaskText] = useState<string>('');
  const [editTaskModNote, setEditTaskModNote] = useState<string>('');
  const [editTaskDept, setEditTaskDept] = useState<DeptOwner>('ARENA OPS');
  const [editTaskTargetShift, setEditTaskTargetShift] = useState<'NONE' | CheckInShift>('NONE');

  const [activeAssignTask, setActiveAssignTask] = useState<TaskItem | null>(null);
  const [showAssignModal, setShowAssignModal] = useState<boolean>(false);
  const [showSubModal, setShowSubModal] = useState<boolean>(false);
  const [newSubName, setNewSubName] = useState<string>('');
  const [newSubShift, setNewSubShift] = useState<CheckInShift>('MID');
  const [replacingMemberId, setReplacingMemberId] = useState<string>('');

  const [newEventTitle, setNewEventTitle] = useState<string>('');
  const [newEventConfig, setNewEventConfig] = useState<'CONCERT' | 'EXPO' | 'CLASSIC COURT' | 'CUP COURT' | 'RENTAL COURT'>('CUP COURT');
  const [newEventTime, setNewEventTime] = useState<string>('7:00 PM');
  const [newEventLeads, setNewEventLeads] = useState<string>('CS: 1p-EOC | Trenton S. 6a');

  const currentEvent: CalendarEvent = eventsDatabase[activeDateKey] || {
    id: `custom-${activeDateKey}`,
    dateKey: activeDateKey,
    title: 'FROST BANK CENTER OPERATIONS & CONVERSION',
    config: 'OFF',
    isHome: false,
    time: '7:00 AM - 3:30 PM',
    resultOrTime: '7:00 AM',
    leads: 'Foreman BM / Shift Lead',
    tasks: []
  };

  useEffect(() => {
    setLeadsDraftInput(currentEvent.leads);
  }, [activeDateKey, currentEvent.leads]);

  const dayTasks = currentEvent.tasks;
  const activeTasksOnly = dayTasks.filter(t => t.status !== 'cancelled');
  const totalCount = activeTasksOnly.length;
  const completedCount = activeTasksOnly.filter(t => t.status === 'completed').length;
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  // --- REAL YOUTUBE ARENA MUSIC PLAYBACK CONTROL (AUTOPLAY ON LAUNCH + OFFICIAL YT API + INSTANT UNLOCK) ---
  const sendYouTubeCommand = (func: 'playVideo' | 'pauseVideo' | 'mute' | 'unMute' | 'setVolume', args: unknown[] = []) => {
    const player = ytPlayerRef.current;
    if (player) {
      try {
        if (func === 'setVolume' && typeof args[0] === 'number') player.setVolume?.(args[0]);
        else if (func !== 'setVolume') player[func]?.();
      } catch {}
    }
    const win = ytIframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(JSON.stringify({ event: 'command', func, args }), '*');
    } catch {}
  };

  const registerYouTubeListener = () => {
    const win = ytIframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(JSON.stringify({ event: 'listening', id: 'spurs-yt-player', channel: 'widget' }), '*');
    } catch {}
  };

  const attachOfficialYouTubePlayer = () => {
    if (typeof window === 'undefined' || !ytIframeRef.current) return;
    const ytGlobal = (window as unknown as {
      YT?: {
        Player?: new (
          el: HTMLElement | string,
          opts: {
            events?: {
              onReady?: (e: {
                target: {
                  playVideo?: () => void;
                  pauseVideo?: () => void;
                  mute?: () => void;
                  unMute?: () => void;
                  setVolume?: (vol: number) => void;
                  getPlayerState?: () => number;
                  isMuted?: () => boolean;
                  destroy?: () => void;
                };
              }) => void;
              onStateChange?: (e: { data: number }) => void;
            };
          }
        ) => typeof ytPlayerRef.current;
      };
      onYouTubeIframeAPIReady?: () => void;
    }).YT;

    if (!ytGlobal?.Player) return;

    try {
      ytPlayerRef.current?.destroy?.();
    } catch {}

    try {
      ytPlayerRef.current = new ytGlobal.Player(ytIframeRef.current, {
        events: {
          onReady: e => {
            ytPlayerRef.current = e.target;
            if (!isIntentionalPlayRef.current) return;
            e.target.setVolume?.(100);
            if (!ytMutedFallbackRef.current) {
              e.target.unMute?.();
            }
            e.target.playVideo?.();
            window.setTimeout(() => {
              if (!isIntentionalPlayRef.current) return;
              const st = e.target.getPlayerState?.();
              if (st !== 1) {
                // Browser blocked unmuted cold launch: start muted playback immediately so audio unlocks without pause on first interaction
                ytMutedFallbackRef.current = true;
                e.target.mute?.();
                e.target.playVideo?.();
              } else {
                ytMutedFallbackRef.current = false;
                ytPlayingConfirmedRef.current = true;
              }
            }, 380);
          },
          onStateChange: e => {
            if (e.data === 1) {
              ytPlayingConfirmedRef.current = true;
            } else if (e.data === 2 || e.data === -1) {
              ytPlayingConfirmedRef.current = false;
              if (e.data === 2 && isIntentionalPlayRef.current && typeof document !== 'undefined' && document.hidden) {
                window.setTimeout(() => {
                  if (isIntentionalPlayRef.current) {
                    sendYouTubeCommand('setVolume', [100]);
                    if (!ytMutedFallbackRef.current) sendYouTubeCommand('unMute');
                    sendYouTubeCommand('playVideo');
                  }
                }, 80);
              }
            }
          },
        },
      });
    } catch {}
  };

  useEffect(() => {
    ytPlayingConfirmedRef.current = false;
  }, [activeTrack.id]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const w = window as unknown as {
      YT?: { Player?: unknown };
      onYouTubeIframeAPIReady?: () => void;
    };
    const prevReady = w.onYouTubeIframeAPIReady;
    w.onYouTubeIframeAPIReady = () => {
      prevReady?.();
      attachOfficialYouTubePlayer();
    };
    if (!w.YT?.Player && !document.getElementById('yt-iframe-api-script')) {
      const script = document.createElement('script');
      script.id = 'yt-iframe-api-script';
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      document.head.appendChild(script);
    } else if (w.YT?.Player) {
      attachOfficialYouTubePlayer();
    }
    // Cold-launch periodic nudge during first 5 seconds so audio auto-starts without pressing anything whenever permitted
    let attempts = 0;
    const bootTimer = window.setInterval(() => {
      attempts += 1;
      if (!isIntentionalPlayRef.current) return;
      if (w.YT?.Player && !ytPlayerRef.current) {
        attachOfficialYouTubePlayer();
      }
      registerYouTubeListener();
      sendYouTubeCommand('setVolume', [100]);
      if (audioEnabled && !ytMutedFallbackRef.current) sendYouTubeCommand('unMute');
      sendYouTubeCommand('playVideo');
      if (ytPlayingConfirmedRef.current || attempts >= 8) {
        window.clearInterval(bootTimer);
      }
    }, 600);
    return () => {
      window.clearInterval(bootTimer);
    };
  }, [activeTrack.id]);

  useEffect(() => {
    isIntentionalPlayRef.current = audioEnabled && isMediaPlaying;
  }, [audioEnabled, isMediaPlaying]);

  useEffect(() => {
    const onYtMessage = (e: MessageEvent) => {
      if (!e.origin.includes('youtube.com')) return;
      try {
        const payload = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
        const playerState = payload?.info?.playerState ?? payload?.data;
        if (playerState === 1) {
          ytPlayingConfirmedRef.current = true;
        } else if (playerState === 2 || playerState === -1) {
          ytPlayingConfirmedRef.current = false;
          if (playerState === 2 && isIntentionalPlayRef.current && typeof document !== 'undefined' && document.hidden) {
            window.setTimeout(() => {
              if (isIntentionalPlayRef.current) {
                sendYouTubeCommand('setVolume', [100]);
                sendYouTubeCommand('unMute');
                sendYouTubeCommand('playVideo');
              }
            }, 80);
          }
        }
      } catch {}
    };
    window.addEventListener('message', onYtMessage);
    return () => window.removeEventListener('message', onYtMessage);
  }, []);

  useEffect(() => {
    const syncBackgroundKeepAlive = () => {
      const el = bgKeepAliveAudioRef.current;
      if (!el) return;
      if (audioEnabled && isMediaPlaying) {
        el.volume = 0.001;
        void el.play().catch(() => {});
      } else {
        el.pause();
      }
    };

    const unlockMedia = () => {
      ytMutedFallbackRef.current = false;
      setHasMediaGesture(true);
      syncBackgroundKeepAlive();
      if (isMediaPlaying) {
        sendYouTubeCommand('setVolume', [100]);
        sendYouTubeCommand(audioEnabled ? 'unMute' : 'mute');
        sendYouTubeCommand('playVideo');
      }
    };

    const keepPlayingOnWindowSwitch = () => {
      if (!isIntentionalPlayRef.current) return;
      syncBackgroundKeepAlive();
      sendYouTubeCommand('setVolume', [100]);
      if (!ytMutedFallbackRef.current) sendYouTubeCommand('unMute');
      sendYouTubeCommand('playVideo');
    };

    window.addEventListener('pointerdown', unlockMedia, { capture: true });
    window.addEventListener('touchstart', unlockMedia, { capture: true, passive: true });
    window.addEventListener('click', unlockMedia, { capture: true });
    window.addEventListener('keydown', unlockMedia, { capture: true });
    document.addEventListener('visibilitychange', keepPlayingOnWindowSwitch);
    window.addEventListener('blur', keepPlayingOnWindowSwitch);
    window.addEventListener('pagehide', keepPlayingOnWindowSwitch);
    return () => {
      window.removeEventListener('pointerdown', unlockMedia, { capture: true });
      window.removeEventListener('touchstart', unlockMedia, { capture: true });
      window.removeEventListener('click', unlockMedia, { capture: true });
      window.removeEventListener('keydown', unlockMedia, { capture: true });
      document.removeEventListener('visibilitychange', keepPlayingOnWindowSwitch);
      window.removeEventListener('blur', keepPlayingOnWindowSwitch);
      window.removeEventListener('pagehide', keepPlayingOnWindowSwitch);
    };
  }, [audioEnabled, isMediaPlaying]);

  useEffect(() => {
    sendYouTubeCommand('setVolume', [100]);
    if (!audioEnabled) {
      sendYouTubeCommand('mute');
    } else if (!ytMutedFallbackRef.current || hasMediaGesture) {
      ytMutedFallbackRef.current = false;
      sendYouTubeCommand('unMute');
    }
    sendYouTubeCommand(isMediaPlaying ? 'playVideo' : 'pauseVideo');

    const el = bgKeepAliveAudioRef.current;
    if (el) {
      if (audioEnabled && isMediaPlaying && hasMediaGesture) {
        el.volume = 0.001;
        void el.play().catch(() => {});
      } else {
        el.pause();
      }
    }

    if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: activeChannel ? activeChannel.name : activeTrack.title,
          artist: activeChannel ? activeChannel.info : activeTrack.subtitle,
          album: 'San Antonio Spurs • Frost Bank Center',
        });
        navigator.mediaSession.playbackState =
          audioEnabled && isMediaPlaying ? 'playing' : 'paused';
        navigator.mediaSession.setActionHandler('play', () => {
          setHasMediaGesture(true);
          setAudioEnabled(true);
          setIsMediaPlaying(true);
          sendYouTubeCommand('setVolume', [100]);
          sendYouTubeCommand('unMute');
          sendYouTubeCommand('playVideo');
        });
        navigator.mediaSession.setActionHandler('pause', () => {
          setIsMediaPlaying(false);
          sendYouTubeCommand('pauseVideo');
        });
        navigator.mediaSession.setActionHandler('previoustrack', () => {
          cycleTrack(-1);
        });
        navigator.mediaSession.setActionHandler('nexttrack', () => {
          cycleTrack(1);
        });
      } catch {}
    }
  }, [audioEnabled, isMediaPlaying, hasMediaGesture, activeTrack, activeChannel]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        void audioRef.current.close().catch(() => {});
        audioRef.current = null;
      }
    };
  }, []);

  const activateMediaFromGesture = (trackOverride?: TrackItem) => {
    if (trackOverride) {
      setActiveTrack(trackOverride);
      setActiveChannel(null);
    }
    setHasMediaGesture(true);
    setAudioEnabled(true);
    setIsMediaPlaying(true);
  };

  const toggleAudioMute = () => {
    setHasMediaGesture(true);
    setAudioEnabled(prev => {
      const next = !prev;
      if (next && !isMediaPlaying) {
        setIsMediaPlaying(true);
      }
      return next;
    });
  };

  const cycleTrack = (dir: -1 | 1) => {
    const idx = TRACKS.findIndex(t => t.id === activeTrack.id);
    const nextIdx = ((idx === -1 ? 0 : idx) + dir + TRACKS.length) % TRACKS.length;
    activateMediaFromGesture(TRACKS[nextIdx]);
    playSound('click');
  };

  // --- AUDIO ENGINE (INCLUDES DEDICATED TWO-TONE DISPATCH "DING") ---
  const audioRef = useRef<AudioContext | null>(null);
  const playSound = (type: 'thump' | 'click' | 'swish' | 'brick' | 'enter' | 'ding') => {
    if (!audioEnabled || typeof window === 'undefined') return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!audioRef.current) audioRef.current = new AudioCtx();
      const ctx = audioRef.current;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }

      if (type === 'ding') {
        const now = ctx.currentTime;
        [880, 1174.66].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + idx * 0.13);
          gain.gain.setValueAtTime(0.001, now + idx * 0.13);
          gain.gain.exponentialRampToValueAtTime(0.28, now + idx * 0.13 + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.13 + 0.42);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + idx * 0.13);
          osc.stop(now + idx * 0.13 + 0.45);
        });
        return;
      }

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      if (type === 'swish' || type === 'enter') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523.25, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.18);
        gain.gain.setValueAtTime(0.25, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.32);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.32);
      } else if (type === 'brick') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(135, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(45, ctx.currentTime + 0.24);
        gain.gain.setValueAtTime(0.32, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.26);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.26);
      } else {
        const freq = type === 'click' ? 260 : 95;
        const dur = type === 'click' ? 0.035 : 0.08;
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(28, ctx.currentTime + dur);
        gain.gain.setValueAtTime(0.16, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + dur);
      }
    } catch {}
  };

  // Trigger Ding & Banner Automatically When Active User Has an Un-Dinged Personal or Shift Assignment
  useEffect(() => {
    if (appStage !== 'ACTIVE_APP') return;
    const pendingDing = userNotifications.find(
      n =>
        (n.targetUserId === currentUserId || (n.targetShift && n.targetShift === currentUser.shift)) &&
        !n.dingPlayedForUserIds.includes(currentUserId)
    );
    if (pendingDing) {
      playSound('ding');
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate([80, 60, 120]);
      }
      setActiveToastNotif(pendingDing);
      setUserNotifications(prev =>
        prev.map(n =>
          n.id === pendingDing.id
            ? { ...n, dingPlayedForUserIds: [...n.dingPlayedForUserIds, currentUserId] }
            : n
        )
      );
      const timer = setTimeout(() => {
        setActiveToastNotif(prev => (prev?.id === pendingDing.id ? null : prev));
      }, 6500);
      return () => clearTimeout(timer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUserId, currentUser.shift, appStage, userNotifications]);

  const logAudit = (action: string, target: string) => {
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    setAuditLog(prev => [
      {
        id: `aud-${Date.now()}`,
        operator: currentUser.name,
        shift: currentUser.shift,
        action,
        target,
        timestamp: timeStr
      },
      ...prev.slice(0, 14)
    ]);
  };

  // =========================================================================
  // PERSISTENT AMBIENT GOLD & SPURS DUST + SMOKE IN ACTIVE APP (THEME-AWARE)
  // =========================================================================
  useEffect(() => {
    if (appStage !== 'ACTIVE_APP') return;
    const canvas = activeAmbientCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const makeRadialSprite = (stops: Array<[number, string]>, sz = 64) => {
      const c = document.createElement('canvas');
      c.width = sz;
      c.height = sz;
      const gCtx = c.getContext('2d')!;
      const half = sz / 2;
      const grad = gCtx.createRadialGradient(half, half, 0, half, half, half);
      stops.forEach(([o, col]) => grad.addColorStop(o, col));
      gCtx.fillStyle = grad;
      gCtx.fillRect(0, 0, sz, sz);
      return c;
    };

    const silverOrbSprite = makeRadialSprite([
      [0, 'rgba(255, 255, 255, 0.96)'],
      [0.35, 'rgba(196, 206, 212, 0.6)'],
      [0.7, 'rgba(148, 163, 184, 0.16)'],
      [1, 'rgba(0, 0, 0, 0)'],
    ]);
    const smokeSprite = makeRadialSprite([
      [0, isFiesta ? 'rgba(0, 178, 169, 0.14)' : 'rgba(196, 206, 212, 0.16)'],
      [0.45, isFiesta ? 'rgba(239, 66, 111, 0.08)' : 'rgba(148, 163, 184, 0.08)'],
      [1, 'rgba(0, 0, 0, 0)'],
    ], 128);

    const motes = Array.from({ length: 38 }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vy: -0.18 - Math.random() * 0.3,
      vx: (Math.random() - 0.5) * 0.15,
      size: 5 + Math.random() * 11,
      phase: Math.random() * Math.PI * 2,
      idx: i
    }));

    const smokePuffs = Array.from({ length: 12 }, (_, i) => ({
      side: i % 2 === 0 ? -1 : 1,
      y: Math.random() * height,
      vy: -0.35 - Math.random() * 0.35,
      size: 75 + Math.random() * 80,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.18 + Math.random() * 0.2,
    }));

    const onResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', onResize);

    let t = 0;
    const renderDust = () => {
      ctx.clearRect(0, 0, width, height);
      t += 0.016;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      smokePuffs.forEach(p => {
        p.y += p.vy;
        if (p.y < -p.size) p.y = height + p.size * 0.5;
        const baseX = p.side < 0 ? 18 : width - 18;
        const swayX = Math.sin(p.y * 0.008 + t + p.phase) * 18 * -p.side;
        const fade = Math.sin(Math.max(0, Math.min(1, p.y / height)) * Math.PI);
        ctx.globalAlpha = p.alpha * fade;
        ctx.drawImage(smokeSprite, baseX + swayX - p.size / 2, p.y - p.size / 2, p.size, p.size);
      });
      ctx.restore();

      motes.forEach(m => {
        m.y += m.vy;
        m.x += m.vx + Math.sin(t + m.phase) * 0.08;
        if (m.y < -20) m.y = height + 20;
        if (m.x < -20) m.x = width + 20;
        if (m.x > width + 20) m.x = -20;

        const alpha = 0.25 + 0.55 * Math.abs(Math.sin(t * 2.1 + m.phase));
        if (isFiesta && m.idx % 3 !== 2) {
          ctx.fillStyle =
            m.idx % 3 === 0
              ? `rgba(0, 178, 169, ${alpha})`
              : `rgba(239, 66, 111, ${alpha})`;
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.size * 0.22, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.drawImage(silverOrbSprite, m.x - m.size / 2, m.y - m.size / 2, m.size, m.size);
          ctx.restore();
        }
      });

      animId = requestAnimationFrame(renderDust);
    };

    renderDust();
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
    };
  }, [appStage, isFiesta]);

  // =========================================================================
  // STAGE 1A: 3D FIESTA 3-STRIPE SPURS U-SPUR CREST + PILING BASKETBALLS
  // =========================================================================
  useEffect(() => {
    if (appStage !== 'VAULT_TRIGGER' || !vaultThreeRef.current) return;
    const { cleanup } = mountVaultTriggerScene(vaultThreeRef.current, () => {
      playSound('thump');
    });
    return cleanup;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appStage]);

  // =========================================================================
  // STAGE 1B: 5 LARRY O'BRIEN CHAMPIONSHIP TROPHIES + 48 SPURS BASKETBALLS
  // =========================================================================
  useEffect(() => {
    if (appStage !== 'TROPHY_REVEAL' || !trophyThreeRef.current) return;
    const { cleanup } = mountTrophyRevealScene(trophyThreeRef.current, () => {
      playSound('thump');
    });
    return cleanup;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appStage]);

  // =========================================================================
  // SPURS CHOREOGRAPHED ATMOSPHERE ENGINE (GOLDEN APPLE VIDEO CHOREOGRAPHY):
  // Multi-strand left/right curling smoke ribbons + 3.8s expanding energy halo
  // + radial smoke burst + diagonal light sweep + 4-point stars & bokeh dust
  // Colored uniformly in Spurs Silver, White, and subtle Fiesta Teal/Pink/Gold
  // =========================================================================
  useEffect(() => {
    if (appStage !== 'VAULT_TRIGGER' && appStage !== 'TROPHY_REVEAL' && appStage !== 'ROSTER_CARDS') return;

    const canvas = vortexCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const makeRadialSprite = (stops: Array<[number, string]>, size = 128) => {
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const sCtx = c.getContext('2d')!;
      const half = size / 2;
      const g = sCtx.createRadialGradient(half, half, 0, half, half, half);
      stops.forEach(([o, col]) => g.addColorStop(o, col));
      sCtx.fillStyle = g;
      sCtx.fillRect(0, 0, size, size);
      return c;
    };

    const makeStarSprite = (coreColor: string, glowColor: string, size = 96) => {
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const sCtx = c.getContext('2d')!;
      const half = size / 2;

      const glow = sCtx.createRadialGradient(half, half, 0, half, half, half);
      glow.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
      glow.addColorStop(0.24, glowColor);
      glow.addColorStop(0.58, 'rgba(196, 206, 212, 0.14)');
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      sCtx.fillStyle = glow;
      sCtx.fillRect(0, 0, size, size);

      sCtx.fillStyle = coreColor;
      sCtx.beginPath();
      sCtx.moveTo(half, half - half * 0.88);
      sCtx.quadraticCurveTo(half + 2.5, half - 2.5, half + half * 0.88, half);
      sCtx.quadraticCurveTo(half + 2.5, half + 2.5, half, half + half * 0.88);
      sCtx.quadraticCurveTo(half - 2.5, half + 2.5, half - half * 0.88, half);
      sCtx.quadraticCurveTo(half - 2.5, half - 2.5, half, half - half * 0.88);
      sCtx.closePath();
      sCtx.fill();
      return c;
    };

    const makeSmokePuffSprite = (innerColor: string, outerColor: string, size = 160) => {
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const sCtx = c.getContext('2d')!;
      const blobs = [
        { x: 0.5, y: 0.5, r: 0.45, a: 0.22 },
        { x: 0.38, y: 0.44, r: 0.32, a: 0.16 },
        { x: 0.62, y: 0.55, r: 0.34, a: 0.16 },
        { x: 0.48, y: 0.62, r: 0.28, a: 0.14 },
      ];
      blobs.forEach(b => {
        const gx = b.x * size;
        const gy = b.y * size;
        const gr = b.r * size;
        const g = sCtx.createRadialGradient(gx, gy, 0, gx, gy, gr);
        g.addColorStop(0, innerColor.replace('{A}', String(b.a)));
        g.addColorStop(0.45, outerColor.replace('{A}', String(b.a * 0.55)));
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        sCtx.fillStyle = g;
        sCtx.fillRect(0, 0, size, size);
      });
      return c;
    };

    const bokehSilver = makeRadialSprite([
      [0, 'rgba(255, 255, 255, 1)'],
      [0.24, 'rgba(226, 232, 240, 0.88)'],
      [0.58, 'rgba(148, 163, 184, 0.28)'],
      [1, 'rgba(0, 0, 0, 0)'],
    ], 64);
    const bokehTeal = makeRadialSprite([
      [0, 'rgba(255, 255, 255, 0.95)'],
      [0.28, 'rgba(0, 178, 169, 0.78)'],
      [0.62, 'rgba(0, 178, 169, 0.2)'],
      [1, 'rgba(0, 0, 0, 0)'],
    ], 64);
    const bokehPink = makeRadialSprite([
      [0, 'rgba(255, 255, 255, 0.95)'],
      [0.28, 'rgba(239, 66, 111, 0.78)'],
      [0.62, 'rgba(239, 66, 111, 0.2)'],
      [1, 'rgba(0, 0, 0, 0)'],
    ], 64);
    const bokehFiestaGold = makeRadialSprite([
      [0, 'rgba(255, 255, 255, 0.95)'],
      [0.28, 'rgba(255, 205, 0, 0.78)'],
      [0.62, 'rgba(255, 205, 0, 0.2)'],
      [1, 'rgba(0, 0, 0, 0)'],
    ], 64);

    const starSilver = makeStarSprite('#FFFFFF', 'rgba(196, 206, 212, 0.58)', 96);
    const starTeal = makeStarSprite('#F0FDFA', 'rgba(0, 178, 169, 0.52)', 96);
    const starPink = makeStarSprite('#FFF1F2', 'rgba(239, 66, 111, 0.52)', 96);

    const smokeSilver = makeSmokePuffSprite('rgba(226, 232, 240, {A})', 'rgba(148, 163, 184, {A})', 160);
    const smokeTeal = makeSmokePuffSprite('rgba(0, 178, 169, {A})', 'rgba(196, 206, 212, {A})', 160);
    const smokePink = makeSmokePuffSprite('rgba(239, 66, 111, {A})', 'rgba(196, 206, 212, {A})', 160);

    // 84-Particle Spurs Stardust Field (Silver/White Bokeh & 4-Point Stars + Fiesta Accents)
    const dustParticles = Array.from({ length: 84 }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vy: -0.18 - Math.random() * 0.38,
      vx: (Math.random() - 0.5) * 0.14,
      swayAmp: 0.15 + Math.random() * 0.3,
      size: i % 2 === 0 ? 5 + Math.random() * 11 : 7 + Math.random() * 14,
      phase: Math.random() * Math.PI * 2,
      speed: 1.5 + Math.random() * 2.2,
      isStar: i % 2 === 1,
      accentIdx: i % 10, // majority crisp silver/white, ~30% subtle Fiesta Teal/Pink/Gold
      baseAlpha: 0.35 + Math.random() * 0.55,
    }));

    // Edge rising volumetric smoke billows along left & right borders
    const edgeBillows = Array.from({ length: 24 }, (_, i) => ({
      side: i % 2 === 0 ? -1 : 1,
      xFrac: 0.04 + Math.random() * 0.09,
      y: Math.random() * height,
      vy: -0.45 - Math.random() * 0.45,
      size: 90 + Math.random() * 115,
      phase: Math.random() * Math.PI * 2,
      swayFreq: 0.007 + Math.random() * 0.005,
      alpha: 0.24 + Math.random() * 0.24,
      tint: i % 5 === 0 ? smokeTeal : i % 5 === 3 ? smokePink : smokeSilver,
    }));

    const onResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', onResize);

    const isRosterCards = appStage === 'ROSTER_CARDS';
    const isTrophyReveal = appStage === 'TROPHY_REVEAL';
    const CYCLE_SEC = 3.8;
    let t = 0;

    const renderVortex = () => {
      ctx.clearRect(0, 0, width, height);
      t += 0.0166;

      const minDim = Math.min(width, height);
      const cx = width * 0.5;
      const cy = isTrophyReveal ? height * 0.53 : height * 0.48;
      const cycle = (t % CYCLE_SEC) / CYCLE_SEC;

      // 1. Continuous Multi-Strand Spurs Silver & Fiesta Smoke Tendrils Curling Up Left & Right Edges
      const drawSmokeStrand = (
        baseX: number,
        dir: number,
        phaseOffset: number,
        amp: number,
        outerW: number,
        innerW: number,
        alphaScale: number,
        outerRgb: string,
        midRgb: string
      ) => {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        ctx.beginPath();
        const step = 18;
        for (let y = height + 20; y >= -20; y -= step) {
          const wave1 = Math.sin(y * 0.009 - t * 1.45 + phaseOffset) * amp * dir;
          const wave2 = Math.cos(y * 0.017 - t * 2.1 + phaseOffset * 1.3) * (amp * 0.42) * dir;
          const centerPull = Math.exp(-Math.pow((y - cy) / (height * 0.34), 2)) * (amp * 0.65) * dir;
          const px = baseX + wave1 + wave2 + centerPull;
          if (y === height + 20) ctx.moveTo(px, y);
          else ctx.lineTo(px, y);
        }

        // Wide translucent mist body
        ctx.strokeStyle = `rgba(${outerRgb}, ${0.14 * alphaScale})`;
        ctx.lineWidth = outerW;
        ctx.stroke();

        // Mid silk tendril fold
        ctx.strokeStyle = `rgba(${midRgb}, ${0.18 * alphaScale})`;
        ctx.lineWidth = outerW * 0.45;
        ctx.stroke();

        // Crisp Platinum-White filament core
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.22 * alphaScale})`;
        ctx.lineWidth = innerW;
        ctx.stroke();
        ctx.restore();
      };

      const edgeOffset = Math.max(24, width * 0.065);
      // Left 3 intertwined strands (Silver Mist + subtle Fiesta Teal accent strand)
      drawSmokeStrand(edgeOffset * 0.72, 1, 0.0, 22, 26, 3.2, 1.0, '196, 206, 212', '226, 232, 240');
      drawSmokeStrand(edgeOffset * 1.12, 1, 1.8, 28, 18, 2.2, 0.85, '0, 178, 169', '196, 206, 212');
      drawSmokeStrand(edgeOffset * 0.45, 1, 3.4, 16, 14, 1.8, 0.75, '203, 213, 225', '248, 250, 252');
      // Right 3 intertwined strands (Silver Mist + subtle Fiesta Pink accent strand)
      drawSmokeStrand(width - edgeOffset * 0.72, -1, 0.7, 22, 26, 3.2, 1.0, '196, 206, 212', '226, 232, 240');
      drawSmokeStrand(width - edgeOffset * 1.12, -1, 2.5, 28, 18, 2.2, 0.85, '239, 66, 111', '196, 206, 212');
      drawSmokeStrand(width - edgeOffset * 0.45, -1, 4.1, 16, 14, 1.8, 0.75, '203, 213, 225', '248, 250, 252');

      // Rising soft volumetric smoke puffs along both edges
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      edgeBillows.forEach(b => {
        b.y += b.vy;
        if (b.y < -b.size) {
          b.y = height + b.size * 0.6;
        }
        const bx = b.side < 0 ? width * b.xFrac : width * (1 - b.xFrac);
        const sway = Math.sin(b.y * b.swayFreq - t * 1.1 + b.phase) * 20 * -b.side;
        const vertFade = Math.sin(Math.max(0, Math.min(1, b.y / height)) * Math.PI);
        ctx.globalAlpha = b.alpha * vertFade;
        ctx.drawImage(b.tint, bx + sway - b.size / 2, b.y - b.size / 2, b.size, b.size);
      });
      ctx.restore();

      // 2. Synchronized Expanding Silver Energy Ring + Swirling Radial Smoke Burst (3.8s Cycle)
      if (!isRosterCards && cycle > 0.04 && cycle < 0.74) {
        const ringP = (cycle - 0.04) / 0.7;
        const easeOut = 1 - Math.pow(1 - ringP, 2.2);
        const ringRadius = minDim * (0.17 + easeOut * 0.28);
        const ringAlpha = Math.sin(ringP * Math.PI);

        // Radial Swirling Smoke Ring Puff Cloud around the Halo
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const PUFFS = 16;
        for (let i = 0; i < PUFFS; i++) {
          const ang = (i / PUFFS) * Math.PI * 2 + ringP * 0.55;
          const wobble = Math.sin(ang * 3 + t * 2.2) * 10;
          const px = cx + Math.cos(ang) * (ringRadius + wobble);
          const py = cy + Math.sin(ang) * (ringRadius + wobble);
          const puffSize = minDim * (0.24 + ringP * 0.14);
          ctx.globalAlpha = ringAlpha * 0.42;
          const puffSprite = i % 4 === 1 ? smokeTeal : i % 4 === 3 ? smokePink : smokeSilver;
          ctx.drawImage(puffSprite, px - puffSize / 2, py - puffSize / 2, puffSize, puffSize);
        }
        ctx.restore();

        // Luminous Silver-White Energy Halo Ring
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.beginPath();
        ctx.arc(cx, cy, ringRadius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255, 255, 255, ${ringAlpha * 0.8})`;
        ctx.lineWidth = 3.5;
        ctx.shadowColor = '#C4CED4';
        ctx.shadowBlur = 28;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(cx, cy, ringRadius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(196, 206, 212, ${ringAlpha * 0.36})`;
        ctx.lineWidth = 14;
        ctx.shadowBlur = 0;
        ctx.stroke();
        ctx.restore();
      }

      // 3. Diagonal Bright Silver-White Light Beam Sweep Across Centerpiece
      if (!isRosterCards && cycle > 0.12 && cycle < 0.62) {
        const sweepP = (cycle - 0.12) / 0.5;
        const sweepAlpha = Math.sin(sweepP * Math.PI) * 0.88;
        const sweepTravel = (sweepP - 0.5) * minDim * 0.72;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.beginPath();
        ctx.arc(cx, cy, minDim * 0.36, 0, Math.PI * 2);
        ctx.clip();

        ctx.translate(cx + sweepTravel * 0.72, cy - sweepTravel * 0.52);
        ctx.rotate(-0.66);
        const beamW = minDim * 0.14;
        const beamH = minDim * 0.85;
        const beamGrad = ctx.createLinearGradient(-beamW, 0, beamW, 0);
        beamGrad.addColorStop(0, 'rgba(196, 206, 212, 0)');
        beamGrad.addColorStop(0.28, `rgba(226, 232, 240, ${0.32 * sweepAlpha})`);
        beamGrad.addColorStop(0.5, `rgba(255, 255, 255, ${0.72 * sweepAlpha})`);
        beamGrad.addColorStop(0.72, `rgba(226, 232, 240, ${0.32 * sweepAlpha})`);
        beamGrad.addColorStop(1, 'rgba(196, 206, 212, 0)');
        ctx.fillStyle = beamGrad;
        ctx.fillRect(-beamW, -beamH / 2, beamW * 2, beamH);
        ctx.restore();
      }

      // 4. Crisp Upper-Left & Top Crest 4-Point Star Flares
      if (!isRosterCards) {
        const flare1 = 0.25 + 0.75 * Math.pow(Math.max(0, Math.sin(t * 1.65)), 2);
        const flare2 = 0.2 + 0.8 * Math.pow(Math.max(0, Math.sin(t * 1.65 + 1.9)), 2);
        const f1Size = minDim * (0.14 + flare1 * 0.08);
        const f2Size = minDim * (0.11 + flare2 * 0.07);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = flare1 * 0.92;
        ctx.drawImage(
          starSilver,
          cx - minDim * 0.16 - f1Size / 2,
          cy - minDim * 0.15 - f1Size / 2,
          f1Size,
          f1Size
        );
        ctx.globalAlpha = flare2 * 0.88;
        ctx.drawImage(
          starSilver,
          cx + minDim * 0.05 - f2Size / 2,
          cy - minDim * 0.22 - f2Size / 2,
          f2Size,
          f2Size
        );
        ctx.restore();
      }

      // 5. Dense Spurs Silver & Fiesta Dust Field (Bokeh Orbs + Twinkling 4-Point Stars)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      dustParticles.forEach(p => {
        p.y += p.vy;
        p.x += p.vx + Math.sin(t * 1.2 + p.phase) * p.swayAmp;
        if (p.y < -20) {
          p.y = height + 20;
          p.x = Math.random() * width;
        }
        if (p.x < -20) p.x = width + 20;
        if (p.x > width + 20) p.x = -20;

        const twinkle = 0.28 + 0.72 * Math.pow(0.5 + 0.5 * Math.sin(t * p.speed + p.phase), 2);
        const drawSize = p.size * (0.75 + twinkle * 0.4);
        ctx.globalAlpha = p.baseAlpha * twinkle;

        let sprite = p.isStar ? starSilver : bokehSilver;
        if (p.accentIdx === 1) sprite = p.isStar ? starTeal : bokehTeal;
        else if (p.accentIdx === 4) sprite = p.isStar ? starPink : bokehPink;
        else if (p.accentIdx === 7 && !p.isStar) sprite = bokehFiestaGold;

        ctx.drawImage(
          sprite,
          p.x - drawSize / 2,
          p.y - drawSize / 2,
          drawSize,
          drawSize
        );
      });
      ctx.restore();

      animId = requestAnimationFrame(renderVortex);
    };

    renderVortex();
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
    };
  }, [appStage]);

  // =========================================================================
  // STAGE 3: REAL-TIME 3D WEBGL BASKETBALL HOOP & SHOT ARC IN TASK HUD
  // =========================================================================
  useEffect(() => {
    if (appStage !== 'ACTIVE_APP' || activeHub !== 'TASKS' || !hoopThreeRef.current) return;
    const { triggerShot, cleanup } = mountStrikeHoopScene(hoopThreeRef.current);
    shotTriggerRef.current = triggerShot;
    return () => {
      shotTriggerRef.current = null;
      cleanup();
    };
  }, [appStage, activeHub]);

  // --- HORIZONTAL RIGHT-TO-LEFT TOUCH/MOUSE DRAG CARD CONTROLS ---
  const CARD_STEP_PX = 215;

  const handleRosterSearchChange = (nextQuery: string) => {
    setRosterSearchQuery(nextQuery);
    const trimmed = nextQuery.trim().toLowerCase();
    if (!trimmed) {
      const currentIdx = Math.max(0, effectiveRoster.findIndex(m => m.id === currentUserId));
      setCardOffset(currentIdx);
      dragBaseOffsetRef.current = currentIdx;
      return;
    }

    const matches = effectiveRoster.filter(member =>
      member.name.toLowerCase().includes(trimmed) ||
      member.role.toLowerCase().includes(trimmed) ||
      member.category.toLowerCase().includes(trimmed) ||
      member.shift.toLowerCase().includes(trimmed) ||
      member.callTime.toLowerCase().includes(trimmed)
    );
    setCardOffset(0);
    dragBaseOffsetRef.current = 0;
    if (matches[0]) {
      setCurrentUserId(matches[0].id);
      setSelectedLoginShift(toCheckInShift(matches[0].shift));
    }
  };

  const handleCardDragStart = (clientX: number) => {
    if (filteredRoster.length === 0) return;
    dragStartXRef.current = clientX;
    dragBaseOffsetRef.current = cardOffset;
    setIsDraggingCard(true);
  };

  const handleCardDragMove = (clientX: number) => {
    if (dragStartXRef.current === null || filteredRoster.length === 0) return;
    const deltaX = clientX - dragStartXRef.current;
    const rawIndex = dragBaseOffsetRef.current - deltaX / CARD_STEP_PX;
    const clamped = Math.max(-0.35, Math.min(filteredRoster.length - 0.65, rawIndex));
    setCardOffset(clamped);

    const nearest = Math.max(0, Math.min(filteredRoster.length - 1, Math.round(clamped)));
    if (filteredRoster[nearest] && filteredRoster[nearest].id !== currentUserId) {
      setCurrentUserId(filteredRoster[nearest].id);
      setSelectedLoginShift(toCheckInShift(filteredRoster[nearest].shift));
      playSound('click');
      if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(8);
    }
  };

  const handleCardDragEnd = () => {
    if (dragStartXRef.current === null) return;
    dragStartXRef.current = null;
    setIsDraggingCard(false);
    if (filteredRoster.length === 0) return;
    const snapped = Math.max(0, Math.min(filteredRoster.length - 1, Math.round(cardOffset)));
    setCardOffset(snapped);
    dragBaseOffsetRef.current = snapped;

    if (filteredRoster[snapped]) {
      setCurrentUserId(filteredRoster[snapped].id);
      setSelectedLoginShift(toCheckInShift(filteredRoster[snapped].shift));
    }
  };

  const selectCardByIndex = (idx: number) => {
    if (filteredRoster.length === 0) return;
    const clamped = Math.max(0, Math.min(filteredRoster.length - 1, idx));
    setCardOffset(clamped);
    dragBaseOffsetRef.current = clamped;
    if (filteredRoster[clamped]) {
      setCurrentUserId(filteredRoster[clamped].id);
      setSelectedLoginShift(toCheckInShift(filteredRoster[clamped].shift));
      playSound('click');
    }
  };

  // --- CREW CHECK-IN HANDLERS ---
  const handleCrewCheckIn = (memberId: string, shiftBlock: CheckInShift) => {
    const targetMember = effectiveRoster.find(m => m.id === memberId);
    setActiveRoster(prev =>
      prev.map(m =>
        m.id === memberId
          ? {
              ...m,
              shift: shiftBlock,
              callTime: targetMember?.shift === shiftBlock && targetMember.callTime !== 'OFF TODAY' && targetMember.callTime !== 'CALL-IN OUT TODAY'
                ? targetMember.callTime
                : DEFAULT_CALL_TIMES[shiftBlock],
              isOnFloor: true,
              isCallInOut: false
            }
          : m
      )
    );
    setDateScheduleOverrides(prev => {
      const dayMap = { ...(prev[activeDateKey] || {}) };
      const existing = dayMap[memberId];
      if (existing && (existing.shift === 'OFF' || existing.shift === 'CALL-IN' || existing.shift !== shiftBlock)) {
        dayMap[memberId] = {
          shift: shiftBlock,
          callTime: DEFAULT_CALL_TIMES[shiftBlock],
          isCallInOut: false,
          replacedBy: existing.replacedBy
        };
        return { ...prev, [activeDateKey]: dayMap };
      }
      return prev;
    });
    setCurrentUserId(memberId);
    if (targetMember) {
      logAudit('CHECKED IN', `${shiftBlock} SHIFT FLOOR`);
    }
    playSound('enter');
  };

  const toggleMemberCheckInStatus = (memberId: string, shiftOverride?: CheckInShift) => {
    const memberObj = effectiveRoster.find(m => m.id === memberId);
    if (!isManager && memberId !== currentUser.id) {
      setShowAdminPinModal(true);
      return;
    }
    const nextFloorCheck = shiftOverride ? true : !(memberObj?.isOnFloor);
    const outStamp = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    setActiveRoster(prev =>
      prev.map(m => {
        if (m.id !== memberId) return m;
        const resolvedShift = shiftOverride || toCheckInShift(memberObj?.shift || m.shift);
        const nextFloor = shiftOverride ? true : !m.isOnFloor;
        return {
          ...m,
          shift: resolvedShift,
          isOnFloor: nextFloor,
          checkedOutAt: nextFloor ? undefined : outStamp,
          isCallInOut: nextFloor ? false : m.isCallInOut
        };
      })
    );
    if (memberObj) {
      logAudit(nextFloorCheck ? 'CHECKED IN' : 'CHECKED OUT', `${memberObj.name} (${nextFloorCheck ? 'ON FLOOR' : outStamp})`);
    }
    playSound('click');
  };

  const openProfileModal = () => {
    setProfileName(currentUser.name);
    setProfilePhone(currentUser.phone || '');
    setProfileShift(toCheckInShift(currentUser.shift));
    setShowProfileModal(true);
  };

  const handleSaveProfile = () => {
    if (!profileName.trim()) return;
    const upper = profileName.trim().toUpperCase();
    const cleanPhone = profilePhone.trim();
    const found = activeRoster.find(r => r.name === upper || (cleanPhone && r.phone === cleanPhone));
    if (found) {
      setActiveRoster(prev =>
        prev.map(r =>
          r.id === found.id
            ? { ...r, name: upper, phone: cleanPhone || r.phone, shift: profileShift, isOnFloor: true, checkedOutAt: undefined }
            : r
        )
      );
      setCurrentUserId(found.id);
      logAudit('PROFILE SYNC', `${upper} • ${profileShift}`);
    } else {
      const id = `u-${Date.now()}`;
      setActiveRoster(prev => [
        ...prev,
        {
          id,
          name: upper,
          role: 'CREW',
          category: 'CREW',
          shift: profileShift,
          callTime: DEFAULT_CALL_TIMES[profileShift],
          phone: cleanPhone || undefined,
          isOnFloor: true
        }
      ]);
      setCurrentUserId(id);
      logAudit('NEW CREW LOGIN', `${upper} • ${profileShift}`);
    }
    setShowProfileModal(false);
    playSound('enter');
  };

  const handleToggleSelfFloorStatus = () => {
    toggleMemberCheckInStatus(currentUser.id);
  };

  // --- MANAGER-ONLY 2-WEEK SCHEDULE, CALL-IN & LEAD ASSIGNMENT HANDLERS ---
  const openManagerModal = (target: 'SCHEDULE_EDITOR' | 'DISPATCH' | 'SUB') => {
    if (!isManager) {
      setPendingManagerModal(target);
      setShowAdminPinModal(true);
      return;
    }
    if (target === 'SCHEDULE_EDITOR') {
      setScheduleSearchFilter('');
      setShowScheduleEditorModal(true);
    } else if (target === 'DISPATCH') {
      setUploadSelectedDay(selectedDay);
      setUploadSelectedMonth(selectedMonth);
      setUploadSelectedYear(selectedYear);
      setShowUploadModal(true);
    } else if (target === 'SUB') {
      setShowSubModal(true);
    }
  };

  const handleUpdateMemberScheduleForDate = (
    memberId: string,
    newShift: ShiftBlock,
    newCallTime: string,
    isCallInOut = false,
    callInReason?: string,
    replacedBy?: string
  ) => {
    if (!isManager) return;
    setDateScheduleOverrides(prev => ({
      ...prev,
      [activeDateKey]: {
        ...(prev[activeDateKey] || {}),
        [memberId]: {
          shift: newShift,
          callTime: newCallTime.trim() || DEFAULT_CALL_TIMES[newShift],
          isCallInOut: isCallInOut || newShift === 'CALL-IN',
          callInReason: callInReason?.trim() ? callInReason.trim().toUpperCase() : undefined,
          replacedBy: replacedBy?.trim() ? replacedBy.trim().toUpperCase() : undefined
        }
      }
    }));
    const member = activeRoster.find(m => m.id === memberId);
    if (member) {
      logAudit(
        isCallInOut || newShift === 'CALL-IN' ? 'UPDATED CALL-IN' : 'UPDATED SHIFT',
        `${member.name}: ${newShift} (${selectedDay} ${MONTH_NAMES[selectedMonth].slice(0, 3)})`
      );
    }
    playSound('click');
  };

  const openCallInEditModal = (member: CrewMember) => {
    if (!isManager) {
      setShowAdminPinModal(true);
      return;
    }
    setEditingCallInMember(member);
    setEditCallInReason(member.callInReason || 'CALLED OUT SICK');
    setEditCallInSubName(member.replacedBy || '');
    setEditCallInStatus(member.callTime.startsWith('LATE CALL-IN') ? 'LATE' : 'CALL-IN');
  };

  const handleSaveCallInEdit = () => {
    if (!isManager || !editingCallInMember) return;
    const cleanReason = editCallInReason.trim().toUpperCase() || 'CALL-IN';
    const cleanSub = editCallInSubName.trim().toUpperCase();

    if (editCallInStatus === 'RESTORE_AM' || editCallInStatus === 'RESTORE_MID' || editCallInStatus === 'RESTORE_EVENT') {
      const restoredShift: CheckInShift =
        editCallInStatus === 'RESTORE_AM' ? 'AM' : editCallInStatus === 'RESTORE_MID' ? 'MID' : 'EVENT';
      const restoredTime = DEFAULT_CALL_TIMES[restoredShift];

      handleUpdateMemberScheduleForDate(
        editingCallInMember.id,
        restoredShift,
        restoredTime,
        false,
        undefined,
        undefined
      );
    } else if (editCallInStatus === 'LATE') {
      handleUpdateMemberScheduleForDate(
        editingCallInMember.id,
        'MID',
        `LATE CALL-IN (${cleanReason})`,
        false,
        cleanReason,
        cleanSub || undefined
      );
    } else {
      const label = cleanSub
        ? `CALL-IN OUT (${cleanReason}) • SUB: ${cleanSub}`
        : `CALL-IN OUT (${cleanReason})`;
      handleUpdateMemberScheduleForDate(
        editingCallInMember.id,
        'CALL-IN',
        label,
        true,
        cleanReason,
        cleanSub || undefined
      );

      if (cleanSub && !activeRoster.some(r => r.name === cleanSub)) {
        setActiveRoster(prev => [
          {
            id: `sub-${Date.now()}`,
            name: cleanSub,
            role: 'CREW',
            category: 'CREW',
            shift: 'MID',
            callTime: `COVERING ${editingCallInMember.name.split(' ')[0]}`,
            isOnFloor: true
          },
          ...prev
        ]);
      }
    }

    setEditingCallInMember(null);
    playSound('swish');
  };

  const handleUpdateEventLeadsForDate = () => {
    if (!isManager) return;
    const cleanLeads = leadsDraftInput.trim();
    if (!cleanLeads) return;
    setEventsDatabase(prev => {
      const existing = prev[activeDateKey] || currentEvent;
      return {
        ...prev,
        [activeDateKey]: {
          ...existing,
          leads: cleanLeads
        }
      };
    });
    logAudit('UPDATED LEADS', `${selectedDay} ${MONTH_NAMES[selectedMonth].slice(0, 3)}: ${cleanLeads.slice(0, 28)}`);
    playSound('click');
  };

  const handleBulkScheduleImport = () => {
    if (!isManager || !scheduleBulkPaste.trim()) return;
    const entries = scheduleBulkPaste.split(/\n|\|/).filter(l => l.trim().length > 0);
    const updatedDayOverrides: Record<string, DateScheduleAssignment> = {
      ...(dateScheduleOverrides[activeDateKey] || {})
    };
    let appliedCount = 0;

    entries.forEach(rawEntry => {
      const upper = rawEntry.toUpperCase().trim();
      const colonIdx = upper.indexOf(':');
      if (colonIdx === -1) return;

      const namePart = upper.slice(0, colonIdx).trim();
      const detailPart = upper.slice(colonIdx + 1).trim();

      const matchedMember = activeRoster.find(m =>
        m.name.includes(namePart) || namePart.includes(m.name.split(' ')[0])
      );
      if (!matchedMember) return;

      let parsedShift: ShiftBlock = toCheckInShift(matchedMember.shift);
      let isCallIn = false;

      if (detailPart.includes('CALL-IN') || detailPart.includes('CALLED IN') || detailPart.includes('OUT TODAY')) {
        parsedShift = 'CALL-IN';
        isCallIn = true;
      } else if (detailPart.includes('(OFF)') || detailPart === 'OFF' || detailPart.startsWith('OFF ')) {
        parsedShift = 'OFF';
      } else if (detailPart.includes('(AM)') || detailPart.includes('3:30') || detailPart.includes('AM SHIFT')) {
        parsedShift = 'AM';
      } else if (detailPart.includes('(MID)') || detailPart.includes('11:00') || detailPart.includes('11A') || detailPart.includes('2:00 PM') || detailPart.includes('MID')) {
        parsedShift = 'MID';
      } else if (detailPart.includes('(EVENT)') || detailPart.includes('5:00') || detailPart.includes('5P') || detailPart.includes('EVENT')) {
        parsedShift = 'EVENT';
      }

      const cleanCallTime = detailPart
        .replace(/\((AM|MID|EVENT|OFF)\)/gi, '')
        .trim() || DEFAULT_CALL_TIMES[parsedShift];

      updatedDayOverrides[matchedMember.id] = {
        shift: parsedShift,
        callTime: cleanCallTime,
        isCallInOut: isCallIn
      };
      appliedCount += 1;
    });

    if (appliedCount > 0) {
      setDateScheduleOverrides(prev => ({
        ...prev,
        [activeDateKey]: updatedDayOverrides
      }));
      logAudit(
        'UPLOADED 2-WK SCHEDULE',
        `${appliedCount} CREW (${selectedDay} ${MONTH_NAMES[selectedMonth].slice(0, 3)})`
      );
      setScheduleBulkPaste('');
      playSound('swish');
    }
  };

  const handleUnlockAdminPin = () => {
    const clean = adminPinInput.trim();
    if (clean === '210' || clean === '1999' || clean === '2014') {
      setAdminOverrideUnlocked(true);
      setShowAdminPinModal(false);
      setAdminPinInput('');
      playSound('swish');
      const next = pendingManagerModal;
      setPendingManagerModal(null);
      if (next === 'SCHEDULE_EDITOR') {
        setScheduleSearchFilter('');
        setShowScheduleEditorModal(true);
      } else if (next === 'DISPATCH') {
        setUploadSelectedDay(selectedDay);
        setUploadSelectedMonth(selectedMonth);
        setUploadSelectedYear(selectedYear);
        setShowUploadModal(true);
      } else if (next === 'SUB') {
        setShowSubModal(true);
      }
    } else {
      playSound('brick');
    }
  };

  // --- FLOOR COMMS HANDLER ---
  const handleSendFloorMessage = (presetMsg?: string) => {
    const body = (presetMsg || chatInput).trim();
    if (!body) return;
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    setFloorMessages(prev => [
      ...prev,
      {
        id: `msg-${Date.now()}`,
        sender: currentUser.name,
        role: currentUser.role,
        shift: currentUser.shift,
        text: body,
        timestamp: timeStr,
        isLead: currentUser.role === 'LEAD' || currentUser.role === 'MANAGEMENT'
      }
    ]);
    if (!presetMsg) setChatInput('');
    playSound('click');
  };

  // --- TASK & PRESET ACTIONS (WITH TARGETED PLAYER & SHIFT DING NOTIFICATIONS) ---
  const handleAssignTask = (task: TaskItem, member: CrewMember, isManualDispatch = false) => {
    setEventsDatabase(prev => {
      const dayData = prev[activeDateKey] || currentEvent;
      const updated = dayData.tasks.map(t =>
        t.id === task.id
          ? {
              ...t,
              assignedTo: member.name,
              assignedShift: member.shift,
              targetShiftBlock:
                member.shift === 'AM' || member.shift === 'MID' || member.shift === 'EVENT'
                  ? member.shift
                  : t.targetShiftBlock,
              status: 'claimed' as const
            }
          : t
      );
      return { ...prev, [activeDateKey]: { ...dayData, tasks: updated } };
    });
    logAudit(
      isManualDispatch ? 'ASSIGNED TO' : 'CLAIMED',
      isManualDispatch
        ? `${member.name} • ${task.roomTag || task.text.slice(0, 22)}`
        : task.roomTag || task.text.slice(0, 28)
    );
    setShowAssignModal(false);

    if (isManualDispatch) {
      const now = new Date();
      const timeStr = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

      const newNotif: AssignmentNotification = {
        id: `notif-${Date.now()}`,
        targetUserId: member.id,
        targetLabel: member.name,
        assignedBy: currentUser.name,
        taskId: task.id,
        taskText: task.text,
        level: task.level,
        roomTag: task.roomTag,
        timestamp: timeStr,
        readByUserIds: [],
        dingPlayedForUserIds: member.id === currentUserId ? [currentUserId] : []
      };

      setUserNotifications(prev => [newNotif, ...prev]);

      setFloorMessages(prev => [
        ...prev,
        {
          id: `msg-assign-${Date.now()}`,
          sender: currentUser.name,
          role: currentUser.role,
          shift: currentUser.shift,
          text: `@${member.name} — Manually assigned [${task.level}${task.roomTag ? ` • ${task.roomTag}` : ''}]: ${task.text}`,
          timestamp: timeStr,
          isLead: true
        }
      ]);

      playSound('ding');
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate([80, 60, 120]);
      }
      setActiveToastNotif(newNotif);
      setTimeout(() => {
        setActiveToastNotif(prev => (prev?.id === newNotif.id ? null : prev));
      }, 6500);
    } else {
      playSound('click');
    }
  };

  const handleUnclaimTask = (task: TaskItem) => {
    setEventsDatabase(prev => {
      const dayData = prev[activeDateKey] || currentEvent;
      const updated = dayData.tasks.map(t =>
        t.id === task.id
          ? {
              ...t,
              assignedTo: null,
              assignedShift: undefined,
              status: t.status === 'cancelled' ? ('cancelled' as const) : ('open' as const),
            }
          : t
      );
      return { ...prev, [activeDateKey]: { ...dayData, tasks: updated } };
    });
    logAudit('UNCLAIMED', task.roomTag || task.text.slice(0, 28));
    setShowAssignModal(false);
    playSound('click');
  };

  const handleAssignTaskToShift = (task: TaskItem, shiftBlock: CheckInShift) => {
    setEventsDatabase(prev => {
      const dayData = prev[activeDateKey] || currentEvent;
      const updated = dayData.tasks.map(t =>
        t.id === task.id
          ? {
              ...t,
              assignedTo: `${shiftBlock} SHIFT SQUAD`,
              assignedShift: shiftBlock,
              targetShiftBlock: shiftBlock,
              status: 'open' as const
            }
          : t
      );
      return { ...prev, [activeDateKey]: { ...dayData, tasks: updated } };
    });

    logAudit('ASSIGNED SHIFT', `${shiftBlock} SHIFT • ${task.roomTag || task.text.slice(0, 22)}`);
    setShowAssignModal(false);

    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const newNotif: AssignmentNotification = {
      id: `notif-shift-${Date.now()}`,
      targetShift: shiftBlock,
      targetLabel: `${shiftBlock} SHIFT SQUAD`,
      assignedBy: currentUser.name,
      taskId: task.id,
      taskText: task.text,
      level: task.level,
      roomTag: task.roomTag,
      timestamp: timeStr,
      readByUserIds: [],
      dingPlayedForUserIds: [currentUserId]
    };

    setUserNotifications(prev => [newNotif, ...prev]);

    setFloorMessages(prev => [
      ...prev,
      {
        id: `msg-shift-${Date.now()}`,
        sender: currentUser.name,
        role: currentUser.role,
        shift: currentUser.shift,
        text: `@${shiftBlock} SHIFT — Assigned [${task.level}${task.roomTag ? ` • ${task.roomTag}` : ''}]: ${task.text}`,
        timestamp: timeStr,
        isLead: true
      }
    ]);

    playSound('ding');
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate([80, 60, 120]);
    }
    setActiveToastNotif(newNotif);
    setTimeout(() => {
      setActiveToastNotif(prev => (prev?.id === newNotif.id ? null : prev));
    }, 6500);
  };

  const markSwish = (task: TaskItem) => {
    setEventsDatabase(prev => {
      const dayData = prev[activeDateKey] || currentEvent;
      const updated = dayData.tasks.map(t =>
        t.id === task.id ? { ...t, status: 'completed' as const } : t
      );
      return { ...prev, [activeDateKey]: { ...dayData, tasks: updated } };
    });
    playSound('swish');
    triggerGoalShot('swish');
    logAudit('SWISHED', task.roomTag || task.text.slice(0, 28));
  };

  const markClank = (task: TaskItem) => {
    setEventsDatabase(prev => {
      const dayData = prev[activeDateKey] || currentEvent;
      const updated = dayData.tasks.map(t =>
        t.id === task.id ? { ...t, status: 'missed' as const } : t
      );
      return { ...prev, [activeDateKey]: { ...dayData, tasks: updated } };
    });
    playSound('brick');
    triggerGoalShot('brick');
    logAudit('CLANKED', task.roomTag || task.text.slice(0, 28));
  };

  const toggleStrikeTask = (task: TaskItem) => {
    if (!isManager) {
      setShowAdminPinModal(true);
      return;
    }
    const isCancelled = task.status === 'cancelled';
    setEventsDatabase(prev => {
      const dayData = prev[activeDateKey] || currentEvent;
      const updated = dayData.tasks.map(t => {
        if (t.id !== task.id) return t;
        return {
          ...t,
          status: isCancelled ? ('open' as const) : ('cancelled' as const),
          modNote: isCancelled ? undefined : 'STRUCK BY MGMT • OVERRIDE'
        };
      });
      return { ...prev, [activeDateKey]: { ...dayData, tasks: updated } };
    });
    logAudit(isCancelled ? 'RESTORED' : 'STRUCK', task.roomTag || task.text.slice(0, 28));
    playSound('click');
  };

  const openEditTaskModal = (task: TaskItem) => {
    if (!isManager) {
      setShowAdminPinModal(true);
      return;
    }
    setEditingTask(task);
    setEditTaskText(task.text);
    setEditTaskModNote(task.modNote || 'UPPER MGMT CHANGE');
    setEditTaskDept(task.dept);
    setEditTaskTargetShift(task.targetShiftBlock || 'NONE');
  };

  const saveTaskEdit = () => {
    if (!isManager || !editingTask || !editTaskText.trim()) return;
    setEventsDatabase(prev => {
      const dayData = prev[activeDateKey] || currentEvent;
      const updated = dayData.tasks.map(t =>
        t.id === editingTask.id
          ? {
              ...t,
              text: editTaskText.toUpperCase(),
              dept: editTaskDept,
              targetShiftBlock: editTaskTargetShift === 'NONE' ? undefined : editTaskTargetShift,
              modNote: editTaskModNote.trim() ? editTaskModNote.toUpperCase() : undefined
            }
          : t
      );
      return { ...prev, [activeDateKey]: { ...dayData, tasks: updated } };
    });
    logAudit('EDITED', editingTask.roomTag || editTaskText.slice(0, 28));
    setEditingTask(null);
    playSound('click');
  };

  const handleDeployPreset = (preset: PresetTemplate) => {
    if (!isManager) return;
    const targetKey = `${uploadSelectedYear}-${uploadSelectedMonth}-${uploadSelectedDay}`;
    const resolvedShift = targetUploadShift !== 'ALL' ? targetUploadShift : preset.defaultTargetShift;
    const newItems: TaskItem[] = preset.items.map((item, idx) => ({
      id: `preset-${Date.now()}-${idx}`,
      level: preset.level,
      text: item.text,
      assignedTo: item.dept === 'GREG / FURNITURE' ? 'GREG (FURNITURE LEAD)' : resolvedShift ? `${resolvedShift} SHIFT SQUAD` : null,
      assignedShift: item.dept === 'GREG / FURNITURE' ? 'MID' : resolvedShift,
      targetShiftBlock: resolvedShift,
      status: item.cancelled ? 'cancelled' : item.dept === 'GREG / FURNITURE' ? 'claimed' : 'open',
      time: 'PRESET PACK',
      dept: item.dept,
      roomTag: preset.roomTag,
      modNote: item.cancelled ? 'STRUCK ON SPEC' : undefined
    }));

    setEventsDatabase(prev => {
      const existing = prev[targetKey] || {
        id: `evt-${targetKey}`,
        dateKey: targetKey,
        title: `ARENA SHIFT: ${uploadSelectedDay} ${MONTH_NAMES[uploadSelectedMonth]}`,
        config: 'CONCERT',
        isHome: true,
        time: '7:00 PM',
        resultOrTime: '7:00 PM',
        leads: 'Shift Lead On Duty',
        tasks: []
      };
      return {
        ...prev,
        [targetKey]: {
          ...existing,
          tasks: [...newItems, ...existing.tasks]
        }
      };
    });

    logAudit('DEPLOYED PACK', preset.title.slice(0, 28));
    setSelectedDay(uploadSelectedDay);
    setSelectedMonth(uploadSelectedMonth);
    setSelectedYear(uploadSelectedYear);
    setSelectedLevel(preset.level);
    setShowUploadModal(false);
    playSound('swish');
    navigateToHub('TASKS');
  };

  const handleDeployCustomBrief = () => {
    if (!isManager || !briefTextInput.trim()) return;
    const targetKey = `${uploadSelectedYear}-${uploadSelectedMonth}-${uploadSelectedDay}`;
    const lines = briefTextInput.split('\n').filter(l => l.trim().length > 0);
    const resolvedShift = targetUploadShift !== 'ALL' ? targetUploadShift : undefined;
    const newItems: TaskItem[] = lines.map((line, idx) => {
      const clean = line.replace(/^[-•*]\s*/, '').trim().toUpperCase();
      const autoGreg = clean.includes('COUCH') || clean.includes('LOVESEAT') || clean.includes('LOUNGE') || clean.includes('GREG');
      const resolvedDept: DeptOwner = autoGreg ? 'GREG / FURNITURE' : targetUploadDept;
      return {
        id: `task-${Date.now()}-${idx}`,
        level: targetUploadLevel,
        text: clean,
        assignedTo: resolvedDept === 'GREG / FURNITURE' ? 'GREG (FURNITURE LEAD)' : resolvedShift ? `${resolvedShift} SHIFT SQUAD` : null,
        assignedShift: resolvedDept === 'GREG / FURNITURE' ? 'MID' : resolvedShift,
        targetShiftBlock: resolvedShift,
        status: resolvedDept === 'GREG / FURNITURE' ? 'claimed' : 'open',
        time: 'MGMT DISPATCH',
        dept: resolvedDept,
        roomTag: targetRoomTag.trim() ? targetRoomTag.toUpperCase() : undefined,
        modNote: 'CUSTOM MGMT REQUEST'
      };
    });

    setEventsDatabase(prev => {
      const existing = prev[targetKey] || {
        id: `evt-${targetKey}`,
        dateKey: targetKey,
        title: `ARENA SHIFT: ${uploadSelectedDay} ${MONTH_NAMES[uploadSelectedMonth]}`,
        config: 'CLASSIC COURT',
        isHome: true,
        time: '7:00 PM',
        resultOrTime: '7:00 PM',
        leads: 'Shift Lead On Duty',
        tasks: []
      };
      return {
        ...prev,
        [targetKey]: {
          ...existing,
          tasks: [...newItems, ...existing.tasks]
        }
      };
    });

    logAudit('DISPATCHED', `${newItems.length} TASKS TO ${targetUploadLevel}`);
    setSelectedDay(uploadSelectedDay);
    setSelectedMonth(uploadSelectedMonth);
    setSelectedYear(uploadSelectedYear);
    setSelectedLevel(targetUploadLevel);
    setBriefTextInput('');
    setTargetRoomTag('');
    setShowUploadModal(false);
    playSound('swish');
    navigateToHub('TASKS');
  };

  const handleSaveNewPreset = () => {
    if (!isManager || !newPresetTitle.trim() || !newPresetLines.trim()) return;
    const lines = newPresetLines.split('\n').filter(l => l.trim().length > 0);
    const created: PresetTemplate = {
      id: `custom-preset-${Date.now()}`,
      title: newPresetTitle.toUpperCase(),
      category: newPresetCategory,
      level: newPresetLevel,
      dept: newPresetDept,
      roomTag: newPresetRoom.trim() ? newPresetRoom.toUpperCase() : undefined,
      items: lines.map(l => ({
        text: l.replace(/^[-•*]\s*/, '').trim().toUpperCase(),
        dept: newPresetDept
      }))
    };

    setPresets(prev => [created, ...prev]);
    setNewPresetTitle('');
    setNewPresetRoom('');
    setNewPresetLines('');
    setDispatchTab('PRESETS');
    playSound('swish');
  };

  const handleCreateNewEvent = () => {
    if (!isManager || !newEventTitle.trim()) return;
    const targetKey = `${selectedYear}-${selectedMonth}-${selectedDay}`;
    const created: CalendarEvent = {
      id: `evt-${Date.now()}`,
      dateKey: targetKey,
      title: newEventTitle.toUpperCase(),
      config: newEventConfig,
      isHome: false,
      time: newEventTime,
      resultOrTime: newEventTime,
      leads: newEventLeads,
      tasks: []
    };
    setEventsDatabase(prev => ({ ...prev, [targetKey]: created }));
    setNewEventTitle('');
    setShowAddEventModal(false);
  };

  const handleAddSub = () => {
    if (!isManager || !newSubName.trim()) return;
    const newId = `sub-${Date.now()}`;
    const cleanName = newSubName.toUpperCase();
    const callTime = DEFAULT_CALL_TIMES[newSubShift];
    setActiveRoster(prev => [
      { id: newId, name: cleanName, role: 'CREW', category: 'CREW', shift: newSubShift, callTime, isOnFloor: true },
      ...prev
    ]);
    if (replacingMemberId) {
      const targetOut = activeRoster.find(m => m.id === replacingMemberId);
      setDateScheduleOverrides(prev => ({
        ...prev,
        [activeDateKey]: {
          ...(prev[activeDateKey] || {}),
          [replacingMemberId]: {
            shift: 'CALL-IN',
            callTime: `CALL-IN OUT • COVERED BY ${cleanName}`,
            isCallInOut: true,
            callInReason: 'CALL-IN REPLACEMENT',
            replacedBy: cleanName
          }
        }
      }));
      if (targetOut) {
        logAudit('FILLED CALL-IN', `${cleanName} COVERING FOR ${targetOut.name}`);
      }
    } else {
      logAudit('ADDED SUB', `${cleanName} (${newSubShift})`);
    }
    setRosterSearchQuery('');
    setCardOffset(0);
    dragBaseOffsetRef.current = 0;
    setCurrentUserId(newId);
    setReplacingMemberId('');
    setNewSubName('');
    setShowSubModal(false);
    playSound('enter');
  };

  const daysInCurrentMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();
  const firstDayOfMonthIndex = new Date(selectedYear, selectedMonth, 1).getDay();

  const activeIndex = filteredRoster.length > 0
    ? Math.max(0, Math.min(filteredRoster.length - 1, Math.round(cardOffset)))
    : 0;
  const focusedMember = filteredRoster[activeIndex] || currentUser;
  const isDraftWeek = activeWeekStatus === 'WEEK 2: DRAFT SCHEDULE';

  const filteredTasks = dayTasks.filter(t => {
    if (t.level !== selectedLevel) return false;
    if (deptFilter !== 'ALL' && t.dept !== deptFilter) return false;
    if (shiftTaskFilter === 'MY_SHIFT') {
      if (t.targetShiftBlock && t.targetShiftBlock !== currentUser.shift && t.assignedShift !== currentUser.shift) return false;
    } else if (shiftTaskFilter !== 'ALL') {
      if (t.targetShiftBlock !== shiftTaskFilter && t.assignedShift !== shiftTaskFilter) return false;
    }
    return true;
  });

  const morningCrew = effectiveRoster.filter(m => m.shift === 'AM' && !m.isCallInOut);
  const midCrew = effectiveRoster.filter(m => m.shift === 'MID' && !m.isCallInOut);
  const eventCrew = effectiveRoster.filter(m => m.shift === 'EVENT' && !m.isCallInOut);
  const offAndCallInCrew = effectiveRoster.filter(m => m.isCallInOut || m.shift === 'CALL-IN' || m.shift === 'OFF');

  return (
    <>
      <SpursGoldGradientDefs />

      {/* ========================================================================= */}
      {/* STAGE 1A: SPURS SILVER, BLACK & WHITE CREST + FIESTA VORTEX STAGE         */}
      {/* ========================================================================= */}
      {appStage === 'VAULT_TRIGGER' && (
        <div
          onClick={() => {
            activateMediaFromGesture();
            playSound('enter');
            triggerSplashTransition('5X Championship Trophies', () => {
              setAppStage('TROPHY_REVEAL');
            });
          }}
          className="fixed inset-0 z-50 bg-[radial-gradient(circle_at_50%_48%,#1B1F27_0%,#0B0D12_40%,#040507_74%,#000000_100%)] text-white flex flex-col items-center justify-between cursor-pointer select-none overflow-hidden"
        >
          <canvas ref={vortexCanvasRef} className="absolute inset-0 z-[8] pointer-events-none" />
          <div ref={vaultThreeRef} className="absolute inset-0 z-10 pointer-events-none" />

          {/* Subtle Center Specular Star Glint */}
          <div className="absolute inset-0 z-[16] pointer-events-none overflow-hidden flex items-center justify-center">
            <div className="relative w-72 h-72">
              <Sparkles
                size={22}
                className="animate-star-glint absolute top-8 left-8 text-white drop-shadow-[0_0_14px_rgba(255,255,255,0.95)]"
              />
            </div>
          </div>

          {/* Top Bar Controls */}
          <div className="relative z-20 w-full flex justify-between items-center px-5 pt-16">
            <div className="flex items-center gap-2.5">
              <TexasSpursHeaderLogo sizeClass="w-12 h-11" />
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  activateMediaFromGesture();
                  playSound('enter');
                  triggerSplashTransition('Crew Check-In Deck', () => {
                    setAppStage('ROSTER_CARDS');
                  });
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#090B0E]/85 border border-[#C4CED4]/55 text-[#E2E8F0] text-xs font-bold tracking-wider hover:bg-white hover:text-black transition whitespace-nowrap"
              >
                Skip to Check-In
              </button>
            </div>
          </div>

          {/* Central Crest Title + Spurs Silver & Fiesta Pill CTA */}
          <div className="relative z-20 flex flex-col items-center text-center px-4 mb-10 pointer-events-none">
            <span className="text-[10px] font-black tracking-[0.22em] text-[#5EEAD4] uppercase block mb-1 px-3 py-1 rounded-full bg-black/70 border border-[#00B2A9]/50">
              {currentEvent.dateLabel || `${selectedDay} ${MONTH_NAMES[selectedMonth].slice(0, 3)}`} &middot; {currentEvent.title} &middot; {currentEvent.time}
            </span>
            <span className="text-[10px] font-mono font-bold tracking-[0.12em] text-[#FFCD00]/90 block mb-2">
              {currentEvent.venue || 'Frost Bank Center'} &middot; {SEASON_GAMES.length} GAMES &middot; {audioEnabled && isMediaPlaying ? `PLAYING: ${activeChannel ? activeChannel.name : activeTrack.title}` : 'SOUND READY'}
            </span>
            <span className="text-[11px] font-black tracking-[0.34em] text-[#E2E8F0] uppercase block mb-1 drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
              SAN ANTONIO SPURS &middot; 5X CHAMPIONS
            </span>
            <div className="flex items-center justify-center gap-1.5 mb-2">
              <span className="h-[2px] w-7 bg-[#00B2A9]" />
              <span className="h-[2px] w-7 bg-[#EF426F]" />
              <span className="h-[2px] w-7 bg-[#FFCD00]" />
            </div>
            <span className="text-[10px] font-mono font-bold tracking-[0.26em] text-[#C4CED4] block mb-5">
              1999 &middot; 2003 &middot; 2005 &middot; 2007 &middot; 2014
            </span>
            <div className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-gradient-to-r from-[#181B22]/95 via-[#2B313C]/95 to-[#181B22]/95 border border-[#C4CED4]/75 shadow-[0_0_32px_rgba(196,206,212,0.32)]">
              <Sparkles size={15} className="text-[#FDE047]" />
              <span className="text-xs font-bold tracking-wide text-white whitespace-nowrap">
                Touch Spurs Crest to Reveal Trophies
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* STAGE 1B: SPURS SILVER/BLACK/WHITE MONUMENT + 5 LARRY O'BRIEN TROPHIES    */}
      {/* ========================================================================= */}
      {appStage === 'TROPHY_REVEAL' && (
        <div
          onClick={() => {
            activateMediaFromGesture();
            playSound('enter');
            triggerSplashTransition('Crew Check-In Deck', () => {
              setAppStage('ROSTER_CARDS');
            });
          }}
          className="fixed inset-0 z-50 bg-[radial-gradient(circle_at_50%_48%,#1B1F27_0%,#0B0D12_40%,#040507_74%,#000000_100%)] text-white flex flex-col items-center justify-between cursor-pointer select-none overflow-hidden"
        >
          <canvas ref={vortexCanvasRef} className="absolute inset-0 z-[8] pointer-events-none" />
          <div ref={trophyThreeRef} className="absolute inset-0 z-10 pointer-events-none" />

          <div className="relative z-20 w-full flex justify-between items-center px-5 pt-16">
            <div className="flex items-center gap-2">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setAppStage('VAULT_TRIGGER');
                }}
                className="inline-flex items-center gap-2 pr-4 pl-1.5 py-1 rounded-full bg-[#07080B]/95 border border-[#FACC15]/55 text-[#FEF08A] text-xs font-bold hover:bg-white hover:text-black transition whitespace-nowrap"
              >
                <EmeraldGoldIconBadge sizeClass="w-8 h-8">
                  <RotateCcw size={13} />
                </EmeraldGoldIconBadge>
                Replay Crest
              </button>

              <TexasSpursHeaderLogo sizeClass="w-11 h-10" />
              <div className="flex items-center gap-1.5 pr-3 pl-1 py-1 rounded-full bg-[#07080B]/95 border border-[#FACC15]/60 text-[10px] font-black uppercase text-white whitespace-nowrap">
                <EmeraldGoldIconBadge sizeClass="w-7 h-7">
                  <Trophy size={12} />
                </EmeraldGoldIconBadge>
                5X DYNASTY
              </div>
            </div>
          </div>

          <div className="relative z-20 flex flex-col items-center justify-between h-full py-4 pointer-events-none">
            <div className="flex flex-col items-center text-center mt-1">
              <h1 className="text-2xl sm:text-3xl font-black italic tracking-tighter text-transparent bg-clip-text bg-gradient-to-b from-[#FFFFFF] via-[#E2E8F0] to-[#94A3B8] uppercase drop-shadow-[0_4px_18px_rgba(255,255,255,0.3)]">
                SPURS OPS PULSE
              </h1>
              <div className="flex items-center justify-center gap-1.5 mt-1.5">
                <span className="h-[2px] w-6 bg-[#00B2A9]" />
                <span className="h-[2px] w-6 bg-[#EF426F]" />
                <span className="h-[2px] w-6 bg-[#FFCD00]" />
              </div>
              <span className="text-[10px] font-black tracking-[0.28em] text-[#C4CED4] uppercase mt-1">
                FROST BANK CENTER &middot; 1999 &middot; 2003 &middot; 2005 &middot; 2007 &middot; 2014
              </span>
            </div>

            <div className="mb-8 text-center">
              <div className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-gradient-to-r from-[#181B22]/95 via-[#2B313C]/95 to-[#181B22]/95 border border-[#C4CED4]/75 shadow-[0_0_35px_rgba(196,206,212,0.38)]">
                <Sparkles size={15} className="text-[#FDE047]" />
                <span className="text-xs font-bold tracking-wide text-white whitespace-nowrap">
                  Touch Championship Trophies to Enter
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* STAGE 2: HORIZONTAL RIGHT-TO-LEFT TOUCH-DRAG CREW CHECK-IN + SEARCH       */}
      {/* ========================================================================= */}
      {appStage === 'ROSTER_CARDS' && (
        <div
          className={`relative min-h-screen text-white font-sans overflow-hidden select-none flex flex-col items-center justify-between pt-16 pb-5 px-4 ${
            appTheme === 'FIESTA_CLASSIC' ? 'bg-[#041316]' : 'bg-[#05070A]'
          }`}
        >
        {/* Selectable Fiesta Arena / Arena / Court / Dark Backdrop */}
        {arenaBackdrop !== 'DARK' && (
          <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden">
            <img
              src={
                arenaBackdrop === 'FIESTA_ARENA'
                  ? fiestaArenaBackdropImg
                  : arenaBackdrop === 'ARENA_LIGHTS'
                  ? '/assets/aistudio/IMG_4292_bc0a697a.jpeg'
                  : '/assets/aistudio/IMG_4295_96bde3ab.jpeg'
              }
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className={`w-full h-full object-cover object-center transition-all duration-500 ${
                arenaBackdrop === 'FIESTA_ARENA'
                  ? 'opacity-[0.86] saturate-110'
                  : arenaBackdrop === 'COURT_FLOOR'
                  ? 'scale-[1.12] opacity-[0.74] saturate-110'
                  : 'scale-105 opacity-[0.70] contrast-105'
              }`}
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  arenaBackdrop === 'FIESTA_ARENA'
                    ? 'linear-gradient(to bottom, rgba(4, 19, 22, 0.42) 0%, rgba(4, 11, 15, 0.64) 55%, rgba(4, 7, 11, 0.88) 100%)'
                    : arenaBackdrop === 'ARENA_LIGHTS'
                    ? 'linear-gradient(to bottom, rgba(4, 7, 11, 0.48) 0%, rgba(4, 7, 11, 0.86) 100%)'
                    : 'linear-gradient(to bottom, rgba(4, 7, 11, 0.52) 0%, rgba(4, 7, 11, 0.88) 100%)',
              }}
            />
          </div>
        )}
        <canvas ref={vortexCanvasRef} className="absolute inset-0 pointer-events-none z-[1]" />

        {/* Subtle Gold & Obsidian Studio Halo Behind Center Card */}
        <div className="absolute inset-0 pointer-events-none flex items-center justify-center z-[1]">
          <div className="w-[340px] h-[340px] rounded-full bg-[radial-gradient(circle,rgba(250,204,21,0.18)_0%,rgba(196,206,212,0.08)_46%,transparent_72%)]" />
        </div>

        <div className="w-full max-w-xs z-20 space-y-2.5">
          <div className="text-center">
            <div className="flex items-center justify-between mb-1 gap-1.5">
              <span className="text-[10px] font-black uppercase tracking-[0.18em] text-[#FDE047] truncate">
                FROST BANK &middot; CHECK-IN
              </span>
              <div className="flex items-center gap-1 flex-shrink-0">
                <button
                  type="button"
                  onClick={cycleArenaBackdrop}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-black/85 border border-[#FACC15]/55 text-[#FEF08A] text-[9px] font-black uppercase hover:bg-[#FACC15] hover:text-black transition"
                  title="Switch Fiesta / Arena / Court / Dark Background"
                >
                  <Layers size={10} />
                  {arenaBackdrop === 'FIESTA_ARENA'
                    ? 'Fiesta BG'
                    : arenaBackdrop === 'ARENA_LIGHTS'
                    ? 'Arena BG'
                    : arenaBackdrop === 'COURT_FLOOR'
                    ? 'Court BG'
                    : 'Dark BG'}
                </button>
                <button
                  type="button"
                  onClick={openProfileModal}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-[#FFCD00]/20 border border-[#FFCD00]/60 text-[#FFCD00] text-[9px] font-black uppercase hover:bg-[#FFCD00] hover:text-black transition"
                >
                  <UserCheck size={10} /> Profile
                </button>
              </div>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black italic tracking-tight text-white uppercase drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
              SELECT PLAYER CARD
            </h2>
            <p className="text-[10px] font-bold text-[#E2E8F0] uppercase mt-0.5 flex items-center justify-center gap-1.5 drop-shadow-[0_1px_6px_rgba(0,0,0,0.95)]">
              <ChevronLeft size={13} className="text-[#FACC15]" />
              SWIPE OR SEARCH ROSTER TO CHECK IN
              <ChevronRight size={13} className="text-[#FACC15]" />
            </p>
          </div>

          {/* ACTIVE DATE & WEEK 1 FINAL / WEEK 2 DRAFT SWITCHER */}
          <div className="flex items-center justify-between rounded-xl bg-black/90 border border-[#FACC15]/50 px-2.5 py-1.5 shadow-[0_0_16px_rgba(250,204,21,0.14)]">
            <button
              type="button"
              onClick={() => setSelectedDay(d => Math.max(1, d - 1))}
              disabled={selectedDay <= 1}
              aria-label="Previous shift date"
              className="p-1 rounded-lg bg-white/10 text-[#FDE047] disabled:opacity-30 hover:bg-[#FACC15] hover:text-black transition"
            >
              <ChevronLeft size={13} />
            </button>

            <div className="text-center">
              <span className="text-[10px] font-black uppercase text-white block leading-none">
                {selectedDay} {MONTH_NAMES[selectedMonth].slice(0, 3)} {selectedYear}
              </span>
              <span className={`text-[9px] font-black uppercase tracking-wider block mt-0.5 ${
                isDraftWeek ? 'text-[#FFCD00]' : 'text-[#5EEAD4]'
              }`}>
                {activeWeekStatus}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setSelectedDay(d => Math.min(daysInCurrentMonth, d + 1))}
              disabled={selectedDay >= daysInCurrentMonth}
              aria-label="Next shift date"
              className="p-1 rounded-lg bg-white/10 text-[#FDE047] disabled:opacity-30 hover:bg-[#FACC15] hover:text-black transition"
            >
              <ChevronRight size={13} />
            </button>
          </div>

          {/* SPURS BLACK & GOLD TRIM CHECK-IN SEARCH BOX */}
          <div className="relative flex items-center rounded-2xl bg-black/92 border border-[#FACC15]/55 shadow-[0_0_24px_rgba(250,204,21,0.18)] focus-within:border-[#FDE047] focus-within:shadow-[0_0_30px_rgba(250,204,21,0.34)] transition-all px-3.5 py-2.5">
            <Search size={16} className="text-[#FACC15] flex-shrink-0 mr-2.5" />
            <input
              type="text"
              value={rosterSearchQuery}
              onChange={(e) => handleRosterSearchChange(e.target.value)}
              onClick={(e) => e.stopPropagation()}
              placeholder="Search name, role, or shift..."
              aria-label="Search crew roster for check-in"
              className="w-full bg-transparent text-xs font-bold text-white placeholder-[#71717A] focus:outline-none tracking-wide"
            />
            {rosterSearchQuery ? (
              <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                <span className="text-[9px] font-mono font-black text-white uppercase whitespace-nowrap">
                  {filteredRoster.length} MATCH
                </span>
                <button
                  type="button"
                  onClick={() => handleRosterSearchChange('')}
                  aria-label="Clear crew search"
                  className="p-1 rounded-lg bg-white/10 hover:bg-white hover:text-black text-[#E2E8F0] transition"
                >
                  <X size={12} />
                </button>
              </div>
            ) : (
              <span className="text-[9px] font-mono font-bold text-[#71717A] uppercase flex-shrink-0 ml-2 whitespace-nowrap">
                {effectiveRoster.length} CREW
              </span>
            )}
          </div>
        </div>

        <div
          className="relative w-full max-w-md h-80 flex items-center justify-center cursor-grab active:cursor-grabbing z-10 touch-pan-y"
          style={{ perspective: '1200px' }}
          onTouchStart={(e) => handleCardDragStart(e.touches[0].clientX)}
          onTouchMove={(e) => handleCardDragMove(e.touches[0].clientX)}
          onTouchEnd={handleCardDragEnd}
          onMouseDown={(e) => handleCardDragStart(e.clientX)}
          onMouseMove={(e) => handleCardDragMove(e.clientX)}
          onMouseUp={handleCardDragEnd}
          onMouseLeave={handleCardDragEnd}
        >
          <div className="absolute inset-y-0 left-0 w-14 bg-gradient-to-r from-[#030406] via-[#030406]/75 to-transparent pointer-events-none z-30" />
          <div className="absolute inset-y-0 right-0 w-14 bg-gradient-to-l from-[#030406] via-[#030406]/75 to-transparent pointer-events-none z-30" />

          {/* Subtle Silver Floor Reflection Directly Under Active Card */}
          <div className="absolute bottom-1 left-1/2 -translate-x-1/2 w-56 h-8 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(196,206,212,0.3)_0%,transparent_72%)] pointer-events-none z-0" />

          {filteredRoster.length === 0 ? (
            <div className="relative z-20 w-60 h-68 rounded-[28px] p-5 flex flex-col items-center justify-center text-center bg-[radial-gradient(circle_at_50%_40%,rgba(30,36,46,0.55)_0%,rgba(9,11,14,0.96)_65%,#030406_100%)] border-2 border-[#C4CED4]/50 shadow-[0_0_45px_rgba(196,206,212,0.22)]">
              <Search size={28} className="text-[#C4CED4] mb-3" />
              <p className="text-sm font-black uppercase text-white tracking-tight">
                No Crew Match "{rosterSearchQuery}"
              </p>
              <p className="text-[10px] font-bold text-[#A1A1AA] uppercase mt-1 mb-4">
                Try a first name, role, or shift
              </p>
              <div className="flex gap-2 w-full">
                <button
                  type="button"
                  onClick={() => handleRosterSearchChange('')}
                  className="flex-1 py-2 rounded-xl bg-white text-black font-black text-[10px] uppercase tracking-wider hover:bg-[#C4CED4] transition"
                >
                  Clear Search
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNewSubName(rosterSearchQuery.toUpperCase());
                    openManagerModal('SUB');
                  }}
                  className="flex-1 py-2 rounded-xl bg-white/10 border border-white/20 text-white font-black text-[10px] uppercase tracking-wider hover:bg-white hover:text-black transition"
                >
                  + Add Sub
                </button>
              </div>
            </div>
          ) : (
            filteredRoster.map((member, idx) => {
              const diff = idx - cardOffset;
              const absDiff = Math.abs(diff);
              if (absDiff > 3.2) return null;

              const isCenter = absDiff < 0.45;
              const translateX = diff * 210;
              const translateZ = -absDiff * 110;
              const rotateY = Math.max(-35, Math.min(35, -diff * 18));
              const scale = isCenter ? 1.04 : Math.max(0.78, 1 - absDiff * 0.1);
              const opacity = Math.max(0.18, 1 - absDiff * 0.34);
              const blurPx = isCenter ? 0 : Math.min(4, absDiff * 1.6);
              const isCardManager = member.role === 'LEAD' || member.role === 'MANAGEMENT';
              const isOutToday = member.isCallInOut || member.shift === 'CALL-IN';
              const isOffToday = member.shift === 'OFF';

              return (
                <div
                  key={member.id}
                  onClick={() => {
                    if (!isDraggingCard && !isCenter) selectCardByIndex(idx);
                  }}
                  style={{
                    transform: `translate3d(${translateX}px, 0px, ${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`,
                    opacity,
                    filter: `blur(${blurPx}px)`,
                    zIndex: Math.round(30 - absDiff * 5),
                    transition: isDraggingCard ? 'none' : 'transform 0.32s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.32s ease, filter 0.32s ease'
                  }}
                  className={`absolute w-56 h-72 rounded-[28px] p-5 flex flex-col items-center justify-between text-center border-2 overflow-hidden ${
                    isCenter
                      ? 'bg-[radial-gradient(circle_at_50%_28%,#1A1C22_0%,#08090C_62%,#000000_100%)] border-[#FACC15] shadow-[0_0_46px_rgba(250,204,21,0.34),inset_0_1px_1px_rgba(254,240,138,0.48)]'
                      : 'bg-[#050608]/92 border-[#FACC15]/30 cursor-pointer'
                  }`}
                >
                  {isCenter && (
                    <>
                      {/* Metallic Gold Trim Bar + Shimmer Sweep */}
                      <div className="absolute top-0 inset-x-0 h-[3px] bg-gradient-to-r from-[#B45309] via-[#FDE047] to-[#B45309]" />
                      <div
                        className="animate-gold-sweep absolute -inset-y-12 left-0 w-24 bg-gradient-to-r from-transparent via-[#FDE047]/20 to-transparent pointer-events-none"
                      />
                      <Sparkles
                        size={14}
                        className="animate-star-glint absolute top-3 left-2.5 text-[#FEF08A] pointer-events-none drop-shadow-[0_0_8px_rgba(250,204,21,0.9)]"
                      />
                    </>
                  )}

                  <div className="relative z-10 w-full flex justify-between items-center gap-1">
                    <div className="flex items-center gap-1">
                      <span className={`text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full ${
                        isCenter ? 'bg-[#FACC15] text-black' : 'bg-white/10 text-neutral-400'
                      }`}>
                        {member.category}
                      </span>
                      {isCardManager && (
                        <span className="text-[8px] font-black uppercase px-1.5 py-0.5 rounded-full bg-[#00B2A9]/20 text-[#5EEAD4] border border-[#00B2A9]/50 inline-flex items-center gap-0.5">
                          <ShieldCheck size={9} /> ADMIN
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] font-mono font-bold text-[#FDE047]">
                      #{String(idx + 1).padStart(2, '0')}
                    </span>
                  </div>

                  <div className="relative z-10 flex flex-col items-center">
                    <div className={`relative w-20 h-20 rounded-[22px] flex items-center justify-center font-black text-3xl border-2 transition-all overflow-hidden ${
                      isCenter
                        ? 'bg-[radial-gradient(circle_at_35%_25%,#1E2028_0%,#08090C_68%,#000000_100%)] text-[#FDE047] border-[#FACC15] shadow-[0_0_26px_rgba(250,204,21,0.45),inset_0_1px_2px_rgba(254,240,138,0.45)]'
                        : 'bg-[#07080B] text-neutral-400 border-[#FACC15]/25'
                    }`}>
                      {isCenter && (
                        <>
                          <div className="absolute inset-1 rounded-[17px] border border-[#FACC15]/30 pointer-events-none" />
                          <div className="absolute -top-2 -left-2 w-10 h-10 rounded-full bg-[#FDE047]/15 pointer-events-none" />
                        </>
                      )}
                      <span className="relative z-10 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">{member.name[0]}</span>
                      <div className="absolute bottom-1 right-1 z-10">
                        <TexasSpursHeaderLogo sizeClass="w-5 h-5" />
                      </div>
                    </div>
                    {userNotifications.some(n => n.targetUserId === member.id && !n.readByUserIds.includes(member.id)) && (
                      <span className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFCD00] text-black text-[8px] font-black uppercase">
                        <Bell size={9} /> NEW TASK
                      </span>
                    )}
                  </div>

                  <div className="relative z-10 w-full">
                    <h3 className={`text-xl font-black uppercase tracking-tight leading-tight ${
                      isCenter ? 'text-white drop-shadow-[0_0_12px_rgba(255,255,255,0.3)]' : 'text-neutral-400'
                    }`}>
                      {member.name}
                    </h3>
                    <span className="text-[10px] font-black tracking-[0.2em] text-[#C4CED4] uppercase block mt-1">
                      {member.role}{member.phone ? ` · ${member.phone}` : ''}
                    </span>
                  </div>

                  <div className={`relative z-10 w-full py-1.5 px-2 rounded-xl text-[9px] font-black uppercase tracking-wider border leading-tight ${
                    isOutToday
                      ? 'bg-[#EF426F]/25 border-[#EF426F] text-[#FDA4AF]'
                      : isOffToday
                      ? 'bg-white/5 border-white/20 text-[#A1A1AA]'
                      : member.isOnFloor
                      ? 'bg-[#00B2A9]/20 border-[#00B2A9] text-[#5EEAD4]'
                      : isDraftWeek
                      ? 'bg-[#FFCD00]/15 border-[#FFCD00]/50 text-[#FFCD00]'
                      : 'bg-white/5 border-[#C4CED4]/30 text-[#E2E8F0]'
                  }`}>
                    {isOutToday
                      ? 'CALL-IN OUT TODAY'
                      : isOffToday
                      ? 'OFF TODAY'
                      : member.isOnFloor
                      ? `CHECKED IN · ${member.shift} (${member.callTime})`
                      : isDraftWeek
                      ? `DRAFT CALL: ${member.callTime}`
                      : `CALL TIME: ${member.callTime}`}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="flex items-center gap-4 z-20">
          <button
            onClick={() => selectCardByIndex(activeIndex - 1)}
            disabled={filteredRoster.length === 0 || activeIndex === 0}
            className="p-2 rounded-full bg-black/85 border border-[#FACC15]/50 text-[#FDE047] disabled:opacity-30 hover:bg-[#FACC15] hover:text-black transition"
          >
            <ChevronLeft size={18} />
          </button>
          <span className="text-xs font-mono font-black text-[#FDE047] tracking-widest">
            {filteredRoster.length > 0 ? `${activeIndex + 1} / ${filteredRoster.length}` : '0 / 0'}
          </span>
          <button
            onClick={() => selectCardByIndex(activeIndex + 1)}
            disabled={filteredRoster.length === 0 || activeIndex >= filteredRoster.length - 1}
            className="p-2 rounded-full bg-black/85 border border-[#FACC15]/50 text-[#FDE047] disabled:opacity-30 hover:bg-[#FACC15] hover:text-black transition"
          >
            <ChevronRight size={18} />
          </button>
        </div>

        <div className="w-full max-w-xs z-20 space-y-2.5">
          {/* Dynamic Call Time & Week Status Sync Callout */}
          {filteredRoster.length > 0 && (
            <div className={`rounded-xl px-3 py-2 border text-center ${
              focusedMember.isCallInOut || focusedMember.shift === 'CALL-IN'
                ? 'bg-[#290B14]/90 border-[#EF426F]/70 text-[#FDA4AF]'
                : focusedMember.shift === 'OFF'
                ? 'bg-black/95 border-[#FACC15]/35 text-[#D4D4D8]'
                : isDraftWeek
                ? 'bg-[#FFCD00]/15 border-[#FFCD00]/65 text-[#FFCD00]'
                : 'bg-black/95 border-[#FACC15]/55 text-[#FEF08A]'
            }`}>
              <span className="text-[10px] font-black uppercase tracking-wider block leading-snug">
                {focusedMember.isCallInOut || focusedMember.shift === 'CALL-IN'
                  ? 'CALL-IN OUT TODAY — TAP A SHIFT BELOW TO COVER'
                  : focusedMember.shift === 'OFF'
                  ? `OFF TODAY • ${isDraftWeek ? 'WEEK 2 DRAFT' : 'WEEK 1 FINAL'} (TAP SHIFT TO COVER)`
                  : isDraftWeek
                  ? `DRAFT CALL TIME: ${focusedMember.callTime} • WEEK 2 DRAFT`
                  : `SCHEDULED TODAY: ${focusedMember.callTime} • WEEK 1 FINAL`}
              </span>
            </div>
          )}

          <div className="bg-black/92 border border-[#FACC15]/45 rounded-2xl p-2.5 shadow-[0_0_20px_rgba(250,204,21,0.12)]">
            <span className="text-[10px] font-black text-[#FDE047] uppercase tracking-widest block text-center mb-2">
              {focusedMember.shift === 'OFF' || focusedMember.shift === 'CALL-IN'
                ? 'COVER A DIFFERENT SHIFT BLOCK'
                : 'SCHEDULED SHIFT PRE-SELECTED (TAP TO COVER ANOTHER)'}
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {([
                { id: 'AM', label: 'MORNING', time: '3:30A-12P' },
                { id: 'MID', label: 'MID-DAY', time: '11A-7P' },
                { id: 'EVENT', label: 'EVENT', time: '5P-12:30A' }
              ] as const).map(s => (
                <button
                  key={s.id}
                  onClick={() => {
                    setSelectedLoginShift(s.id);
                    playSound('click');
                  }}
                  className={`py-2 px-1 rounded-xl border text-center transition ${
                    selectedLoginShift === s.id
                      ? 'bg-[#FACC15]/20 border-[#FACC15] text-[#FEF08A] shadow-[0_0_16px_rgba(250,204,21,0.28)]'
                      : 'bg-black/80 border-white/10 text-[#71717A] hover:text-white'
                  }`}
                >
                  <span className="text-[10px] font-black block leading-none">{s.label}</span>
                  <span className="text-[8px] font-mono font-bold block mt-1 opacity-80">{s.time}</span>
                </button>
              ))}
            </div>
          </div>

          <button
            disabled={filteredRoster.length === 0}
            onClick={() => {
              activateMediaFromGesture();
              handleCrewCheckIn(focusedMember.id, selectedLoginShift);
              setRosterSearchQuery('');
              playSound('enter');
              triggerSplashTransition('Task HUD', () => {
                setAppStage('ACTIVE_APP');
                setActiveHub('TASKS');
              });
            }}
            className="w-full py-4 bg-gradient-to-r from-[#B45309] via-[#FACC15] to-[#FEF08A] text-[#09090B] font-black text-xs uppercase tracking-widest rounded-2xl flex items-center justify-center gap-2 shadow-[0_0_32px_rgba(250,204,21,0.38)] disabled:opacity-40 active:scale-95 transition whitespace-nowrap"
          >
            CREW CHECK-IN: {focusedMember.name} ({selectedLoginShift}) <ArrowRight size={16} />
          </button>
        </div>
      </div>
      )}

      {/* ========================================================================= */}
      {/* STAGE 3: FULL 4-HUB SPURS OPS PULSE APPLICATION + FLOOR COMMS DRAWER      */}
      {/* ========================================================================= */}
      {appStage === 'ACTIVE_APP' && (
        <div className={`relative min-h-screen font-sans antialiased pb-28 selection:bg-white selection:text-black ${
          isFiesta ? 'bg-[#041316] text-white' : 'bg-[#05070A] text-white'
        }`}>
        {/* Selectable Fiesta Arena / Arena Lights / Court Floor / Dark Backdrop */}
        {arenaBackdrop !== 'DARK' && (
          <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
            <img
              src={
                arenaBackdrop === 'FIESTA_ARENA'
                  ? fiestaArenaBackdropImg
                  : arenaBackdrop === 'ARENA_LIGHTS'
                  ? '/assets/aistudio/IMG_4292_bc0a697a.jpeg'
                  : '/assets/aistudio/IMG_4295_96bde3ab.jpeg'
              }
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className={`w-full h-full object-cover object-center transition-all duration-500 ${
                arenaBackdrop === 'FIESTA_ARENA'
                  ? 'opacity-[0.86] saturate-110'
                  : arenaBackdrop === 'COURT_FLOOR'
                  ? 'scale-[1.12] opacity-[0.74] saturate-110'
                  : 'scale-105 opacity-[0.68] contrast-105'
              }`}
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  arenaBackdrop === 'FIESTA_ARENA'
                    ? 'linear-gradient(to bottom, rgba(4, 19, 22, 0.44) 0%, rgba(4, 11, 15, 0.66) 55%, rgba(4, 7, 11, 0.88) 100%)'
                    : arenaBackdrop === 'ARENA_LIGHTS'
                    ? 'linear-gradient(to bottom, rgba(4, 7, 11, 0.50) 0%, rgba(4, 7, 11, 0.86) 100%)'
                    : 'linear-gradient(to bottom, rgba(4, 7, 11, 0.54) 0%, rgba(4, 7, 11, 0.88) 100%)',
              }}
            />
          </div>
        )}

      {/* REAL-TIME ASSIGNMENT DING TOAST BANNER */}
      {activeToastNotif && (
        <div
          onClick={() => {
            setSelectedLevel(activeToastNotif.level);
            navigateToHub('TASKS');
            setUserNotifications(prev =>
              prev.map(n =>
                n.id === activeToastNotif.id
                  ? {
                      ...n,
                      readByUserIds: n.readByUserIds.includes(currentUserId)
                        ? n.readByUserIds
                        : [...n.readByUserIds, currentUserId]
                    }
                  : n
              )
            );
            setActiveToastNotif(null);
          }}
          className="fixed top-14 left-3 right-3 z-50 max-w-md mx-auto bg-gradient-to-r from-[#12161F] via-[#0A0D14] to-[#12161F] border-2 border-[#FFCD00] rounded-2xl p-3.5 shadow-[0_12px_40px_rgba(255,205,0,0.45)] cursor-pointer"
        >
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-start gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-[#FFCD00] text-black flex items-center justify-center flex-shrink-0 mt-0.5">
                <Bell size={18} strokeWidth={2.8} />
              </div>
              <div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-[#FFCD00] text-black">
                    ASSIGNED TO {activeToastNotif.targetLabel}
                  </span>
                  <span className="text-[10px] font-mono font-bold text-[#5EEAD4]">
                    {activeToastNotif.level}
                  </span>
                </div>
                <p className="text-xs font-black text-white uppercase mt-1 leading-snug line-clamp-2">
                  {activeToastNotif.taskText}
                </p>
                <span className="text-[9px] font-bold text-[#A1A1AA] uppercase block mt-0.5">
                  DISPATCHED BY {activeToastNotif.assignedBy} &bull; TAP TO JUMP TO BOARD
                </span>
              </div>
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setActiveToastNotif(null);
              }}
              className="text-[#A1A1AA] hover:text-white"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* HUB 1: HOME (LIVE AUDIT FEED + STAGGERED SHIFT SQUAD)     */}
      {/* ========================================================= */}
      {activeHub === 'HOME' && (
        <div className="relative z-10 min-h-screen text-white max-w-lg mx-auto">
          <header className="px-5 pt-16 pb-3 bg-[#090B0E] border-b border-white/15">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5 min-w-0">
                <TexasSpursHeaderLogo sizeClass="w-12 h-11" />
                <div className="min-w-0">
                  <span className={`text-[10px] font-black tracking-widest uppercase block truncate ${
                    isFiesta ? 'text-[#00B2A9]' : 'text-[#C4CED4]'
                  }`}>
                    FROST BANK CENTER ARENA
                  </span>
                  <span className="text-xl font-black italic tracking-tight text-white uppercase leading-none block mt-0.5 truncate">
                    SPURS OPS PULSE
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-2.5 flex items-center justify-between gap-1.5 flex-wrap">
              <div className="flex items-center gap-1.5">
                <button
                  onClick={handleToggleSelfFloorStatus}
                  className={`flex items-center gap-1 px-2 py-1.5 rounded-full text-[10px] font-black uppercase border transition whitespace-nowrap ${
                    currentUser.isOnFloor
                      ? 'bg-[#EF426F]/20 border-[#EF426F]/60 text-[#FDA4AF] hover:bg-[#EF426F] hover:text-white'
                      : 'bg-[#00B2A9]/20 border-[#00B2A9]/60 text-[#5EEAD4] hover:bg-[#00B2A9] hover:text-black'
                  }`}
                  title={currentUser.isOnFloor ? 'Check Out from Floor' : 'Check In to Floor'}
                >
                  {currentUser.isOnFloor ? <LogOut size={11} /> : <UserCheck size={11} />}
                  {currentUser.isOnFloor ? 'OUT' : 'IN'}
                </button>
                <button
                  onClick={() => (isManager ? setAdminOverrideUnlocked(false) : setShowAdminPinModal(true))}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[10px] font-black uppercase border transition whitespace-nowrap ${
                    isManager
                      ? 'bg-[#FFCD00]/20 border-[#FFCD00]/70 text-[#FFCD00]'
                      : 'bg-white/5 border-white/15 text-[#A1A1AA] hover:text-white'
                  }`}
                  title={isManager ? 'Manager Admin Active' : 'Unlock Manager PIN'}
                >
                  {isManager ? <Unlock size={12} /> : <Lock size={12} />}
                  {isManager ? 'MGMT' : 'CREW'}
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setShowNotifDrawer(true)}
                  className="relative hover:scale-105 transition"
                  title="Assigned Task Alerts"
                  aria-label="Open task assignment alerts"
                >
                  <EmeraldGoldIconBadge sizeClass="w-8 h-8" active={unreadNotifCount > 0}>
                    <Bell size={14} />
                  </EmeraldGoldIconBadge>
                  {unreadNotifCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#EF426F] text-white text-[9px] font-black flex items-center justify-center shadow">
                      {unreadNotifCount}
                    </span>
                  )}
                </button>
                <button
                  onClick={() => setShowCommsDrawer(true)}
                  className="relative hover:scale-105 transition"
                  title="Floor Comms Chat & Lead Calls"
                  aria-label="Floor Comms and Lead Calls"
                >
                  <EmeraldGoldIconBadge sizeClass="w-8 h-8">
                    <Phone size={14} />
                  </EmeraldGoldIconBadge>
                  <span className="absolute top-0 right-0 w-2.5 h-2.5 rounded-full bg-[#EF426F] border border-black" />
                </button>
                <button
                  onClick={() => setAppStage('TROPHY_REVEAL')}
                  title="Replay 3D Trophy & Poster Intro"
                  className="hover:scale-105 transition"
                >
                  <EmeraldGoldIconBadge sizeClass="w-8 h-8">
                    <RotateCcw size={14} />
                  </EmeraldGoldIconBadge>
                </button>
                <button
                  onClick={openProfileModal}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 bg-white/10 border border-[#C4CED4]/60 rounded-full text-[11px] font-black uppercase text-white whitespace-nowrap hover:border-[#FFCD00] transition"
                  title="Edit Phone / Profile"
                >
                  <span className={`w-2 h-2 rounded-full ${currentUser.isOnFloor ? 'bg-[#00B2A9]' : 'bg-[#EF426F]'}`} />
                  {currentUser.name.split(' ')[0]} ({currentUser.shift})
                </button>
              </div>
            </div>

            <div className="mt-2.5 flex items-center justify-between gap-2 bg-black/60 border border-white/10 rounded-xl px-3 py-1.5">
              <span className="text-[10px] font-black uppercase text-[#C4CED4] flex items-center gap-1.5 truncate">
                <span className={`w-2 h-2 rounded-full flex-shrink-0 ${
                  activeWeekStatus === 'WEEK 2: DRAFT SCHEDULE' ? 'bg-[#FFCD00]' : 'bg-[#00B2A9]'
                }`} />
                {selectedDay} {MONTH_NAMES[selectedMonth].slice(0, 3)} &middot; {activeWeekStatus}
              </span>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <button
                  onClick={() => setAppStage('ROSTER_CARDS')}
                  className="text-[10px] font-black uppercase px-2 py-0.5 rounded border border-white/20 text-[#E2E8F0] bg-white/5 hover:bg-white hover:text-black transition"
                >
                  DECK
                </button>
                <button
                  onClick={() => setAppTheme(isFiesta ? 'SPURS_SILVER' : 'FIESTA_CLASSIC')}
                  className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded border transition whitespace-nowrap ${
                    isFiesta
                      ? 'border-[#EF426F] text-[#FFCD00] bg-[#EF426F]/20'
                      : 'border-[#C4CED4] text-white bg-white/10'
                  }`}
                >
                  {isFiesta ? 'FIESTA' : 'SILVER'}
                </button>
              </div>
            </div>

            {/* LIVE SPORTS RADIO & PODCAST CHANNELS BAR */}
            <div className="mt-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {CHANNELS.map(ch => {
                const isActive = activeChannel?.id === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      setHasMediaGesture(true);
                      setActiveChannel(isActive ? null : ch);
                      if (!isActive) setShowMediaModal(true);
                      playSound('click');
                    }}
                    className={`flex items-center gap-1.5 pr-2.5 pl-1 py-0.5 rounded-full text-[9px] font-black uppercase whitespace-nowrap border transition flex-shrink-0 ${
                      isActive
                        ? 'bg-[#FFCD00] text-black border-[#FFCD00]'
                        : 'bg-[#090B0E]/95 text-[#FEF08A] border-[#FACC15]/40 hover:border-[#FACC15]'
                    }`}
                  >
                    <EmeraldGoldIconBadge sizeClass="w-5 h-5" active={isActive}>
                      {ch.kind === 'RADIO' ? <Radio size={9} /> : <Headphones size={9} />}
                    </EmeraldGoldIconBadge>
                    {ch.name}
                  </button>
                );
              })}
            </div>
          </header>

          <div className="px-4 pt-4 pb-24 space-y-3.5">
            {/* FIESTA 3-STRIPE SPURS LOGO FOCAL POINT HERO SHOWCASE */}
            <div className="relative h-44 sm:h-48 rounded-2xl overflow-hidden border border-[#FACC15]/45 bg-[#050608] shadow-[0_14px_34px_rgba(0,0,0,0.9)]">
              <img
                src="/assets/aistudio/IMG_4295_96bde3ab.jpeg"
                alt="San Antonio Spurs Fiesta 3-Stripe Court"
                className="w-full h-full object-cover object-center opacity-50"
              />
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_42%,rgba(5,7,10,0.35)_0%,rgba(4,5,8,0.82)_72%,rgba(0,0,0,0.95)_100%)]" />
              <div className="absolute inset-0 flex items-center justify-center pb-7 pointer-events-none">
                <SpursCrestLogo
                  sizeClass="w-28 h-24 sm:w-32 sm:h-28"
                  theme={appTheme}
                  animatedSheen={true}
                  ariaLabel="San Antonio Spurs 3-Stripe Fiesta Focal Logo"
                />
              </div>
              <div className="absolute inset-x-3 bottom-2.5 flex items-end justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[9px] font-black tracking-[0.2em] uppercase text-[#5EEAD4] block">
                    FROST BANK CENTER &middot; FIESTA 3-STRIPE CREST
                  </span>
                  <span className="text-xs font-black uppercase text-white truncate block">
                    {currentEvent.title}
                  </span>
                </div>
                <span className="text-[9px] font-mono font-black px-2 py-0.5 rounded bg-[#FFCD00] text-black flex-shrink-0">
                  {currentEvent.time}
                </span>
              </div>
            </div>

            {/* ACTIVE OPERATOR PHONE & THEME QUICK CARD */}
            <div className={`rounded-2xl border p-3.5 space-y-2.5 backdrop-blur-md ${
              isFiesta ? 'bg-[#09181C]/90 border-[#00B2A9]/60' : 'bg-[#0E1116]/90 border-[#C4CED4]/35'
            }`}>
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-black uppercase text-white truncate">{currentUser.name}</div>
                  <div className="text-[11px] font-mono text-[#5EEAD4] truncate">
                    {currentUser.phone || 'No phone saved'} &bull; {currentUser.shift} SHIFT
                  </div>
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <button
                    type="button"
                    onClick={cycleArenaBackdrop}
                    className="px-2.5 py-1.5 rounded-xl bg-white/10 border border-white/20 text-[10px] font-black uppercase text-white flex items-center gap-1 hover:bg-white/20 transition"
                    title="Cycle Fiesta / Arena / Court / Dark Backdrop"
                  >
                    <Layers size={11} />
                    {arenaBackdrop === 'FIESTA_ARENA'
                      ? 'Fiesta BG'
                      : arenaBackdrop === 'ARENA_LIGHTS'
                      ? 'Arena BG'
                      : arenaBackdrop === 'COURT_FLOOR'
                      ? 'Court BG'
                      : 'Dark BG'}
                  </button>
                  <button
                    onClick={() => setAppTheme(isFiesta ? 'SPURS_SILVER' : 'FIESTA_CLASSIC')}
                    className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase flex-shrink-0 transition ${
                      isFiesta
                        ? 'bg-gradient-to-r from-[#00B2A9] via-[#FFCD00] to-[#EF426F] text-black'
                        : 'bg-gradient-to-r from-[#FDE68A] via-white to-[#C4CED4] text-black'
                    }`}
                  >
                    {isFiesta ? 'Fiesta On' : 'Silver Mode'}
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setAppStage('ROSTER_CARDS')}
                  className="py-2.5 rounded-xl bg-gradient-to-r from-[#E2E8F0] via-white to-[#C4CED4] text-black text-[11px] font-black uppercase shadow"
                >
                  Player Check-In Deck
                </button>
                <button
                  onClick={openProfileModal}
                  className="py-2.5 rounded-xl bg-white/10 border border-white/20 text-white text-[11px] font-black uppercase hover:bg-white/20 transition"
                >
                  Phone &amp; Profile
                </button>
              </div>
            </div>

            {/* MANAGEMENT LIVE FEED / AUDIT LOG BANNER AT TOP OF HOME HUB */}
            <ManagementLiveFeedBanner auditLog={auditLog} />

            {/* STAGGERED SHIFT SQUAD SECTION */}
            <div className="flex justify-between items-end pt-1 gap-2">
              <div>
                <h2 className="text-lg font-black uppercase tracking-tight text-white leading-none">
                  CREW CHECK-INS &amp; ACTIVE SQUAD
                </h2>
                <span className={`text-[10px] font-bold uppercase tracking-wider block mt-0.5 ${
                  activeWeekStatus === 'WEEK 2: DRAFT SCHEDULE' ? 'text-[#FFCD00]' : 'text-[#5EEAD4]'
                }`}>
                  {activeWeekStatus} &middot; LEADS: {currentEvent.leads}
                </span>
                <span className={`text-[10px] font-mono font-black uppercase block mt-0.5 ${
                  shiftCountdown.isUrgent ? 'text-[#EF426F]' : 'text-[#FFCD00]'
                }`}>
                  SHIFT CLOCK: {shiftCountdown.display} ({shiftCountdown.endLabel})
                </span>
              </div>
              <button
                onClick={() => openManagerModal('SCHEDULE_EDITOR')}
                className="text-[10px] font-black uppercase px-2.5 py-1.5 rounded-lg bg-[#FFCD00]/15 border border-[#FFCD00]/50 text-[#FFCD00] hover:bg-[#FFCD00] hover:text-black transition whitespace-nowrap flex-shrink-0 inline-flex items-center gap-1"
              >
                <Clock size={12} /> 2-WK SHIFTS
              </button>
            </div>

            {/* 1. MORNING SHIFT CARD */}
            <div className="rounded-2xl bg-gradient-to-br from-[#0A1318] via-[#090B0E] to-[#0A0C10] border-2 border-[#00B2A9]/75 p-4 shadow-[0_0_25px_rgba(0,178,169,0.2)]">
              <div className="flex justify-between items-start mb-3">
                <div>
                  <h3 className="text-base font-black text-white uppercase leading-none">MORNING SHIFT</h3>
                  <span className="text-xs font-mono font-bold text-[#5EEAD4]">(3:30 AM - 12:00 PM) &middot; {morningCrew.length} CREW</span>
                </div>
                <button
                  onClick={() => handleCrewCheckIn(currentUser.id, 'AM')}
                  className="px-3 py-1 rounded-lg bg-[#00B2A9]/25 border border-[#00B2A9] text-white text-[10px] font-black uppercase tracking-wider hover:bg-[#00B2A9] hover:text-black transition whitespace-nowrap"
                >
                  {currentUser.shift === 'AM' && currentUser.isOnFloor ? 'CHECKED IN' : 'CHECK IN AM'}
                </button>
              </div>

              <div className="space-y-2">
                {morningCrew.slice(0, 5).map(member => (
                  <div key={member.id} className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className={`h-7 w-7 rounded-full flex items-center justify-center font-black text-xs border flex-shrink-0 ${
                        member.isOnFloor ? 'bg-[#00B2A9]/25 border-[#00B2A9] text-white' : 'bg-white/5 border-white/15 text-neutral-400'
                      }`}>
                        {member.name[0]}
                      </div>
                      <div className="min-w-0">
                        <span className="text-xs font-black text-white uppercase block truncate">
                          {member.name}{' '}
                          <span className={member.isOnFloor ? 'text-[#5EEAD4] font-bold' : 'text-neutral-400 font-normal'}>
                            ({member.role === 'LEAD' ? 'Lead - ' : ''}{member.isOnFloor ? 'In' : 'Sched'})
                          </span>
                        </span>
                        <span className="text-[10px] font-mono font-bold text-[#A1A1AA] block">{member.callTime}</span>
                      </div>
                    </div>
                    {(isManager || member.id === currentUser.id) && (
                      <button
                        onClick={() => toggleMemberCheckInStatus(member.id)}
                        className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-white/10 text-white hover:bg-white hover:text-black transition whitespace-nowrap flex-shrink-0"
                      >
                        {member.isOnFloor ? 'OUT' : 'CHECK IN'}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* 2. MID-DAY SHIFT CARD */}
            <div className="rounded-2xl bg-gradient-to-br from-[#241E05] via-[#12110B] to-[#0A0C10] border-2 border-[#FFCD00]/75 p-4 shadow-[0_0_25px_rgba(255,205,0,0.18)]">
              <div className="flex justify-between items-start mb-3">
                <div>
                  <h3 className="text-base font-black text-white uppercase leading-none">MID-DAY SHIFT</h3>
                  <span className="text-xs font-mono font-bold text-[#FFCD00]">(11:00 AM - 7:00 PM) &middot; {midCrew.length} CREW</span>
                </div>
                <button
                  onClick={() => handleCrewCheckIn(currentUser.id, 'MID')}
                  className="px-3 py-1 rounded-lg bg-[#FFCD00]/20 border border-[#FFCD00] text-[#FFCD00] text-[10px] font-black uppercase tracking-wider hover:bg-[#FFCD00] hover:text-black transition whitespace-nowrap"
                >
                  CREW CHECK-IN / JOIN
                </button>
              </div>

              <div className="space-y-2">
                {midCrew.slice(0, 5).map(member => (
                  <div key={member.id} className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className={`h-7 w-7 rounded-full flex items-center justify-center font-black text-xs border flex-shrink-0 ${
                        member.isOnFloor ? 'bg-[#FFCD00]/20 border-[#FFCD00] text-[#FFCD00]' : 'bg-white/5 border-white/15 text-neutral-400'
                      }`}>
                        {member.name[0]}
                      </div>
                      <div className="min-w-0">
                        <span className="text-xs font-black text-white uppercase block truncate">
                          {member.name}{' '}
                          <span className={member.isOnFloor ? 'text-[#5EEAD4] font-bold' : 'text-[#FFCD00]/80 font-normal'}>
                            ({member.isOnFloor ? 'In' : 'Sched'})
                          </span>
                        </span>
                        <span className="text-[10px] font-mono font-bold text-[#A1A1AA] block">{member.callTime}</span>
                      </div>
                    </div>
                    {(isManager || member.id === currentUser.id) && (
                      <button
                        onClick={() => toggleMemberCheckInStatus(member.id)}
                        className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-white/10 text-white hover:bg-white hover:text-black transition whitespace-nowrap flex-shrink-0"
                      >
                        {member.isOnFloor ? 'OUT' : 'CHECK IN'}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* 3. EVENT SHIFT CARD */}
            <div className="rounded-2xl bg-[#0A0C10] border border-[#EF426F]/50 p-4">
              <div className="flex justify-between items-start mb-3">
                <div>
                  <h3 className="text-base font-black text-white uppercase leading-none">EVENT SHIFT</h3>
                  <span className="text-xs font-mono font-bold text-[#EF426F]">(5:00 PM - 12:30 AM) &middot; {eventCrew.length} CREW</span>
                </div>
                <button
                  onClick={() => handleCrewCheckIn(currentUser.id, 'EVENT')}
                  className="px-3 py-1 rounded-lg bg-[#EF426F]/20 border border-[#EF426F] text-white text-[10px] font-black uppercase tracking-wider hover:bg-[#EF426F] transition whitespace-nowrap"
                >
                  {currentUser.shift === 'EVENT' && currentUser.isOnFloor ? 'CHECKED IN' : 'CHECK IN EVENT'}
                </button>
              </div>

              <div className="space-y-2">
                {eventCrew.slice(0, 5).map(member => (
                  <div key={member.id} className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className={`h-7 w-7 rounded-full flex items-center justify-center font-black text-xs border flex-shrink-0 ${
                        member.isOnFloor ? 'bg-[#EF426F]/25 border-[#EF426F] text-white' : 'bg-white/5 border-white/15 text-neutral-400'
                      }`}>
                        {member.name[0]}
                      </div>
                      <div className="min-w-0">
                        <span className="text-xs font-black text-white uppercase block truncate">
                          {member.name}{' '}
                          {member.isOnFloor && <span className="text-[#5EEAD4] font-bold">(In)</span>}
                        </span>
                        <span className="text-[10px] font-mono font-bold text-[#A1A1AA] block">{member.callTime}</span>
                      </div>
                    </div>
                    {(isManager || member.id === currentUser.id) && (
                      <button
                        onClick={() => toggleMemberCheckInStatus(member.id)}
                        className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-white/10 text-white hover:bg-white hover:text-black transition whitespace-nowrap flex-shrink-0"
                      >
                        {member.isOnFloor ? 'OUT' : 'CHECK IN'}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* 4. CALL-INS & OFF TODAY TRACKER CARD */}
            <div className="rounded-2xl bg-[#11080B] border border-[#EF426F]/45 p-4">
              <div className="flex justify-between items-center mb-3 gap-2">
                <div>
                  <h3 className="text-sm font-black text-white uppercase leading-none flex items-center gap-1.5">
                    <PhoneOff size={14} className="text-[#EF426F]" /> CALL-INS &amp; OFF TODAY ({offAndCallInCrew.length})
                  </h3>
                  <span className="text-[10px] font-bold text-[#A1A1AA] uppercase block mt-1">
                    {selectedDay} {MONTH_NAMES[selectedMonth].slice(0, 3)} ATTENDANCE OVERRIDES
                  </span>
                </div>
                <button
                  onClick={() => openManagerModal('SUB')}
                  className="px-2.5 py-1.5 rounded-lg bg-[#EF426F]/20 border border-[#EF426F]/60 text-[#FDA4AF] hover:bg-[#EF426F] hover:text-white text-[10px] font-black uppercase transition whitespace-nowrap"
                >
                  + LOG CALL-IN / SUB
                </button>
              </div>

              {offAndCallInCrew.length === 0 ? (
                <p className="text-[11px] font-bold text-[#71717A] uppercase">
                  FULL CREW SCHEDULED — NO CALL-INS OR OFF MARKERS TODAY
                </p>
              ) : (
                <div className="space-y-2">
                  {offAndCallInCrew.map(member => (
                    <div key={member.id} className="flex items-center justify-between gap-2 bg-black/50 border border-white/10 rounded-xl px-3 py-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-black text-white uppercase">{member.name}</span>
                          <span className={`text-[9px] font-black px-1.5 py-0.5 rounded uppercase ${
                            member.isCallInOut || member.shift === 'CALL-IN'
                              ? 'bg-[#EF426F]/25 text-[#FDA4AF]'
                              : 'bg-white/10 text-[#A1A1AA]'
                          }`}>
                            {member.isCallInOut || member.shift === 'CALL-IN' ? 'CALL-IN OUT' : 'OFF TODAY'}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono text-[#A1A1AA] block truncate">
                          {member.callTime}
                        </span>
                      </div>
                      {isManager && (
                        <button
                          onClick={() => handleUpdateMemberScheduleForDate(member.id, 'AM', DEFAULT_CALL_TIMES.AM, false)}
                          className="text-[9px] font-black uppercase px-2.5 py-1 rounded-lg bg-white/10 hover:bg-[#00B2A9] hover:text-black text-white transition whitespace-nowrap flex-shrink-0"
                        >
                          RESTORE SHIFT
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* TEAM STATS & ACTIVE BOARD FOOTER CARD */}
            <div
              onClick={() => navigateToHub('TASKS')}
              className="rounded-2xl bg-[#0A0C10] border border-white/25 p-4 cursor-pointer hover:border-white transition"
            >
              <div className="flex justify-between items-center mb-3">
                <span className="text-xs font-black uppercase tracking-wider text-white">
                  TEAM STATS &amp; ACTIVE BOARD
                </span>
                <ChevronRight size={16} className="text-[#C4CED4]" />
              </div>

              <div className="grid grid-cols-3 gap-2 text-center divide-x divide-white/15">
                <div>
                  <span className="text-2xl font-black text-white block leading-none">{onFloorSquad.length}</span>
                  <span className="text-[9px] font-bold text-[#C4CED4] uppercase mt-1 block">CHECKED IN</span>
                </div>
                <div>
                  <span className="text-2xl font-black text-[#FFCD00] block leading-none">{progressPct}% FG</span>
                  <span className="text-[9px] font-bold text-[#C4CED4] uppercase mt-1 block">
                    TASKS: {completedCount}/{totalCount}
                  </span>
                </div>
                <div>
                  <span className="text-2xl font-black text-white font-mono block leading-none">{shotClockSeconds}s</span>
                  <span className="text-[9px] font-bold text-[#C4CED4] uppercase mt-1 block">SHOT CLOCK</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* HUB 2: SCHEDULE (12-MONTH CALENDAR & 2-WK SHIFT SCHEDULE) */}
      {/* ========================================================= */}
      {activeHub === 'SCHEDULE' && (
        <div className="relative z-10 pt-16 px-4 max-w-lg mx-auto pb-24">
          <div className="flex items-center justify-between mb-3.5 bg-[#0A0C10] border-2 border-[#C4CED4]/40 p-3.5 rounded-2xl">
            <button
              onClick={() => {
                if (selectedMonth === 0) {
                  setSelectedMonth(11);
                  setSelectedYear(selectedYear - 1);
                } else {
                  setSelectedMonth(selectedMonth - 1);
                }
              }}
              className="p-2 rounded-xl bg-white/10 hover:bg-white hover:text-black transition"
            >
              <ChevronLeft size={20} />
            </button>

            <div className="text-center">
              <span className="text-[11px] font-black tracking-widest text-[#C4CED4] uppercase block">
                FROST BANK CENTER SCHEDULE
              </span>
              <h2 className="text-2xl font-black tracking-tight text-white uppercase">
                {MONTH_NAMES[selectedMonth]} {selectedYear}
              </h2>
            </div>

            <button
              onClick={() => {
                if (selectedMonth === 11) {
                  setSelectedMonth(0);
                  setSelectedYear(selectedYear + 1);
                } else {
                  setSelectedMonth(selectedMonth + 1);
                }
              }}
              className="p-2 rounded-xl bg-white/10 hover:bg-white hover:text-black transition"
            >
              <ChevronRight size={20} />
            </button>
          </div>

          <div className="flex flex-wrap justify-between items-center gap-2 mb-3">
            <div className="flex items-center gap-1.5">
              <span className={`text-[10px] font-black uppercase px-2.5 py-1 rounded-lg border whitespace-nowrap ${
                activeWeekStatus === 'WEEK 2: DRAFT SCHEDULE'
                  ? 'bg-[#FFCD00]/15 border-[#FFCD00]/60 text-[#FFCD00]'
                  : 'bg-[#00B2A9]/15 border-[#00B2A9]/60 text-[#5EEAD4]'
              }`}>
                {activeWeekStatus}
              </span>
              {isManager && activeWeekStatus === 'WEEK 2: DRAFT SCHEDULE' && (
                <button
                  onClick={() => {
                    setWeekStatusMap(prev => ({ ...prev, [activeDateKey]: 'WEEK 1: FINAL SCHEDULE' }));
                    logAudit('PROMOTED SCHEDULE', `${selectedDay} ${MONTH_NAMES[selectedMonth].slice(0, 3)} -> FINAL`);
                    playSound('swish');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#00B2A9] text-black text-[10px] font-black uppercase whitespace-nowrap shadow hover:opacity-90 transition"
                >
                  Mark Final
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <div className="flex rounded-xl bg-black/70 border border-white/15 p-0.5">
                <button
                  type="button"
                  onClick={() => setScheduleViewMode('CALENDAR')}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase transition ${
                    scheduleViewMode === 'CALENDAR' ? 'bg-white text-black' : 'text-[#A1A1AA]'
                  }`}
                >
                  CALENDAR
                </button>
                <button
                  type="button"
                  onClick={() => setScheduleViewMode('SEASON_LIST')}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase transition ${
                    scheduleViewMode === 'SEASON_LIST' ? 'bg-[#FFCD00] text-black' : 'text-[#A1A1AA]'
                  }`}
                >
                  SEASON ({SEASON_GAMES.length})
                </button>
              </div>
              <button
                onClick={() => openManagerModal('SCHEDULE_EDITOR')}
                className="px-2.5 py-2 rounded-xl text-[10px] font-black uppercase flex items-center gap-1 bg-[#FFCD00] text-black shadow-md whitespace-nowrap active:scale-95 transition"
              >
                {!isManager && <Lock size={12} />}
                <Clock size={13} strokeWidth={2.5} /> 2-WK SHIFTS
              </button>
              <button
                onClick={() => (isManager ? setShowAddEventModal(true) : setShowAdminPinModal(true))}
                className="px-2.5 py-2 rounded-xl text-[10px] font-black uppercase flex items-center gap-1 bg-white text-black shadow-md whitespace-nowrap"
              >
                <Plus size={13} strokeWidth={3} /> GAME
              </button>
            </div>
          </div>

          {scheduleViewMode === 'SEASON_LIST' ? (
            <div className="space-y-3 mb-4">
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {['ALL', 'OCT 2026', 'NOV 2026', 'DEC 2026', 'JAN 2027', 'FEB 2027', 'MAR 2027', 'APR 2027'].map(m => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMonthFilter(m)}
                    className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase whitespace-nowrap border transition ${
                      monthFilter === m
                        ? 'bg-[#FFCD00] text-black border-[#FFCD00]'
                        : 'bg-[#090B0E] border-white/15 text-[#A1A1AA] hover:text-white'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>

              <div className="space-y-2 max-h-[54vh] overflow-y-auto pr-1">
                {(() => {
                  const baseKeys = new Set(SEASON_GAMES.map(g => isoToCalendarKey(g.key)));
                  const customGames: SeasonGameSpec[] = Object.values(eventsDatabase)
                    .filter(ev => !baseKeys.has(ev.dateKey) && ev.config !== 'OFF')
                    .map(ev => {
                      const [yStr, mStr, dStr] = ev.dateKey.split('-');
                      const mIdx = parseInt(mStr, 10);
                      const mShort = MONTH_NAMES[mIdx]?.slice(0, 3) || 'OPS';
                      return {
                        key: `${yStr}-${String(mIdx + 1).padStart(2, '0')}-${String(parseInt(dStr, 10)).padStart(2, '0')}`,
                        dateLabel: ev.dateLabel || `${mShort} ${dStr}`,
                        monthLabel: ev.monthLabel || `${mShort} ${yStr}`,
                        matchup: ev.title,
                        time: ev.time,
                        venue: ev.venue || 'Frost Bank Center',
                        isHome: ev.isHome,
                        status: ev.gameStatus || 'UPCOMING',
                        result: ev.resultOrTime !== ev.time ? ev.resultOrTime : undefined,
                        weekMode: weekStatusMap[ev.dateKey] === 'WEEK 1: FINAL SCHEDULE' ? 'WEEK 1: FINAL' : 'WEEK 2: DRAFT'
                      };
                    });
                  const combined = [...SEASON_GAMES, ...customGames].filter(
                    g => monthFilter === 'ALL' || g.monthLabel === monthFilter
                  );
                  return combined.map(g => {
                    const calKey = isoToCalendarKey(g.key);
                    const isSelectedGame = calKey === activeDateKey;
                    const liveStatus = weekStatusMap[calKey]
                      ? weekStatusMap[calKey] === 'WEEK 1: FINAL SCHEDULE'
                        ? 'WEEK 1: FINAL'
                        : 'WEEK 2: DRAFT'
                      : g.weekMode;
                    return (
                      <button
                        key={g.key}
                        type="button"
                        onClick={() => {
                          const [yy, mm, dd] = g.key.split('-').map(n => parseInt(n, 10));
                          if (yy && mm && dd) {
                            setSelectedYear(yy);
                            setSelectedMonth(mm - 1);
                            setSelectedDay(dd);
                          }
                          playSound('click');
                        }}
                        className={`w-full p-3 rounded-2xl border text-left flex justify-between items-center gap-2 transition ${
                          isSelectedGame
                            ? 'bg-gradient-to-r from-[#FFCD00] to-[#F59E0B] text-black border-white shadow-[0_0_20px_rgba(255,205,0,0.3)]'
                            : 'bg-[#090B0E] border-white/15 text-white hover:border-white/40'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-black uppercase truncate">{g.matchup}</div>
                          <div className={`text-[10px] font-bold truncate ${isSelectedGame ? 'text-black/80' : 'text-[#A1A1AA]'}`}>
                            {g.dateLabel} &middot; {g.time} &middot; {g.venue}
                          </div>
                        </div>
                        <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded flex-shrink-0 ${
                          isSelectedGame
                            ? 'bg-black/20 text-black'
                            : g.result
                            ? 'bg-white/10 text-[#E2E8F0]'
                            : liveStatus === 'WEEK 1: FINAL'
                            ? 'bg-[#00B2A9]/20 text-[#5EEAD4]'
                            : 'bg-[#FFCD00]/20 text-[#FFCD00]'
                        }`}>
                          {g.result || liveStatus}
                        </span>
                      </button>
                    );
                  });
                })()}
              </div>
            </div>
          ) : (
            <div className="bg-[#090B0E] border border-white/15 rounded-2xl p-2.5 mb-4 shadow-xl">
              <div className="grid grid-cols-7 text-center mb-2">
                {['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].map(d => (
                  <span key={d} className="text-[11px] font-black text-[#71717A] tracking-wider">{d}</span>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1 text-center">
                {Array.from({ length: firstDayOfMonthIndex }).map((_, i) => (
                  <div key={`empty-${i}`} className="h-16 rounded-lg bg-transparent" />
                ))}

                {Array.from({ length: daysInCurrentMonth }).map((_, i) => {
                  const dayNum = i + 1;
                  const dateKey = `${selectedYear}-${selectedMonth}-${dayNum}`;
                  const eventInfo = eventsDatabase[dateKey];
                  const isSelected = selectedDay === dayNum;
                  const dayWeekStatus = getWeekStatusForDate(dateKey, dayNum);
                  const isDayDraft = dayWeekStatus === 'WEEK 2: DRAFT SCHEDULE';

                  return (
                    <button
                      key={dayNum}
                      onClick={() => setSelectedDay(dayNum)}
                      className={`h-20 rounded-xl border flex flex-col items-center justify-between p-1 transition-all ${
                        isSelected
                          ? 'bg-gradient-to-br from-white via-[#C4CED4] to-white text-black border-white shadow-[0_0_20px_rgba(196,206,212,0.5)] scale-105 z-10'
                          : eventInfo
                          ? 'bg-[#12151C] border-[#C4CED4]/35 text-white hover:border-white'
                          : 'bg-black/40 border-white/5 text-[#55555C]'
                      }`}
                    >
                      <div className="flex justify-between w-full px-0.5 items-center">
                        <span className="text-[11px] font-black leading-none">{dayNum}</span>
                        {eventInfo ? (
                          <span className={`text-[7px] font-black px-1 rounded uppercase ${
                            isDayDraft
                              ? 'bg-[#FFCD00] text-black'
                              : eventInfo.isHome
                              ? 'bg-[#00B2A9] text-black'
                              : 'bg-white/20 text-white'
                          }`}>
                            {isDayDraft ? 'DRFT' : 'FNL'}
                          </span>
                        ) : isDayDraft ? (
                          <span className="text-[7px] font-black text-[#FFCD00]/75">DRFT</span>
                        ) : null}
                      </div>

                      {eventInfo ? (
                        <div className="flex flex-col items-center justify-center my-auto">
                          <span className={`text-[9px] font-black uppercase tracking-tight leading-none px-1 py-0.5 rounded ${
                            eventInfo.config === 'CUP COURT'
                              ? 'bg-black text-[#FFCD00] border border-[#FFCD00]/40'
                              : isSelected ? 'text-black' : 'text-white'
                          }`}>
                            {eventInfo.opponent || eventInfo.config}
                          </span>
                          <span className={`text-[9px] font-bold mt-1 ${isSelected ? 'text-black' : 'text-[#A1A1AA]'}`}>
                            {eventInfo.tasks.length} TSK
                          </span>
                        </div>
                      ) : (
                        <div className="h-6" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="bg-[#0A0C10] border-2 border-[#C4CED4]/50 rounded-2xl p-5 shadow-xl mb-4">
            <div className="flex justify-between items-center gap-2 mb-1">
              <span className="text-xs font-black tracking-widest uppercase block text-[#C4CED4]">
                {currentEvent.dateLabel || `${selectedDay} ${MONTH_NAMES[selectedMonth]} ${selectedYear}`}
              </span>
              <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full border whitespace-nowrap ${
                activeWeekStatus === 'WEEK 2: DRAFT SCHEDULE'
                  ? 'bg-[#FFCD00]/20 border-[#FFCD00] text-[#FFCD00]'
                  : 'bg-[#00B2A9]/20 border-[#00B2A9] text-[#5EEAD4]'
              }`}>
                {activeWeekStatus}
              </span>
            </div>
            <h3 className="text-xl font-black tracking-tight text-white uppercase mt-0.5">
              {currentEvent.title}
            </h3>
            <p className="text-xs font-bold text-[#5EEAD4] uppercase mt-1">
              {currentEvent.venue || 'Frost Bank Center'} &middot; {currentEvent.time}
              {currentEvent.resultOrTime && currentEvent.resultOrTime !== currentEvent.time ? ` • ${currentEvent.resultOrTime}` : ''}
            </p>
            <p className="text-[11px] font-bold text-[#A1A1AA] uppercase mt-1">
              LEADS: {currentEvent.leads}
            </p>

            <div className="flex gap-2.5 mt-4">
              <button
                onClick={() => openManagerModal('DISPATCH')}
                className="flex-1 py-3.5 bg-[#161920] hover:bg-[#222630] text-white border border-white/20 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition whitespace-nowrap"
              >
                <UploadCloud size={18} /> PRESETS / BRIEF
              </button>
              <button
                onClick={() => navigateToHub('TASKS')}
                className="flex-1 py-3.5 bg-white text-black font-black rounded-xl text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition whitespace-nowrap"
              >
                TASK HUD ({dayTasks.length}) <ArrowRight size={18} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* HUB 3: TASK HUD · 3D WEBGL HOOP & ACTIVE SQUAD BOARD      */}
      {/* ========================================================= */}
      {activeHub === 'TASKS' && (
        <div className="relative z-10 max-w-lg mx-auto">
          {/* 1. FROZEN TOP HEADER + BASKETBALL GOAL BAR (stays locked while tasks below scroll) */}
          <div className="sticky top-0 z-30 border-b border-[#FACC15]/35 px-4 pt-2.5 pb-2.5">
            <div className="absolute inset-0 -z-10 bg-[#050608]/92 backdrop-blur-md pointer-events-none" />
            <div className="flex items-center justify-between pr-48 mb-1.5">
              <div className="flex items-center gap-2 min-w-0">
                <TexasSpursHeaderLogo sizeClass="w-9 h-8" />
                <div className="min-w-0">
                  <span className="text-[11px] font-black uppercase tracking-wider text-white block leading-none truncate">
                    FROST BANK CENTER
                  </span>
                  <span className="text-[9px] font-bold uppercase tracking-widest text-[#FACC15] block mt-0.5 truncate">
                    SPURS OPS PULSE &middot; TASK HUD
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-1.5 mb-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  onClick={handleToggleSelfFloorStatus}
                  className={`px-2 py-1 rounded-lg border text-[10px] font-black uppercase flex items-center gap-1 whitespace-nowrap transition ${
                    currentUser.isOnFloor
                      ? 'bg-[#EF426F]/20 border-[#EF426F]/60 text-[#FDA4AF]'
                      : 'bg-[#00B2A9]/20 border-[#00B2A9]/60 text-[#5EEAD4]'
                  }`}
                >
                  {currentUser.isOnFloor ? <LogOut size={11} /> : <UserCheck size={11} />}
                  {currentUser.isOnFloor ? 'OUT' : 'IN'}
                </button>
                <button
                  onClick={openProfileModal}
                  className="px-2 py-1 rounded-lg bg-black/80 border border-[#FACC15]/50 text-white text-[10px] font-black uppercase whitespace-nowrap"
                >
                  {currentUser.name.split(' ')[0]} &middot; {currentUser.shift}
                </button>
                <button
                  type="button"
                  onClick={cycleArenaBackdrop}
                  className="px-2 py-1 rounded-lg bg-black/80 border border-[#FACC15]/45 text-[#FEF08A] text-[10px] font-black uppercase flex items-center gap-1 whitespace-nowrap hover:bg-[#FACC15] hover:text-black transition"
                  title="Switch Fiesta / Arena / Court / Dark Background"
                >
                  <Layers size={10} />
                  {arenaBackdrop === 'FIESTA_ARENA'
                    ? 'Fiesta BG'
                    : arenaBackdrop === 'ARENA_LIGHTS'
                    ? 'Arena BG'
                    : arenaBackdrop === 'COURT_FLOOR'
                    ? 'Court BG'
                    : 'Dark BG'}
                </button>
              </div>

              <div className="flex items-center gap-1.5 flex-shrink-0">
                <button
                  onClick={() => setShowNotifDrawer(true)}
                  className="relative hover:scale-105 transition"
                  title="Assigned Task Alerts"
                  aria-label="Open task assignment alerts"
                >
                  <EmeraldGoldIconBadge sizeClass="w-8 h-8" active={unreadNotifCount > 0}>
                    <Bell size={14} />
                  </EmeraldGoldIconBadge>
                  {unreadNotifCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#EF426F] text-white text-[9px] font-black flex items-center justify-center shadow">
                      {unreadNotifCount}
                    </span>
                  )}
                </button>
                <button
                  onClick={() => setShowCommsDrawer(true)}
                  className="relative hover:scale-105 transition"
                  title="Floor Comms Chat & Lead Calls"
                  aria-label="Open floor comms"
                >
                  <EmeraldGoldIconBadge sizeClass="w-8 h-8">
                    <Phone size={14} />
                  </EmeraldGoldIconBadge>
                  <span className="absolute top-0 right-0 w-2.5 h-2.5 rounded-full bg-[#EF426F] border border-black" />
                </button>
              </div>
            </div>

            {/* FROZEN TOP GOAL PANE (zooms smoothly to center-screen on SWISH / CLANK) */}
            {shotZoom && <div className="h-[104px] w-full" aria-hidden="true" />}
            <div
              onClick={shotZoom ? () => setShotZoom(null) : undefined}
              className={
                shotZoom
                  ? 'fixed inset-0 z-[58] bg-black/82 backdrop-blur-sm flex flex-col items-center justify-center p-6 cursor-pointer'
                  : 'relative rounded-2xl border border-[#FFCD00]/45 bg-[linear-gradient(180deg,#11131A_0%,#06070A_100%)] p-2 shadow-[0_0_20px_rgba(0,0,0,0.65)]'
              }
            >
              <div
                className={
                  shotZoom
                    ? 'w-80 max-w-[92vw] rounded-3xl border-2 border-[#FFCD00] bg-[#090B10] p-4 flex flex-col items-center shadow-[0_0_55px_rgba(255,205,0,0.48)] scale-105 transition-transform duration-300'
                    : 'grid grid-cols-12 gap-2 items-center'
                }
              >
                {!shotZoom && (
                  <div className="col-span-3 text-left">
                    <span className="text-[8px] font-black uppercase tracking-wider text-[#A1A1AA] block">
                      CHECKED IN:
                    </span>
                    <span className="text-sm font-black text-white block mt-0.5 leading-none">
                      {onFloorSquad.length} CREW
                    </span>
                    <span className={`text-[9px] font-mono font-black block mt-1 leading-none ${
                      shiftCountdown.isUrgent ? 'text-[#EF426F]' : 'text-[#5EEAD4]'
                    }`}>
                      {shiftCountdown.display}
                    </span>
                  </div>
                )}

                <div className={shotZoom ? 'w-full flex flex-col items-center' : 'col-span-6 flex flex-col items-center'}>
                  {!shotZoom && (
                    <div className="w-full text-center mb-0.5">
                      <span className="text-[8px] font-black uppercase tracking-wider text-[#FFCD00] block">
                        {progressPct}% FG ({completedCount}/{totalCount} BUCKETS)
                      </span>
                    </div>
                  )}
                  <div
                    ref={hoopThreeRef}
                    className={
                      shotZoom
                        ? 'w-full h-44 rounded-2xl overflow-hidden bg-black/80 border border-[#FFCD00]/50 mb-3'
                        : 'w-full h-20 rounded-xl overflow-hidden bg-black/75 border border-[#FFCD00]/30'
                    }
                  />
                </div>

                {shotZoom ? (
                  <div className="text-center">
                    <span className={`text-xs font-black uppercase tracking-widest block mb-1 ${
                      shotZoom === 'swish' ? 'text-[#5EEAD4]' : 'text-[#FDA4AF]'
                    }`}>
                      {shotZoom === 'swish' ? 'SWISH • BUCKET GOOD' : 'CLANK • OFF THE RIM'}
                    </span>
                    <span className="text-xl font-black uppercase text-white block">
                      {shotZoom === 'swish' ? 'TASK COMPLETE' : 'TASK BLOCKED'}
                    </span>
                  </div>
                ) : (
                  <div className="col-span-3 flex flex-col items-end">
                    <span className="text-[8px] font-black uppercase tracking-wider text-[#A1A1AA] block mb-1">
                      SHOT CLOCK
                    </span>
                    <div className="bg-black border border-[#FFCD00]/45 rounded-lg px-2 py-1 shadow-inner">
                      <span className="font-mono text-base font-black text-[#FFCD00] drop-shadow-[0_0_8px_rgba(255,205,0,0.6)] leading-none">
                        {String(shotClockSeconds).padStart(2, '0')}s
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {shotZoom && (
                <span className="mt-5 px-4 py-2 rounded-full bg-[#FFCD00]/15 border border-[#FFCD00]/65 text-[11px] font-black uppercase tracking-widest text-[#FFCD00] shadow-lg">
                  Touch Screen Anywhere to Continue
                </span>
              )}
            </div>
          </div>

          {/* 2. SCROLLING TASK HUD WORKSPACE (scrolls naturally beneath the frozen goal) */}
          <main className="px-4 pt-3 pb-28 space-y-3">
            {/* Compact Event Date + Week Status */}
            <div className="flex justify-between items-center gap-2">
              <span className="text-[11px] font-black uppercase tracking-wider text-[#5EEAD4] truncate">
                {currentEvent.dateLabel || `${selectedDay} ${MONTH_NAMES[selectedMonth].slice(0, 3)}`} &middot; {currentEvent.title} &middot; {currentEvent.time}
              </span>
              <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded border whitespace-nowrap flex-shrink-0 ${
                activeWeekStatus === 'WEEK 2: DRAFT SCHEDULE'
                  ? 'bg-[#FFCD00]/15 border-[#FFCD00]/60 text-[#FFCD00]'
                  : 'bg-[#00B2A9]/15 border-[#00B2A9]/60 text-[#5EEAD4]'
              }`}>
                {activeWeekStatus}
              </span>
            </div>

            {/* 5 Official Spurs Arena Levels + Hot Sheet */}
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {(['EVENT LEVEL', 'CHARTER', 'PLAZA', 'TERRACE', 'BALCONY', 'HOT SHEET'] as ArenaLevel[]).map(level => (
                <button
                  key={level}
                  onClick={() => {
                    setSelectedLevel(level);
                    setTaskCursor(0);
                  }}
                  className={`flex-shrink-0 py-1.5 px-3 rounded-full text-[10px] font-black tracking-wider transition-all whitespace-nowrap uppercase border ${
                    selectedLevel === level
                      ? 'bg-white text-black border-white shadow-md'
                      : 'bg-[#12151C]/90 text-[#A1A1AA] border-white/15 hover:text-white'
                  }`}
                >
                  {level === 'HOT SHEET' ? '🔥 HOT SHEET' : level}
                </button>
              ))}
            </div>

            {/* Department + Shift Filters + Dossier/List Switcher */}
            <div className="space-y-2">
              <div className="flex gap-1.5">
                {(['ALL', 'ARENA OPS', 'GREG / FURNITURE'] as const).map(dept => (
                  <button
                    key={dept}
                    onClick={() => {
                      setDeptFilter(dept);
                      setTaskCursor(0);
                    }}
                    className={`flex-1 py-1.5 px-2 rounded-lg text-[10px] font-black uppercase tracking-wider border transition whitespace-nowrap ${
                      deptFilter === dept
                        ? 'bg-[#C4CED4] text-black border-white'
                        : 'bg-black/60 text-[#A1A1AA] border-white/15 hover:text-white'
                    }`}
                  >
                    {dept === 'ALL' ? 'ALL CREWS' : dept}
                  </button>
                ))}
              </div>

              <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                {(['ALL', 'MY_SHIFT', 'AM', 'MID', 'EVENT'] as const).map(sh => (
                  <button
                    key={sh}
                    onClick={() => {
                      setShiftTaskFilter(sh);
                      setTaskCursor(0);
                    }}
                    className={`flex-1 py-1.5 px-2 rounded-lg text-[9px] font-black uppercase tracking-wider border transition whitespace-nowrap ${
                      shiftTaskFilter === sh
                        ? 'bg-[#FFCD00] text-black border-[#FFCD00]'
                        : 'bg-black/60 text-[#A1A1AA] border-white/15 hover:text-white'
                    }`}
                  >
                    {sh === 'ALL' ? 'ALL SHIFTS' : sh === 'MY_SHIFT' ? `MY (${currentUser.shift})` : `${sh}`}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between gap-2 pt-0.5">
                <span className="text-[10px] font-black uppercase tracking-wider text-[#C4CED4]">
                  {filteredTasks.length} TASKS IN {selectedLevel}
                </span>
                <div className="flex rounded-lg bg-black/75 border border-white/15 p-0.5">
                  <button
                    type="button"
                    onClick={() => setTaskViewMode('DOSSIER')}
                    className={`px-2.5 py-1 rounded-md text-[9px] font-black uppercase transition ${
                      taskViewMode === 'DOSSIER' ? 'bg-[#FFCD00] text-black' : 'text-[#A1A1AA]'
                    }`}
                  >
                    DOSSIER SWIPE
                  </button>
                  <button
                    type="button"
                    onClick={() => setTaskViewMode('LIST')}
                    className={`px-2.5 py-1 rounded-md text-[9px] font-black uppercase transition ${
                      taskViewMode === 'LIST' ? 'bg-white text-black' : 'text-[#A1A1AA]'
                    }`}
                  >
                    ALL LIST
                  </button>
                </div>
              </div>
            </div>

            {/* PROMINENT TASK DOSSIER DECK OR FULL LIST */}
            {filteredTasks.length === 0 ? (
              <div className="bg-[#0A0C10]/90 border-2 border-dashed border-white/20 rounded-2xl p-8 text-center">
                <span className="text-sm font-black uppercase tracking-wider text-[#71717A] block mb-3">
                  NO TASKS LOGGED FOR {selectedLevel} ({deptFilter})
                </span>
                <button
                  onClick={() => {
                    setDispatchTab('PRESETS');
                    openManagerModal('DISPATCH');
                  }}
                  className="px-5 py-3 bg-white text-black font-black text-xs uppercase rounded-xl shadow-lg whitespace-nowrap"
                >
                  {isManager ? 'LOAD PRESET OR BRIEF' : 'MANAGER DISPATCH (PIN)'}
                </button>
              </div>
            ) : taskViewMode === 'DOSSIER' ? (
              (() => {
                const safeIdx = Math.max(0, Math.min(filteredTasks.length - 1, taskCursor));
                const dossierTask = filteredTasks[safeIdx];
                return (
                  <SwipeableTaskDossierCard
                    task={dossierTask}
                    index={safeIdx}
                    total={filteredTasks.length}
                    meName={currentUser.name}
                    isAdmin={isManager}
                    isFiesta={isFiesta}
                    onPrev={() => setTaskCursor(Math.max(0, safeIdx - 1))}
                    onNext={() => setTaskCursor(Math.min(filteredTasks.length - 1, safeIdx + 1))}
                    onClaim={() => handleAssignTask(dossierTask, currentUser, false)}
                    onUnclaim={() => handleUnclaimTask(dossierTask)}
                    onOpenAssign={() => {
                      setActiveAssignTask(dossierTask);
                      setShowAssignModal(true);
                    }}
                    onEdit={() => openEditTaskModal(dossierTask)}
                    onStrike={() => toggleStrikeTask(dossierTask)}
                    onShot={(kind) => (kind === 'done' ? markSwish(dossierTask) : markClank(dossierTask))}
                  />
                );
              })()
            ) : (
              filteredTasks.map(task => (
                <div
                  key={task.id}
                  className={`relative rounded-2xl border p-4 transition-all duration-200 shadow-lg backdrop-blur-sm ${
                    task.status === 'cancelled'
                      ? 'bg-[#090B0E]/80 border-white/10 opacity-75'
                      : task.status === 'completed'
                      ? 'bg-[#0A1318]/90 border-[#00B2A9]/80'
                      : task.status === 'missed'
                      ? 'bg-[#290B14]/90 border-[#EF426F]/80'
                      : 'bg-[#0D1016]/90 border-[#C4CED4]/30 hover:border-white/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full border flex items-center gap-1 whitespace-nowrap ${
                        task.dept === 'GREG / FURNITURE'
                          ? 'bg-[#EF426F]/20 text-white border-[#EF426F]/60'
                          : 'bg-[#00B2A9]/20 text-[#5EEAD4] border-[#00B2A9]/60'
                      }`}>
                        {task.dept === 'GREG / FURNITURE' ? <Sofa size={10} /> : <Wrench size={10} />}
                        {task.dept}
                      </span>

                      {task.roomTag && (
                        <span className="text-[10px] font-black text-[#C4CED4] uppercase tracking-wider">
                          {task.roomTag}
                        </span>
                      )}
                    </div>

                    {isManager && (
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => openEditTaskModal(task)}
                          title="Edit Task / Qty"
                          className="p-1 text-[#71717A] hover:text-white transition"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          onClick={() => toggleStrikeTask(task)}
                          title="Strike-Through / Cancel"
                          className={`p-1 transition ${
                            task.status === 'cancelled' ? 'text-[#EF426F]' : 'text-[#71717A] hover:text-[#EF426F]'
                          }`}
                        >
                          <Strikethrough size={14} />
                        </button>
                      </div>
                    )}
                  </div>

                  <p className={`text-sm sm:text-base font-black uppercase tracking-tight leading-snug mb-3 ${
                    task.status === 'cancelled'
                      ? 'line-through text-neutral-500 decoration-2 decoration-[#EF426F]'
                      : task.status === 'completed'
                      ? 'line-through text-[#5EEAD4]'
                      : task.status === 'missed'
                      ? 'text-[#FDA4AF]'
                      : 'text-white'
                  }`}>
                    {task.text}
                  </p>

                  {task.modNote && (
                    <div className="mb-3">
                      <span className="inline-block text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#EF426F]/20 text-white border border-[#EF426F]/50">
                        {task.modNote}
                      </span>
                    </div>
                  )}

                  {task.status !== 'cancelled' && (
                    <>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        {task.assignedTo ? (
                          <div className="flex items-center gap-2">
                            <div className="h-6 w-6 rounded-full bg-white/15 border border-[#C4CED4] text-white flex items-center justify-center font-black text-[10px]">
                              {task.assignedTo[0]}
                            </div>
                            <span className="text-[11px] font-black text-[#A1A1AA] uppercase">
                              CLAIMED BY <span className="text-white">{task.assignedTo}</span>{' '}
                              {task.assignedShift && `(${task.assignedShift} SHIFT)`}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[11px] font-bold text-[#71717A] uppercase">
                            UNCLAIMED &middot; ANY CHECKED-IN CREW
                          </span>
                        )}

                        <div className="flex items-center gap-1.5 flex-wrap justify-end">
                          {task.assignedTo !== currentUser.name && (
                            <button
                              type="button"
                              onClick={() => handleAssignTask(task, currentUser, false)}
                              className="px-3.5 py-1.5 bg-white hover:bg-[#C4CED4] text-black font-black text-[11px] uppercase rounded-lg shadow-md active:scale-95 transition whitespace-nowrap"
                            >
                              CLAIM TASK
                            </button>
                          )}
                          {task.assignedTo && (
                            <button
                              type="button"
                              onClick={() => handleUnclaimTask(task)}
                              className="px-3 py-1.5 bg-white/10 hover:bg-[#EF426F]/25 text-white font-black text-[11px] uppercase rounded-lg border border-white/25 hover:border-[#EF426F]/60 active:scale-95 transition whitespace-nowrap"
                            >
                              UNCLAIM
                            </button>
                          )}
                          {isManager && (
                            <button
                              type="button"
                              onClick={() => {
                                setActiveAssignTask(task);
                                setShowAssignModal(true);
                              }}
                              className="px-2.5 py-1.5 bg-white/10 hover:bg-white/20 text-white font-black text-[11px] uppercase rounded-lg border border-white/15 whitespace-nowrap"
                            >
                              ASSIGN
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/10">
                        <button
                          onClick={() => markSwish(task)}
                          className="py-2.5 px-3 rounded-xl bg-[#00B2A9]/20 hover:bg-[#00B2A9]/35 border border-[#00B2A9] text-white font-black text-xs uppercase flex items-center justify-center gap-1.5 transition active:scale-95 whitespace-nowrap"
                        >
                          <CheckCircle2 size={15} className="text-[#5EEAD4]" /> SWISH (COMPLETE)
                        </button>
                        <button
                          onClick={() => markClank(task)}
                          className="py-2.5 px-3 rounded-xl bg-[#EF426F]/15 hover:bg-[#EF426F]/25 border border-[#EF426F]/60 text-white font-black text-xs uppercase flex items-center justify-center gap-1.5 transition active:scale-95 whitespace-nowrap"
                        >
                          <AlertOctagon size={15} className="text-[#EF426F]" /> CLANK (BLOCKED)
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))
            )}

            {/* STAGGERED SHIFT SQUAD RIBBON (SCROLLS BELOW TASK CARDS) */}
            <div className="rounded-2xl bg-[#0A0C10]/90 border border-white/15 p-3">
              <div className="flex justify-between items-center mb-2">
                <span className="text-[9px] font-black uppercase tracking-wider text-[#A1A1AA]">
                  STAGGERED SHIFT SQUAD
                </span>
                <span className="text-[9px] font-black uppercase text-[#5EEAD4] flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#00B2A9]" />
                  CHECKED IN ({onFloorSquad.length})
                </span>
              </div>

              <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
                {onFloorSquad.map(member => (
                  <div
                    key={member.id}
                    onClick={() => {
                      setCurrentUserId(member.id);
                      playSound('click');
                    }}
                    className={`flex items-center gap-2 flex-shrink-0 px-2.5 py-1.5 rounded-xl border cursor-pointer transition ${
                      member.id === currentUserId
                        ? 'bg-white/15 border-white'
                        : 'bg-black/50 border-white/10 hover:border-white/30'
                    }`}
                  >
                    <div className={`h-7 w-7 rounded-full flex items-center justify-center font-black text-[11px] border ${
                      member.shift === 'AM'
                        ? 'bg-[#00B2A9]/25 border-[#00B2A9] text-white'
                        : member.shift === 'MID'
                        ? 'bg-[#FFCD00]/20 border-[#FFCD00] text-[#FFCD00]'
                        : 'bg-[#EF426F]/25 border-[#EF426F] text-white'
                    }`}>
                      {member.name[0]}
                    </div>
                    <div className="leading-tight">
                      <span className="text-[10px] font-black text-white uppercase block">
                        {member.name.split(' ')[0]} {member.name.split(' ')[1]?.[0]}.
                      </span>
                      <span className={`text-[9px] font-bold block ${
                        member.shift === 'AM' ? 'text-[#5EEAD4]' : member.shift === 'MID' ? 'text-[#FFCD00]' : 'text-[#EF426F]'
                      }`}>
                        Checked In &middot; {member.shift}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* LIVE RADIO / PODCAST CHANNELS STRIP */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {CHANNELS.map(ch => {
                const isActive = activeChannel?.id === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      setHasMediaGesture(true);
                      setActiveChannel(isActive ? null : ch);
                      if (!isActive) setShowMediaModal(true);
                      playSound('click');
                    }}
                    className={`flex items-center gap-1.5 pr-2.5 pl-1 py-0.5 rounded-full text-[9px] font-black uppercase whitespace-nowrap border transition flex-shrink-0 ${
                      isActive
                        ? 'bg-[#FFCD00] text-black border-[#FFCD00]'
                        : 'bg-[#090B0E]/95 text-[#FEF08A] border-[#FACC15]/40 hover:border-[#FACC15]'
                    }`}
                  >
                    <EmeraldGoldIconBadge sizeClass="w-5 h-5" active={isActive}>
                      {ch.kind === 'RADIO' ? <Radio size={9} /> : <Headphones size={9} />}
                    </EmeraldGoldIconBadge>
                    {ch.name}
                  </button>
                );
              })}
            </div>
          </main>
        </div>
      )}

      {/* ========================================================= */}
      {/* HUB 4: ROSTER (OBSIDIAN BLACK & GOLD TRIM ROSTER HUD)     */}
      {/* ========================================================= */}
      {activeHub === 'ROSTER' && (
        <div className="relative z-10 pt-16 px-4 max-w-lg mx-auto pb-24">
          <div className="rounded-2xl bg-[linear-gradient(135deg,#12141A_0%,#060709_55%,#000000_100%)] border-2 border-[#FACC15]/60 p-3.5 mb-4 shadow-[0_0_28px_rgba(250,204,21,0.18)]">
            <div className="flex justify-between items-center mb-3 gap-2">
              <div className="min-w-0">
                <span className="text-[10px] font-black text-[#FDE047] uppercase tracking-widest block truncate">
                  {selectedDay} {MONTH_NAMES[selectedMonth].slice(0, 3)} &middot; {activeWeekStatus}
                </span>
                <h2 className="text-2xl font-black italic text-white uppercase drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
                  FULL MASTER ROSTER
                </h2>
              </div>
              <div className="flex gap-1.5 flex-wrap justify-end">
                <button
                  type="button"
                  onClick={cycleArenaBackdrop}
                  className="px-2.5 py-2 bg-black/85 text-[#FEF08A] font-black text-[10px] uppercase rounded-xl border border-[#FACC15]/50 flex items-center gap-1 whitespace-nowrap hover:bg-[#FACC15] hover:text-black transition"
                  title="Switch Fiesta / Arena / Court / Dark Background"
                >
                  <Layers size={12} />
                  {arenaBackdrop === 'FIESTA_ARENA'
                    ? 'Fiesta BG'
                    : arenaBackdrop === 'ARENA_LIGHTS'
                    ? 'Arena BG'
                    : arenaBackdrop === 'COURT_FLOOR'
                    ? 'Court BG'
                    : 'Dark BG'}
                </button>
                <button
                  onClick={openProfileModal}
                  className="px-2.5 py-2 bg-[#FFCD00]/15 text-[#FFCD00] font-black text-[10px] uppercase rounded-xl border border-[#FFCD00]/60 flex items-center gap-1 whitespace-nowrap hover:bg-[#FFCD00] hover:text-black transition"
                >
                  <UserCheck size={13} /> PROFILE
                </button>
                <button
                  onClick={() => {
                    handleRosterSearchChange('');
                    setAppStage('ROSTER_CARDS');
                  }}
                  className="px-2.5 py-2 bg-black/85 text-[#FDE047] font-black text-[10px] uppercase rounded-xl border border-[#FACC15]/50 whitespace-nowrap hover:bg-[#FACC15] hover:text-black transition"
                >
                  CARDS
                </button>
                <button
                  onClick={() => openManagerModal('SUB')}
                  className="px-2.5 py-2 bg-gradient-to-r from-[#B45309] via-[#FACC15] to-[#FEF08A] text-black font-black text-[10px] uppercase rounded-xl flex items-center gap-1 shadow-[0_0_14px_rgba(250,204,21,0.35)] active:scale-95 whitespace-nowrap"
                >
                  <UserPlus size={14} strokeWidth={3} /> SUB
                </button>
              </div>
            </div>

            <div className="relative flex items-center rounded-xl bg-black/90 border border-[#FACC15]/45 focus-within:border-[#FDE047] focus-within:shadow-[0_0_18px_rgba(250,204,21,0.22)] px-3 py-2.5 transition">
              <Search size={15} className="text-[#FACC15] flex-shrink-0 mr-2.5" />
              <input
                type="text"
                value={rosterSearchQuery}
                onChange={(e) => handleRosterSearchChange(e.target.value)}
                placeholder="Search master roster by name, role, or call time..."
                aria-label="Search full master roster"
                className="w-full bg-transparent text-xs font-bold text-white placeholder-[#71717A] focus:outline-none"
              />
              {rosterSearchQuery && (
                <button
                  type="button"
                  onClick={() => handleRosterSearchChange('')}
                  aria-label="Clear master roster search"
                  className="p-1 rounded-lg bg-[#FACC15]/20 hover:bg-[#FACC15] hover:text-black text-[#FDE047] transition ml-2"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          </div>

          <div className="space-y-4">
            {(['LEADS', 'CREW', 'SPECIALTY'] as const).map(cat => {
              const catMembers = [...filteredRoster.filter(m => m.category === cat)].sort((a, b) =>
                a.name.localeCompare(b.name)
              );
              if (catMembers.length === 0) return null;
              return (
                <div key={cat}>
                  <span className="text-xs font-black text-[#FDE047] tracking-wider uppercase block mb-2 drop-shadow-[0_1px_6px_rgba(0,0,0,0.95)]">
                    {cat === 'LEADS' ? 'OPERATIONS LEADS' : cat === 'CREW' ? 'OPERATIONS CREW' : 'RIGGING, FURNITURE & MANAGEMENT'}
                  </span>
                  <div className="space-y-2">
                    {catMembers.map(member => (
                      <div
                        key={member.id}
                        className="p-3.5 bg-[linear-gradient(135deg,#13151C_0%,#06070A_58%,#000000_100%)] border border-[#FACC15]/45 hover:border-[#FACC15] rounded-xl flex items-center justify-between gap-2 shadow-[0_4px_20px_rgba(0,0,0,0.72),0_0_14px_rgba(250,204,21,0.12)] transition"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-full p-[1.5px] bg-gradient-to-tr from-[#B45309] via-[#FACC15] to-[#FEF08A] flex-shrink-0 shadow-[0_0_10px_rgba(250,204,21,0.28)]">
                            <div className="w-full h-full rounded-full bg-[radial-gradient(circle_at_35%_28%,#1F2229_0%,#090A0D_65%,#000000_100%)] flex items-center justify-center text-xs font-black text-[#FDE047]">
                              {member.name[0]}
                            </div>
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-sm font-black text-white">{member.name}</span>
                              {userNotifications.some(n => n.targetUserId === member.id && !n.readByUserIds.includes(member.id)) && (
                                <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-[#FFCD00] text-black">
                                  ALERT
                                </span>
                              )}
                              {(member.isCallInOut || member.shift === 'CALL-IN') && (
                                <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-[#EF426F]/30 text-[#FDA4AF]">
                                  CALL-IN OUT
                                </span>
                              )}
                              {member.shift === 'OFF' && (
                                <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-white/10 text-[#A1A1AA]">
                                  OFF TODAY
                                </span>
                              )}
                              {!member.isOnFloor && member.checkedOutAt && (
                                <span className="text-[9px] font-mono font-black px-1.5 py-0.5 rounded bg-white/10 text-[#C4CED4]">
                                  OUT {member.checkedOutAt}
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] font-mono font-bold text-[#FDE047]/85 uppercase block truncate">
                              {member.role} &middot; {member.callTime}{member.phone ? ` · ${member.phone}` : ''}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          {isManager && (
                            <button
                              onClick={() => openCallInEditModal(member)}
                              title="Edit Call-In, Sub, or Shift"
                              className="text-[9px] font-black uppercase px-2 py-1.5 rounded-lg bg-[#EF426F]/15 border border-[#EF426F]/50 text-[#FDA4AF] hover:bg-[#EF426F] hover:text-white transition whitespace-nowrap"
                            >
                              CALL-IN
                            </button>
                          )}
                          {(isManager || member.id === currentUser.id) && (
                            <button
                              onClick={() => toggleMemberCheckInStatus(member.id)}
                              className={`text-[10px] font-black uppercase px-3 py-1.5 rounded-lg border transition whitespace-nowrap ${
                                member.isOnFloor
                                  ? 'bg-[#EF426F]/25 border-[#EF426F]/70 text-[#FDA4AF]'
                                  : 'bg-[#FACC15]/20 border-[#FACC15] text-[#FEF08A] hover:bg-[#FACC15] hover:text-black'
                              }`}
                            >
                              {member.isOnFloor ? 'Check Out' : 'Check In'}
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
            {filteredRoster.length === 0 && (
              <div className="p-6 bg-black/90 border border-dashed border-[#FACC15]/45 rounded-xl text-center">
                <p className="text-xs font-black uppercase text-white mb-2">
                  No crew match "{rosterSearchQuery}"
                </p>
                <button
                  type="button"
                  onClick={() => handleRosterSearchChange('')}
                  className="px-4 py-2 rounded-lg bg-gradient-to-r from-[#B45309] via-[#FACC15] to-[#FEF08A] text-black text-[11px] font-black uppercase transition"
                >
                  Reset Filter
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* PERSISTENT BOTTOM NAVIGATION DOCK                         */}
      {/* ========================================================= */}
      <footer className="fixed bottom-0 left-0 right-0 z-40 bg-[#030406]/95 border-t border-[#FACC15]/25 px-3 py-2 backdrop-blur-md">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <button
            onClick={() => navigateToHub('HOME')}
            className={`flex flex-col items-center gap-1 transition ${activeHub === 'HOME' ? 'text-[#FEF08A]' : 'text-[#A1A1AA]'}`}
          >
            <EmeraldGoldIconBadge sizeClass="w-9 h-9" active={activeHub === 'HOME'}>
              <Home size={16} />
            </EmeraldGoldIconBadge>
            <span className="text-[9px] font-black tracking-widest uppercase">HOME</span>
          </button>

          <button
            onClick={() => navigateToHub('SCHEDULE')}
            className={`flex flex-col items-center gap-1 transition ${activeHub === 'SCHEDULE' ? 'text-[#FEF08A]' : 'text-[#A1A1AA]'}`}
          >
            <EmeraldGoldIconBadge sizeClass="w-9 h-9" active={activeHub === 'SCHEDULE'}>
              <CalendarIcon size={16} />
            </EmeraldGoldIconBadge>
            <span className="text-[9px] font-black tracking-widest uppercase">SCHEDULE</span>
          </button>

          <button
            onClick={() => navigateToHub('TASKS')}
            className={`flex flex-col items-center gap-1 px-3 py-1 rounded-2xl border transition ${
              activeHub === 'TASKS'
                ? 'bg-[#0C0E12]/95 border-[#FACC15]/70 text-[#FEF08A] shadow-[0_0_18px_rgba(250,204,21,0.28)]'
                : 'border-transparent text-[#A1A1AA]'
            }`}
          >
            <EmeraldGoldIconBadge sizeClass="w-10 h-10" active={activeHub === 'TASKS'}>
              <Sparkles size={17} />
            </EmeraldGoldIconBadge>
            <span className="text-[9px] font-black tracking-widest uppercase whitespace-nowrap">TASK HUD</span>
          </button>

          <button
            onClick={() => navigateToHub('ROSTER')}
            className={`flex flex-col items-center gap-1 transition ${activeHub === 'ROSTER' ? 'text-[#FEF08A]' : 'text-[#A1A1AA]'}`}
          >
            <EmeraldGoldIconBadge sizeClass="w-9 h-9" active={activeHub === 'ROSTER'}>
              <Users size={16} />
            </EmeraldGoldIconBadge>
            <span className="text-[9px] font-black tracking-widest uppercase">ROSTER</span>
          </button>

          {isManager ? (
            <button
              onClick={() => openManagerModal('DISPATCH')}
              className="flex flex-col items-center gap-1 text-[#FEF08A] hover:text-white transition"
            >
              <EmeraldGoldIconBadge sizeClass="w-9 h-9" active={showUploadModal}>
                <UploadCloud size={16} />
              </EmeraldGoldIconBadge>
              <span className="text-[9px] font-black tracking-widest uppercase">DISPATCH</span>
            </button>
          ) : (
            <button
              onClick={() => openManagerModal('DISPATCH')}
              className="flex flex-col items-center gap-1 text-[#A1A1AA] hover:text-[#FEF08A] transition"
              title="Unlock Manager Dispatch"
            >
              <EmeraldGoldIconBadge sizeClass="w-9 h-9">
                <Lock size={16} />
              </EmeraldGoldIconBadge>
              <span className="text-[9px] font-black tracking-widest uppercase">ADMIN</span>
            </button>
          )}
        </div>
      </footer>

      {/* ========================================================================= */}
      {/* SLIDE-UP SHIFT FLOOR COMMS DRAWER                                         */}
      {/* ========================================================================= */}
      {showCommsDrawer && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-end justify-center p-4">
          <div className="bg-[#0D1016] border-2 border-[#00B2A9]/70 w-full max-w-md rounded-3xl p-4 shadow-2xl flex flex-col max-h-[82vh]">
            <div className="flex justify-between items-center pb-3 border-b border-white/10">
              <div>
                <span className="text-[10px] font-black tracking-widest text-[#00B2A9] uppercase block">
                  FROST BANK CENTER RADIO &amp; COMMS
                </span>
                <h3 className="text-base font-black text-white uppercase">
                  SHIFT FLOOR FEED ({selectedDay} {MONTH_NAMES[selectedMonth].slice(0, 3)})
                </h3>
              </div>
              <button onClick={() => setShowCommsDrawer(false)} className="text-[#A1A1AA] hover:text-white">
                <X size={20} />
              </button>
            </div>

            <div className="flex gap-1.5 overflow-x-auto no-scrollbar py-2.5 border-b border-white/10">
              {effectiveRoster.filter(m => m.phone).map(m => (
                <a
                  key={m.id}
                  href={`tel:${m.phone}`}
                  className="px-2.5 py-1 rounded-lg bg-[#00B2A9]/20 border border-[#00B2A9]/70 text-[10px] font-black text-white whitespace-nowrap flex items-center gap-1 hover:bg-[#00B2A9] hover:text-black transition flex-shrink-0"
                >
                  <Phone size={10} /> {m.name.split(' ')[0]} ({m.phone})
                </a>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto space-y-2.5 py-3 pr-1">
              {floorMessages.map(msg => (
                <div
                  key={msg.id}
                  className={`p-3 rounded-2xl border ${
                    msg.isLead
                      ? 'bg-[#FFCD00]/10 border-[#FFCD00]/40'
                      : 'bg-black/60 border-white/10'
                  }`}
                >
                  <div className="flex justify-between items-center mb-1">
                    <span className={`text-[10px] font-black uppercase ${
                      msg.isLead ? 'text-[#FFCD00]' : 'text-[#5EEAD4]'
                    }`}>
                      {msg.sender} &middot; {msg.shift} SHIFT
                    </span>
                    <span className="text-[9px] font-mono text-[#71717A]">{msg.timestamp}</span>
                  </div>
                  <p className="text-xs font-bold text-white leading-snug">{msg.text}</p>
                </div>
              ))}
            </div>

            <div className="flex gap-1.5 overflow-x-auto no-scrollbar py-2 border-t border-white/10">
              {['ON MY WAY', 'NEED LEAD KEYS', 'STANCHIONS DONE', 'ADAs LOCKED & CHALKED', 'HEADING TO VOM'].map(chip => (
                <button
                  key={chip}
                  onClick={() => handleSendFloorMessage(chip)}
                  className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-[#00B2A9] hover:text-black text-[10px] font-black uppercase whitespace-nowrap transition"
                >
                  {chip}
                </button>
              ))}
            </div>

            <div className="flex gap-2 pt-2">
              <input
                type="text"
                value={chatInput}
                onChange={e => setChatInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleSendFloorMessage()}
                placeholder={`Message as ${currentUser.name.split(' ')[0]}...`}
                className="flex-1 bg-black/80 border border-white/20 rounded-xl px-3 py-2.5 text-xs font-bold text-white focus:outline-none focus:border-[#00B2A9]"
              />
              <button
                onClick={() => handleSendFloorMessage()}
                className="px-4 py-2.5 bg-[#00B2A9] text-black font-black rounded-xl flex items-center justify-center active:scale-95 transition"
                aria-label="Send message"
              >
                <Send size={16} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: STANDARDIZED TASK PRESET LIBRARY & CUSTOM MGMT BRIEF DISPATCH    */}
      {/* ========================================================================= */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-end sm:items-center justify-center p-4">
          <div className="bg-[#0D1016] border-2 border-[#C4CED4]/60 w-full max-w-md rounded-3xl p-5 shadow-2xl max-h-[92vh] overflow-y-auto space-y-3.5">
            <div className="flex justify-between items-center gap-2">
              <div>
                <span className="text-xs font-black tracking-widest uppercase block text-[#C4CED4]">
                  FROST BANK CENTER DISPATCH
                </span>
                <h3 className="text-lg font-black text-white uppercase tracking-wider">
                  PRESET LIBRARY &amp; BRIEF ROUTER
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setShowUploadModal(false);
                    setScheduleSearchFilter('');
                    setShowScheduleEditorModal(true);
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-[#FFCD00] text-black text-[10px] font-black uppercase flex items-center gap-1 whitespace-nowrap"
                >
                  <Clock size={12} /> SHIFT SCHEDULE (2-WK)
                </button>
                <button onClick={() => setShowUploadModal(false)} className="text-[#A1A1AA] hover:text-white">
                  <X size={22} />
                </button>
              </div>
            </div>

            {/* MANAGEMENT LIVE FEED / AUDIT LOG BANNER AT TOP OF DISPATCH HUB */}
            <ManagementLiveFeedBanner auditLog={auditLog} compact />

            <div className="bg-black/70 p-3 rounded-2xl border border-white/10">
              <div className="flex justify-between items-center mb-2">
                <label className="text-[11px] font-black text-white uppercase tracking-wider flex items-center gap-1.5">
                  <CalendarCheck size={14} className="text-[#00B2A9]" /> DEPLOY TO DATE:
                </label>
                <span className="text-xs font-mono font-bold text-white bg-white/10 px-2 py-0.5 rounded">
                  {uploadSelectedDay} {MONTH_NAMES[uploadSelectedMonth]}
                </span>
              </div>

              <div className="flex gap-1.5 overflow-x-auto no-scrollbar py-1">
                {Array.from({ length: 31 }, (_, i) => i + 1).map(day => {
                  const isDayActive = uploadSelectedDay === day;
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => setUploadSelectedDay(day)}
                      className={`flex-shrink-0 h-10 w-10 rounded-xl flex items-center justify-center border transition-all ${
                        isDayActive
                          ? 'bg-white text-black border-white font-black scale-105'
                          : 'bg-white/5 border-white/15 text-[#A1A1AA] hover:text-white'
                      }`}
                    >
                      <span className="text-xs font-black">{day}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5 bg-black/60 p-1 rounded-xl border border-white/10">
              <button
                onClick={() => setDispatchTab('PRESETS')}
                className={`py-2 rounded-lg text-[10px] font-black uppercase tracking-wider transition whitespace-nowrap ${
                  dispatchTab === 'PRESETS' ? 'bg-white text-black' : 'text-[#A1A1AA] hover:text-white'
                }`}
              >
                PRESET PACKS ({presets.length})
              </button>
              <button
                onClick={() => setDispatchTab('CUSTOM_TEXT')}
                className={`py-2 rounded-lg text-[10px] font-black uppercase tracking-wider transition whitespace-nowrap ${
                  dispatchTab === 'CUSTOM_TEXT' ? 'bg-white text-black' : 'text-[#A1A1AA] hover:text-white'
                }`}
              >
                QUICK REQUEST
              </button>
              <button
                onClick={() => setDispatchTab('NEW_PRESET')}
                className={`py-2 rounded-lg text-[10px] font-black uppercase tracking-wider transition whitespace-nowrap ${
                  dispatchTab === 'NEW_PRESET' ? 'bg-white text-black' : 'text-[#A1A1AA] hover:text-white'
                }`}
              >
                + SAVE PRESET
              </button>
            </div>

            {dispatchTab === 'PRESETS' && (
              <div className="space-y-3">
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
                  {['ALL', 'STAR & LOCKER ROOMS', 'GAMEDAY / BOWL', 'FAN ZONE & BALCONY', 'ADA & CONCERT'].map(cat => (
                    <button
                      key={cat}
                      onClick={() => setPresetCategoryFilter(cat)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase whitespace-nowrap border ${
                        presetCategoryFilter === cat
                          ? 'bg-white text-black border-white'
                          : 'bg-white/5 text-[#A1A1AA] border-white/10'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                  {presets
                    .filter(p => presetCategoryFilter === 'ALL' || p.category === presetCategoryFilter)
                    .map(preset => (
                      <div key={preset.id} className="bg-black/60 border border-white/15 rounded-2xl p-3.5">
                        <div className="flex justify-between items-start gap-2 mb-1.5">
                          <div>
                            <span className="text-[10px] font-black text-[#00B2A9] uppercase block">
                              {preset.level} &middot; {preset.items.length} ITEMS
                            </span>
                            <h4 className="text-sm font-black text-white uppercase">{preset.title}</h4>
                          </div>
                          <button
                            onClick={() => handleDeployPreset(preset)}
                            className="px-3 py-1.5 bg-white text-black font-black text-[11px] uppercase rounded-xl shadow-md active:scale-95 flex-shrink-0 whitespace-nowrap"
                          >
                            DEPLOY
                          </button>
                        </div>
                        <ul className="space-y-1 mt-2 border-t border-white/10 pt-2">
                          {preset.items.slice(0, 3).map((it, idx) => (
                            <li key={idx} className={`text-[11px] font-bold uppercase truncate ${
                              it.cancelled ? 'line-through text-neutral-500' : 'text-[#A1A1AA]'
                            }`}>
                              &bull; {it.text}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {dispatchTab === 'CUSTOM_TEXT' && (
              <div>
                <div className="mb-3">
                  <label className="text-[11px] font-black text-[#A1A1AA] uppercase tracking-wider block mb-1.5">
                    TARGET ARENA LEVEL
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['EVENT LEVEL', 'CHARTER', 'PLAZA', 'TERRACE', 'BALCONY', 'HOT SHEET'] as ArenaLevel[]).map(level => (
                      <button
                        key={level}
                        type="button"
                        onClick={() => setTargetUploadLevel(level)}
                        className={`py-2 px-1 text-[10px] font-black uppercase rounded-lg border transition whitespace-nowrap ${
                          targetUploadLevel === level
                            ? 'bg-white text-black border-white'
                            : 'bg-white/5 text-[#71717A] border-white/10'
                        }`}
                      >
                        {level === 'HOT SHEET' ? '🔥 HOT SHEET' : level}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 mb-3">
                  <div>
                    <label className="text-[10px] font-black text-[#A1A1AA] uppercase block mb-1">
                      DEPARTMENT OWNER
                    </label>
                    <select
                      value={targetUploadDept}
                      onChange={e => setTargetUploadDept(e.target.value as DeptOwner)}
                      className="w-full bg-black/70 border border-white/20 rounded-xl p-2.5 text-xs font-black text-white uppercase"
                    >
                      <option value="ARENA OPS">ARENA OPS CREW</option>
                      <option value="GREG / FURNITURE">GREG / FURNITURE</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-black text-[#A1A1AA] uppercase block mb-1">
                      ROOM / SECTION TAG
                    </label>
                    <input
                      type="text"
                      value={targetRoomTag}
                      onChange={e => setTargetRoomTag(e.target.value)}
                      placeholder="e.g. STAR 3 / B44 / SEC 220"
                      className="w-full bg-black/70 border border-white/20 rounded-xl p-2.5 text-xs font-black text-white uppercase focus:outline-none focus:border-white"
                    />
                  </div>
                </div>

                <label className="text-[11px] font-black text-[#A1A1AA] uppercase tracking-wider block mb-1.5">
                  PASTE TEXT THREAD OR UPPER MGMT OVERRIDE
                </label>
                <textarea
                  rows={5}
                  value={briefTextInput}
                  onChange={e => setBriefTextInput(e.target.value)}
                  placeholder="- SHIFT 20 STANCHIONS TO FAN ZONE RED CIRCLE&#10;- B44 (JANE): ADD LOUNGE CHAIR (GREG'S TEAM)"
                  className="w-full bg-black/70 border border-white/20 rounded-2xl p-3.5 text-sm font-mono font-bold text-white placeholder-[#55555C] focus:outline-none focus:border-white uppercase tracking-wide mb-3.5"
                />

                <button
                  onClick={handleDeployCustomBrief}
                  className="w-full py-4 bg-white text-black font-black text-sm uppercase tracking-wider rounded-xl shadow-lg active:scale-95 transition whitespace-nowrap"
                >
                  DEPLOY TO {uploadSelectedDay} {MONTH_NAMES[uploadSelectedMonth].slice(0, 3)}
                </button>
              </div>
            )}

            {dispatchTab === 'NEW_PRESET' && (
              <div className="space-y-3">
                <div>
                  <label className="text-[10px] font-black text-[#A1A1AA] uppercase block mb-1">PRESET TEMPLATE TITLE</label>
                  <input
                    type="text"
                    value={newPresetTitle}
                    onChange={e => setNewPresetTitle(e.target.value)}
                    placeholder="e.g. STAR 2 HEADLINER ROOM SPEC"
                    className="w-full bg-black/70 border border-white/20 rounded-xl p-2.5 text-xs font-black text-white uppercase focus:outline-none focus:border-white"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] font-black text-[#A1A1AA] uppercase block mb-1">CATEGORY</label>
                    <select
                      value={newPresetCategory}
                      onChange={e => setNewPresetCategory(e.target.value as PresetTemplate['category'])}
                      className="w-full bg-black/70 border border-white/20 rounded-xl p-2.5 text-xs font-black text-white uppercase"
                    >
                      <option value="STAR & LOCKER ROOMS">STAR &amp; LOCKER ROOMS</option>
                      <option value="GAMEDAY / BOWL">GAMEDAY / BOWL</option>
                      <option value="FAN ZONE & BALCONY">FAN ZONE &amp; BALCONY</option>
                      <option value="ADA & CONCERT">ADA &amp; CONCERT</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-black text-[#A1A1AA] uppercase block mb-1">DEFAULT LEVEL</label>
                    <select
                      value={newPresetLevel}
                      onChange={e => setNewPresetLevel(e.target.value as ArenaLevel)}
                      className="w-full bg-black/70 border border-white/20 rounded-xl p-2.5 text-xs font-black text-white uppercase"
                    >
                      {(['EVENT LEVEL', 'CHARTER', 'PLAZA', 'TERRACE', 'BALCONY', 'HOT SHEET'] as ArenaLevel[]).map(lvl => (
                        <option key={lvl} value={lvl}>{lvl}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] font-black text-[#A1A1AA] uppercase block mb-1">DEFAULT DEPT</label>
                    <select
                      value={newPresetDept}
                      onChange={e => setNewPresetDept(e.target.value as DeptOwner)}
                      className="w-full bg-black/70 border border-white/20 rounded-xl p-2.5 text-xs font-black text-white uppercase"
                    >
                      <option value="ARENA OPS">ARENA OPS</option>
                      <option value="GREG / FURNITURE">GREG / FURNITURE</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-black text-[#A1A1AA] uppercase block mb-1">ROOM / ZONE TAG</label>
                    <input
                      type="text"
                      value={newPresetRoom}
                      onChange={e => setNewPresetRoom(e.target.value)}
                      placeholder="e.g. STAR 2 / B44"
                      className="w-full bg-black/70 border border-white/20 rounded-xl p-2.5 text-xs font-black text-white uppercase"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-black text-[#A1A1AA] uppercase block mb-1">
                    CHECKLIST LINES (ONE PER LINE)
                  </label>
                  <textarea
                    rows={4}
                    value={newPresetLines}
                    onChange={e => setNewPresetLines(e.target.value)}
                    placeholder="- SET (1) 6FT TABLE WITH BLACK LINEN&#10;- SET (2) FOLDING CHAIRS + POWER STRIP"
                    className="w-full bg-black/70 border border-white/20 rounded-xl p-3 text-xs font-mono font-bold text-white uppercase"
                  />
                </div>

                <button
                  onClick={handleSaveNewPreset}
                  className="w-full py-3.5 bg-white text-black font-black text-xs uppercase tracking-wider rounded-xl flex items-center justify-center gap-1.5 shadow-md whitespace-nowrap"
                >
                  <BookmarkPlus size={16} /> SAVE TO PRESET LIBRARY
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL 2: UPPER MANAGEMENT TASK EDIT */}
      {editingTask && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#0D1016] border-2 border-white/60 w-full max-w-sm rounded-2xl p-5 shadow-2xl">
            <div className="flex justify-between items-center mb-3">
              <h3 className="text-sm font-black text-white uppercase tracking-wider">
                UPPER MANAGEMENT OVERRIDE
              </h3>
              <button onClick={() => setEditingTask(null)} className="text-[#A1A1AA] hover:text-white">
                <X size={20} />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-[10px] font-black text-[#A1A1AA] uppercase block mb-1">TASK INSTRUCTION / QTY</label>
                <textarea
                  rows={3}
                  value={editTaskText}
                  onChange={e => setEditTaskText(e.target.value)}
                  className="w-full bg-black/70 border border-white/20 rounded-xl p-3 text-xs font-black text-white uppercase focus:outline-none focus:border-white"
                />
              </div>

              <div>
                <label className="text-[10px] font-black text-[#A1A1AA] uppercase block mb-1">DEPARTMENT ROUTING</label>
                <select
                  value={editTaskDept}
                  onChange={e => setEditTaskDept(e.target.value as DeptOwner)}
                  className="w-full bg-black/70 border border-white/20 rounded-xl p-2.5 text-xs font-black text-white uppercase"
                >
                  <option value="ARENA OPS">ARENA OPS CREW</option>
                  <option value="GREG / FURNITURE">GREG / FURNITURE</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] font-black text-[#A1A1AA] uppercase block mb-1">OVERRIDE NOTE BADGE</label>
                <input
                  type="text"
                  value={editTaskModNote}
                  onChange={e => setEditTaskModNote(e.target.value)}
                  placeholder="e.g. CHANGED PER CONCERT STAFF"
                  className="w-full bg-black/70 border border-white/20 rounded-xl p-2.5 text-xs font-black text-white uppercase"
                />
              </div>

              <button
                onClick={saveTaskEdit}
                className="w-full py-3.5 bg-white text-black font-black text-xs uppercase tracking-wider rounded-xl shadow-md whitespace-nowrap"
              >
                SAVE OVERRIDE TO FLOOR
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: ADD EVENT */}
      {showAddEventModal && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#0D1016] border-2 border-white/50 w-full max-w-sm rounded-2xl p-5 shadow-2xl">
            <div className="flex justify-between items-center mb-2">
              <h3 className="text-sm font-black text-white uppercase tracking-wider">ADD ARENA EVENT</h3>
              <button onClick={() => setShowAddEventModal(false)} className="text-[#A1A1AA] hover:text-white">
                <X size={20} />
              </button>
            </div>
            <div className="space-y-3.5 mt-3.5">
              <div>
                <label className="text-[10px] font-black text-[#A1A1AA] uppercase block mb-1">EVENT NAME</label>
                <input
                  type="text"
                  value={newEventTitle}
                  onChange={e => setNewEventTitle(e.target.value)}
                  placeholder="e.g. CONCERT / SPURS HOME GAME"
                  className="w-full bg-black/60 border border-white/20 rounded-xl p-3 text-sm font-black text-white uppercase focus:outline-none focus:border-white"
                />
              </div>
              <div>
                <label className="text-[10px] font-black text-[#A1A1AA] uppercase block mb-1">CONFIGURATION</label>
                <select
                  value={newEventConfig}
                  onChange={e => setNewEventConfig(e.target.value as 'CONCERT' | 'EXPO' | 'CLASSIC COURT' | 'CUP COURT' | 'RENTAL COURT')}
                  className="w-full bg-black/60 border border-white/20 rounded-xl p-3 text-sm font-black text-white uppercase"
                >
                  <option value="CUP COURT">EMIRATES CUP COURT</option>
                  <option value="CONCERT">CONCERT (END-STAGE)</option>
                  <option value="EXPO">EXPO / PRIVATE FAIR</option>
                  <option value="CLASSIC COURT">CLASSIC BASKETBALL COURT</option>
                  <option value="RENTAL COURT">RENTAL / COLLEGE COURT</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-black text-[#A1A1AA] uppercase block mb-1">START TIME</label>
                  <input
                    type="text"
                    value={newEventTime}
                    onChange={e => setNewEventTime(e.target.value)}
                    className="w-full bg-black/60 border border-white/20 rounded-xl p-3 text-sm font-black text-white uppercase"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-[#A1A1AA] uppercase block mb-1">LEADS</label>
                  <input
                    type="text"
                    value={newEventLeads}
                    onChange={e => setNewEventLeads(e.target.value)}
                    className="w-full bg-black/60 border border-white/20 rounded-xl p-3 text-sm font-black text-white uppercase"
                  />
                </div>
              </div>
              <button
                onClick={handleCreateNewEvent}
                className="w-full py-3.5 mt-2 rounded-xl text-sm font-black uppercase bg-white text-black shadow-md whitespace-nowrap"
              >
                SAVE TO CALENDAR
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: ASSIGN TASK */}
      {showAssignModal && activeAssignTask && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#0D1016] border-2 border-white/50 w-full max-w-sm rounded-2xl p-5 shadow-2xl">
            <div className="flex justify-between items-center mb-2">
              <h3 className="text-sm font-black text-white uppercase tracking-wider">ASSIGN TASK</h3>
              <button onClick={() => setShowAssignModal(false)} className="text-[#A1A1AA] hover:text-white">
                <X size={20} />
              </button>
            </div>
            <p className="text-xs font-bold text-[#A1A1AA] uppercase mb-3.5 line-clamp-2">{activeAssignTask.text}</p>
            {activeAssignTask.assignedTo && (
              <button
                type="button"
                onClick={() => handleUnclaimTask(activeAssignTask)}
                className="w-full mb-2.5 p-2.5 bg-[#EF426F]/20 hover:bg-[#EF426F]/35 border border-[#EF426F]/60 rounded-lg text-center text-xs font-black uppercase text-white transition"
              >
                UNCLAIM ({activeAssignTask.assignedTo}) &middot; LEAVE OPEN
              </button>
            )}
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {effectiveRoster.map(member => (
                <button
                  key={member.id}
                  onClick={() => handleAssignTask(activeAssignTask, member, true)}
                  className="w-full p-2.5 bg-white/5 hover:bg-white hover:text-black rounded-lg text-left text-sm font-black uppercase flex justify-between items-center transition"
                >
                  <span>{member.name}</span>
                  <span className="text-[10px] font-bold opacity-80">{member.shift} &middot; {member.role}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}



      {/* MODAL 7: 2-WEEK SHIFT SCHEDULE UPLOADER & CALL-IN MANAGER */}
      {isManager && showScheduleEditorModal && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-end sm:items-center justify-center p-4">
          <div className="bg-[#0D1016] border-2 border-[#FFCD00]/70 w-full max-w-md rounded-3xl p-5 shadow-2xl max-h-[92vh] overflow-y-auto space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <span className="text-[10px] font-black tracking-widest uppercase block text-[#FFCD00]">
                  MANAGER 2-WEEK SCHEDULE PORTAL
                </span>
                <h3 className="text-lg font-black text-white uppercase">
                  SHIFT SCHEDULE &middot; {selectedDay} {MONTH_NAMES[selectedMonth].slice(0, 3)}
                </h3>
              </div>
              <button onClick={() => setShowScheduleEditorModal(false)} className="text-[#A1A1AA] hover:text-white">
                <X size={22} />
              </button>
            </div>

            {/* Target Date Selector */}
            <div className="bg-black/60 p-3 rounded-2xl border border-white/10">
              <div className="flex justify-between items-center mb-2">
                <span className="text-[10px] font-black text-[#C4CED4] uppercase">
                  SELECT TARGET DATE ({MONTH_NAMES[selectedMonth]}):
                </span>
                <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded ${
                  activeWeekStatus === 'WEEK 2: DRAFT SCHEDULE' ? 'bg-[#FFCD00] text-black' : 'bg-[#00B2A9] text-black'
                }`}>
                  {activeWeekStatus}
                </span>
              </div>
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                {Array.from({ length: daysInCurrentMonth }, (_, i) => i + 1).map(dayNum => {
                  const dateKey = `${selectedYear}-${selectedMonth}-${dayNum}`;
                  const isActive = selectedDay === dayNum;
                  const isDraft = getWeekStatusForDate(dateKey, dayNum) === 'WEEK 2: DRAFT SCHEDULE';
                  return (
                    <button
                      key={dayNum}
                      type="button"
                      onClick={() => setSelectedDay(dayNum)}
                      className={`flex-shrink-0 w-9 h-9 rounded-xl border flex flex-col items-center justify-center text-xs font-black transition ${
                        isActive
                          ? 'bg-white text-black border-white scale-105'
                          : isDraft
                          ? 'bg-[#FFCD00]/10 border-[#FFCD00]/40 text-[#FFCD00]'
                          : 'bg-white/5 border-white/15 text-[#A1A1AA]'
                      }`}
                    >
                      {dayNum}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Week 1 Final vs Week 2 Draft Status Toggle */}
            <div className="bg-black/60 p-3 rounded-2xl border border-white/10">
              <span className="text-[10px] font-black text-[#A1A1AA] uppercase block mb-2">
                WEEK STATUS BADGE FOR {selectedDay} {MONTH_NAMES[selectedMonth].slice(0, 3)}:
              </span>
              <div className="grid grid-cols-2 gap-2">
                {(['WEEK 1: FINAL SCHEDULE', 'WEEK 2: DRAFT SCHEDULE'] as ScheduleWeekStatus[]).map(st => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      setWeekStatusMap(prev => ({ ...prev, [activeDateKey]: st }));
                      logAudit('SET SCHEDULE STATUS', `${selectedDay} ${MONTH_NAMES[selectedMonth].slice(0, 3)}: ${st}`);
                      playSound('click');
                    }}
                    className={`py-2 px-2 rounded-xl text-[10px] font-black uppercase border transition ${
                      activeWeekStatus === st
                        ? st === 'WEEK 1: FINAL SCHEDULE'
                          ? 'bg-[#00B2A9] text-black border-[#00B2A9]'
                          : 'bg-[#FFCD00] text-black border-[#FFCD00]'
                        : 'bg-white/5 text-[#A1A1AA] border-white/15'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {/* Lead Assignment Quick Edit */}
            <div className="bg-black/60 p-3 rounded-2xl border border-white/10">
              <label className="text-[10px] font-black text-[#C4CED4] uppercase block mb-1.5">
                LEAD ASSIGNMENT FOR {selectedDay} {MONTH_NAMES[selectedMonth].slice(0, 3)}:
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={leadsDraftInput}
                  onChange={e => setLeadsDraftInput(e.target.value)}
                  placeholder="CS: 11a-7p | Michael V. 3:30a-12p | Trenton S. 2p-EOC"
                  className="flex-1 bg-black/80 border border-white/20 rounded-xl px-2.5 py-2 text-xs font-bold text-white focus:outline-none focus:border-[#FFCD00]"
                />
                <button
                  type="button"
                  onClick={handleUpdateEventLeadsForDate}
                  className="px-3 py-2 rounded-xl bg-white/15 hover:bg-[#00B2A9] hover:text-black text-white text-[10px] font-black uppercase transition whitespace-nowrap"
                >
                  SAVE LEADS
                </button>
              </div>
            </div>

            {/* Bulk 2-Week Paste Box */}
            <div>
              <label className="text-[10px] font-black text-[#C4CED4] uppercase block mb-1">
                PASTE 2-WEEK SCHEDULE TEXT (PIPE | OR NEWLINE SEPARATED)
              </label>
              <textarea
                rows={3}
                value={scheduleBulkPaste}
                onChange={e => setScheduleBulkPaste(e.target.value)}
                placeholder="TRENT WHITE: 3:30 AM - 12:00 PM (AM) | MARIA VARGAS: 11:00 AM - 7:00 PM (MID) | CADEN CARTER: OFF"
                className="w-full bg-black/75 border border-white/20 rounded-xl p-2.5 text-xs font-mono font-bold text-white uppercase mb-2 focus:outline-none focus:border-[#FFCD00]"
              />
              <button
                type="button"
                onClick={handleBulkScheduleImport}
                className="w-full py-2.5 bg-white text-black font-black text-xs uppercase rounded-xl shadow-md"
              >
                APPLY SCHEDULE TO {selectedDay} {MONTH_NAMES[selectedMonth].slice(0, 3)}
              </button>
            </div>

            {/* Individual Crew Inline Call Time & Shift Editor */}
            <div>
              <div className="flex justify-between items-center mb-2 gap-2">
                <span className="text-[10px] font-black text-[#A1A1AA] uppercase">
                  INDIVIDUAL CREW SHIFTS &amp; CALL TIMES
                </span>
                <input
                  type="text"
                  value={scheduleSearchFilter}
                  onChange={e => setScheduleSearchFilter(e.target.value)}
                  placeholder="Filter crew..."
                  className="w-32 bg-black/75 border border-white/20 rounded-lg px-2 py-1 text-[10px] font-bold text-white focus:outline-none focus:border-[#FFCD00]"
                />
              </div>

              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {effectiveRoster
                  .filter(m => !scheduleSearchFilter.trim() || m.name.toLowerCase().includes(scheduleSearchFilter.toLowerCase()))
                  .map(member => (
                    <div key={member.id} className="p-2.5 rounded-xl bg-black/60 border border-white/10 space-y-2">
                      <div className="flex justify-between items-center gap-2">
                        <div className="min-w-0">
                          <span className="text-xs font-black text-white uppercase block truncate">{member.name}</span>
                          <span className="text-[9px] font-bold text-[#71717A] uppercase">{member.role}</span>
                        </div>
                        <input
                          type="text"
                          value={member.callTime}
                          onChange={e =>
                            handleUpdateMemberScheduleForDate(
                              member.id,
                              member.shift,
                              e.target.value,
                              member.shift === 'CALL-IN' || member.isCallInOut
                            )
                          }
                          aria-label={`Call time for ${member.name}`}
                          className="w-40 bg-[#090B0E] border border-white/20 rounded-lg px-2 py-1 text-[10px] font-mono font-bold text-white uppercase focus:outline-none focus:border-[#FFCD00]"
                        />
                      </div>

                      <div className="grid grid-cols-5 gap-1">
                        {(['AM', 'MID', 'EVENT', 'OFF', 'CALL-IN'] as ShiftBlock[]).map(sh => {
                          const isCurrent = member.shift === sh;
                          return (
                            <button
                              key={sh}
                              type="button"
                              onClick={() =>
                                handleUpdateMemberScheduleForDate(
                                  member.id,
                                  sh,
                                  DEFAULT_CALL_TIMES[sh],
                                  sh === 'CALL-IN'
                                )
                              }
                              className={`py-1 rounded-lg text-[9px] font-black uppercase border transition ${
                                isCurrent
                                  ? sh === 'AM'
                                    ? 'bg-[#00B2A9] text-black border-[#00B2A9]'
                                    : sh === 'MID'
                                    ? 'bg-[#FFCD00] text-black border-[#FFCD00]'
                                    : sh === 'EVENT'
                                    ? 'bg-[#EF426F] text-white border-[#EF426F]'
                                    : sh === 'CALL-IN'
                                    ? 'bg-[#991B1B] text-white border-[#EF426F]'
                                    : 'bg-white text-black border-white'
                                  : 'bg-white/5 text-[#A1A1AA] border-white/10 hover:text-white'
                              }`}
                            >
                              {sh === 'CALL-IN' ? 'CALL-IN' : sh}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 8: PERSONAL ASSIGNMENT NOTIFICATIONS DRAWER */}
      {showNotifDrawer && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-end sm:items-center justify-center p-4">
          <div className="bg-[#0D1016] border-2 border-[#FFCD00]/70 w-full max-w-md rounded-3xl p-4 shadow-2xl flex flex-col max-h-[80vh]">
            <div className="flex justify-between items-center pb-3 border-b border-white/10">
              <div>
                <span className="text-[10px] font-black tracking-widest text-[#FFCD00] uppercase block">
                  DIRECT TASK DISPATCH ALERTS
                </span>
                <h3 className="text-base font-black text-white uppercase">
                  ASSIGNED TO {currentUser.name} ({myNotifications.length})
                </h3>
              </div>
              <div className="flex items-center gap-2">
                {myNotifications.length > 0 && (
                  <button
                    onClick={() =>
                      setUserNotifications(prev =>
                        prev.map(n =>
                          n.targetUserId === currentUserId || (n.targetShift && n.targetShift === currentUser.shift)
                            ? {
                                ...n,
                                readByUserIds: n.readByUserIds.includes(currentUserId)
                                  ? n.readByUserIds
                                  : [...n.readByUserIds, currentUserId]
                              }
                            : n
                        )
                      )
                    }
                    className="text-[10px] font-black uppercase text-[#5EEAD4] underline"
                  >
                    MARK READ
                  </button>
                )}
                <button onClick={() => setShowNotifDrawer(false)} className="text-[#A1A1AA] hover:text-white">
                  <X size={20} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2.5 py-3 pr-1">
              {myNotifications.length === 0 ? (
                <div className="text-center py-8">
                  <Bell size={24} className="text-[#52525B] mx-auto mb-2" />
                  <span className="text-xs font-black text-[#71717A] uppercase block">
                    NO MANUAL ASSIGNMENTS FOR {currentUser.name} YET
                  </span>
                </div>
              ) : (
                myNotifications.map(notif => (
                  <div
                    key={notif.id}
                    onClick={() => {
                      setSelectedLevel(notif.level);
                      navigateToHub('TASKS');
                      setUserNotifications(prev =>
                        prev.map(n =>
                          n.id === notif.id
                            ? {
                                ...n,
                                readByUserIds: n.readByUserIds.includes(currentUserId)
                                  ? n.readByUserIds
                                  : [...n.readByUserIds, currentUserId]
                              }
                            : n
                        )
                      );
                      setShowNotifDrawer(false);
                    }}
                    className={`p-3 rounded-2xl border cursor-pointer transition ${
                      notif.readByUserIds.includes(currentUserId)
                        ? 'bg-black/50 border-white/10 opacity-75'
                        : 'bg-[#FFCD00]/15 border-[#FFCD00]/70'
                    }`}
                  >
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-[10px] font-black uppercase text-[#FFCD00]">
                        {notif.level} {notif.roomTag ? `• ${notif.roomTag}` : ''}
                      </span>
                      <span className="text-[9px] font-mono text-[#A1A1AA]">{notif.timestamp}</span>
                    </div>
                    <p className="text-xs font-black text-white uppercase leading-snug">
                      {notif.taskText}
                    </p>
                    <span className="text-[9px] font-bold text-[#5EEAD4] uppercase block mt-1">
                      FROM {notif.assignedBy} &bull; TAP TO VIEW TASK
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 11: MANAGER CALL-IN / SUB & SHIFT RESTORE */}
      {isManager && editingCallInMember && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#0D1016] border-2 border-[#EF426F] w-full max-w-sm rounded-2xl p-4 space-y-2.5 shadow-2xl">
            <div className="flex justify-between items-center">
              <h3 className="text-xs font-black uppercase text-white">CALL-IN: {editingCallInMember.name}</h3>
              <button onClick={() => setEditingCallInMember(null)} className="text-[#A1A1AA] hover:text-white">
                <X size={18} />
              </button>
            </div>
            <select
              value={editCallInStatus}
              onChange={e => setEditCallInStatus(e.target.value as typeof editCallInStatus)}
              className="w-full bg-black/70 border border-white/20 rounded-xl p-2 text-xs font-black uppercase text-white"
            >
              <option value="CALL-IN">CALL-IN OUT TODAY</option>
              <option value="LATE">LATE CALL-IN (MID SHIFT)</option>
              <option value="RESTORE_AM">RESTORE AM SHIFT</option>
              <option value="RESTORE_MID">RESTORE MID SHIFT</option>
              <option value="RESTORE_EVENT">RESTORE EVENT SHIFT</option>
            </select>
            <input
              value={editCallInReason}
              onChange={e => setEditCallInReason(e.target.value)}
              placeholder="REASON (e.g. CALLED OUT SICK)"
              className="w-full bg-black/70 border border-white/20 rounded-xl p-2 text-xs font-black uppercase text-white"
            />
            <input
              value={editCallInSubName}
              onChange={e => setEditCallInSubName(e.target.value)}
              placeholder="SUB NAME (OPTIONAL)"
              className="w-full bg-black/70 border border-white/20 rounded-xl p-2 text-xs font-black uppercase text-white"
            />
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingCallInMember(null)}
                className="flex-1 py-2.5 rounded-xl bg-white/10 text-white text-xs font-black uppercase"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveCallInEdit}
                className="flex-1 py-2.5 rounded-xl bg-[#EF426F] text-white text-xs font-black uppercase"
              >
                Save Call-In
              </button>
            </div>
          </div>
        </div>
      )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* SHARED CROSS-STAGE MODALS (SUB, PIN, PROFILE, PERSISTENT YOUTUBE PLAYER)  */}
      {/* ========================================================================= */}
      {isManager && showSubModal && (
        <div className="fixed inset-0 z-[55] bg-black/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#0D1016] border-2 border-white/50 w-full max-w-xs rounded-2xl p-5 shadow-2xl">
            <h3 className="text-sm font-black text-white uppercase tracking-wider mb-3">
              ADD SUB / FILL CALL-IN
            </h3>
            <input
              type="text"
              value={newSubName}
              onChange={e => setNewSubName(e.target.value)}
              placeholder="STAGEHAND / TEMP NAME"
              className="w-full bg-black/60 border border-white/20 rounded-xl p-3 text-sm font-black text-white mb-2.5 focus:outline-none focus:border-white uppercase"
            />
            <select
              value={newSubShift}
              onChange={e => setNewSubShift(e.target.value as CheckInShift)}
              className="w-full bg-black/60 border border-white/20 rounded-xl p-2.5 text-xs font-black text-white uppercase mb-2.5"
            >
              <option value="AM">MORNING SHIFT (3:30A-12P)</option>
              <option value="MID">MID-DAY SHIFT (11A-7P)</option>
              <option value="EVENT">EVENT SHIFT (5P-12:30A)</option>
            </select>
            <select
              value={replacingMemberId}
              onChange={e => setReplacingMemberId(e.target.value)}
              className="w-full bg-black/60 border border-white/20 rounded-xl p-2.5 text-xs font-black text-white uppercase mb-3.5"
            >
              <option value="">-- EXTRA FLOOR CREW (NO CALL-IN) --</option>
              {effectiveRoster.map(m => (
                <option key={m.id} value={m.id}>COVERING CALL-IN: {m.name}</option>
              ))}
            </select>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setReplacingMemberId('');
                  setShowSubModal(false);
                }}
                className="flex-1 py-2.5 bg-white/10 text-xs font-black uppercase rounded-lg hover:bg-white/20 whitespace-nowrap"
              >
                CANCEL
              </button>
              <button
                onClick={handleAddSub}
                className="flex-1 py-2.5 bg-white text-black text-xs font-black uppercase rounded-lg shadow-md whitespace-nowrap"
              >
                CHECK IN SUB
              </button>
            </div>
          </div>
        </div>
      )}

      {showAdminPinModal && (
        <div className="fixed inset-0 z-[55] bg-black/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#0D1016] border-2 border-[#FFCD00]/70 w-full max-w-xs rounded-2xl p-5 shadow-2xl text-center">
            <EmeraldGoldIconBadge sizeClass="w-12 h-12" active={true}>
              <ShieldCheck size={22} />
            </EmeraldGoldIconBadge>
            <h3 className="text-sm font-black text-white uppercase tracking-wider mt-2 mb-1">
              MANAGER ACCESS ONLY
            </h3>
            <p className="text-[11px] font-bold text-[#A1A1AA] mb-3">
              Enter Lead PIN (e.g. 210) or check in with a Lead / Management card to unlock Dispatch, 2-Week Shift Schedules &amp; Call-Ins.
            </p>
            <input
              type="password"
              value={adminPinInput}
              onChange={e => setAdminPinInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleUnlockAdminPin()}
              placeholder="ENTER PIN (210)"
              className="w-full bg-black/70 border border-white/20 rounded-xl p-3 text-center text-sm font-mono font-black text-white mb-3 focus:outline-none focus:border-[#FFCD00]"
            />
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setPendingManagerModal(null);
                  setShowAdminPinModal(false);
                }}
                className="flex-1 py-2.5 bg-white/10 text-xs font-black uppercase rounded-lg"
              >
                CANCEL
              </button>
              <button
                onClick={handleUnlockAdminPin}
                className="flex-1 py-2.5 bg-[#FFCD00] text-black text-xs font-black uppercase rounded-lg"
              >
                UNLOCK
              </button>
            </div>
          </div>
        </div>
      )}

      {showProfileModal && (
        <div className="fixed inset-0 z-[55] bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#0D1016] border-2 border-[#FFCD00] w-full max-w-sm rounded-2xl p-4 space-y-3 shadow-2xl">
            <div className="flex justify-between items-center">
              <h3 className="text-xs font-black uppercase text-white">CREW LOGIN / PHONE PROFILE</h3>
              <button onClick={() => setShowProfileModal(false)} className="text-[#A1A1AA] hover:text-white">
                <X size={18} />
              </button>
            </div>
            <input
              value={profileName}
              onChange={e => setProfileName(e.target.value)}
              placeholder="NAME (e.g. TRENT WHITE)"
              className="w-full bg-black/70 border border-white/20 rounded-xl p-2.5 text-xs font-black uppercase text-white focus:outline-none focus:border-[#FFCD00]"
            />
            <input
              value={profilePhone}
              onChange={e => setProfilePhone(e.target.value)}
              placeholder="PHONE (210-555-...)"
              className="w-full bg-black/70 border border-white/20 rounded-xl p-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#FFCD00]"
            />
            <select
              value={profileShift}
              onChange={e => setProfileShift(e.target.value as CheckInShift)}
              className="w-full bg-black/70 border border-white/20 rounded-xl p-2.5 text-xs font-black uppercase text-white focus:outline-none focus:border-[#FFCD00]"
            >
              <option value="AM">AM SHIFT</option>
              <option value="MID">MID SHIFT</option>
              <option value="EVENT">EVENT SHIFT</option>
            </select>
            <button
              type="button"
              onClick={handleSaveProfile}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#FFCD00] to-[#F59E0B] text-black text-xs font-black uppercase shadow-md"
            >
              Save Phone &amp; Check In
            </button>
          </div>
        </div>
      )}

      {/* SILENT AUDIO KEEP-ALIVE ELEMENT SO MUSIC SESSION REMAINS ACTIVE WHEN LEAVING APP WINDOW */}
      <audio
        ref={bgKeepAliveAudioRef}
        src={silentKeepAliveSrc}
        loop
        playsInline
        preload="auto"
        className="hidden"
        aria-hidden="true"
      />

      {/* PINNED TOP CIRCULAR MUSIC ICON + BACKGROUND MUTE CONTROL */}
      {!showMediaModal && (
        <div className="fixed top-2.5 right-3 z-[54] flex items-center gap-1.5 select-none">
          <button
            type="button"
            onClick={() => cycleTrack(-1)}
            aria-label="Previous song"
            title={`Prev • ${activeTrack.title}`}
            className="hover:scale-105 active:scale-95 transition"
          >
            <EmeraldGoldIconBadge sizeClass="w-8 h-8">
              <SkipBack size={13} />
            </EmeraldGoldIconBadge>
          </button>

          <div className="relative flex-shrink-0">
            <button
              type="button"
              onClick={() => {
                setHasMediaGesture(true);
                setShowMediaModal(true);
              }}
              aria-label="Open pregame playlist and radio"
              title={`${activeTrack.title} • Tap Disc for Playlist`}
              className="hover:scale-105 active:scale-95 transition block"
            >
              <EmeraldGoldIconBadge
                sizeClass="w-12 h-12"
                showEqBadge={false}
                active={audioEnabled && isMediaPlaying}
              >
                <Disc size={20} className={audioEnabled && isMediaPlaying ? 'animate-spin' : ''} />
              </EmeraldGoldIconBadge>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleAudioMute();
              }}
              aria-label={audioEnabled ? 'Mute background music' : 'Unmute background music'}
              title={audioEnabled ? 'Tap Badge to Mute Music' : 'Muted • Tap Badge to Unmute'}
              className={`absolute -bottom-1 -right-1 w-6 h-6 rounded-full border-[1.5px] flex items-center justify-center shadow-[0_2px_6px_rgba(0,0,0,0.92)] transition hover:scale-110 active:scale-90 ${
                audioEnabled
                  ? 'bg-[#050608] border-[#FACC15]'
                  : 'bg-[#EF426F] border-white'
              }`}
            >
              {audioEnabled ? (
                <span className="flex items-end justify-center gap-[2px] h-3">
                  <span className={`w-[2px] rounded-full bg-[#CA8A04] ${isMediaPlaying ? 'h-2 animate-pulse' : 'h-1'}`} />
                  <span className={`w-[2px] rounded-full bg-[#FEF3C7] ${isMediaPlaying ? 'h-3 animate-bounce' : 'h-1.5'}`} />
                  <span className={`w-[2px] rounded-full bg-[#CA8A04] ${isMediaPlaying ? 'h-2 animate-pulse' : 'h-1'}`} />
                </span>
              ) : (
                <VolumeX size={12} className="text-white" />
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={() => cycleTrack(1)}
            aria-label="Next song"
            title={`Next • ${activeTrack.title}`}
            className="hover:scale-105 active:scale-95 transition"
          >
            <EmeraldGoldIconBadge sizeClass="w-8 h-8">
              <SkipForward size={13} />
            </EmeraldGoldIconBadge>
          </button>

          <button
            type="button"
            onClick={toggleAudioMute}
            aria-label={audioEnabled ? 'Mute background music' : 'Unmute background music'}
            title={audioEnabled ? 'Mute Music' : 'Unmute Music'}
            className="hover:scale-105 active:scale-95 transition"
          >
            <EmeraldGoldIconBadge sizeClass="w-8 h-8" active={audioEnabled}>
              {audioEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
            </EmeraldGoldIconBadge>
          </button>
        </div>
      )}

      {/* PERSISTENT REAL YOUTUBE MUSIC PLAYER & PREGAME RADIO MODAL (VISIBLE-THRESHOLD SIZE ON LAUNCH SO AUTOPLAY RUNS WITHOUT TOUCH) */}
      <div
        className={
          showMediaModal
            ? 'fixed inset-0 z-[60] bg-black/85 backdrop-blur-md flex items-end sm:items-center justify-center p-4'
            : 'fixed bottom-1 right-1 w-[280px] h-[160px] opacity-[0.012] pointer-events-none overflow-hidden z-[55]'
        }
      >
        <div
          className={
            showMediaModal
              ? 'bg-[#0D1016] border-2 border-[#FACC15] w-full max-w-md rounded-3xl p-4 max-h-[88vh] overflow-y-auto space-y-3 shadow-2xl'
              : 'w-full h-full'
          }
        >
            {showMediaModal && (
              <div className="flex justify-between items-center border-b border-white/10 pb-2.5 gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <EmeraldGoldIconBadge
                    sizeClass="w-10 h-10"
                    showEqBadge={true}
                    eqActive={audioEnabled && isMediaPlaying}
                    active={audioEnabled && isMediaPlaying}
                  >
                    <Music size={16} />
                  </EmeraldGoldIconBadge>
                  <div className="min-w-0">
                    <span className="text-[9px] font-black tracking-widest uppercase text-[#FACC15] block">
                      ARENA PREGAME MUSIC &amp; RADIO
                    </span>
                    <div className="text-xs font-black uppercase text-white truncate">
                      {activeTrack.title}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => cycleTrack(-1)}
                    aria-label="Previous song"
                    title="Previous Song"
                    className="p-1.5 rounded-full bg-white/10 text-[#FEF08A] hover:bg-[#FACC15] hover:text-black transition"
                  >
                    <SkipBack size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={() => cycleTrack(1)}
                    aria-label="Next song"
                    title="Next Song"
                    className="p-1.5 rounded-full bg-white/10 text-[#FEF08A] hover:bg-[#FACC15] hover:text-black transition"
                  >
                    <SkipForward size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={toggleAudioMute}
                    aria-label={audioEnabled ? 'Mute background music' : 'Unmute background music'}
                    title={audioEnabled ? 'Mute' : 'Unmute'}
                    className={`p-1.5 rounded-full transition ${
                      audioEnabled
                        ? 'bg-white/10 text-[#FEF08A] hover:bg-[#FACC15] hover:text-black'
                        : 'bg-[#EF426F] text-white'
                    }`}
                  >
                    {audioEnabled ? <Volume2 size={12} /> : <VolumeX size={12} />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHasMediaGesture(true);
                      if (!audioEnabled) {
                        setAudioEnabled(true);
                        setIsMediaPlaying(true);
                      } else {
                        setIsMediaPlaying(p => !p);
                      }
                    }}
                    className="px-2.5 py-1 rounded-full bg-gradient-to-r from-[#FDE047] to-[#EAB308] text-black text-[10px] font-black uppercase"
                  >
                    {audioEnabled && isMediaPlaying ? 'Pause' : 'Play'}
                  </button>
                  <button onClick={() => setShowMediaModal(false)} className="text-[#A1A1AA] hover:text-white">
                    <X size={18} />
                  </button>
                </div>
              </div>
            )}

            {/* SINGLE PERSISTENT YOUTUBE EMBED IFRAME (>= 200x140 IN-VIEWPORT SO BROWSER AUTOPLAY STARTS ON LAUNCH) */}
            <div
              className={
                showMediaModal
                  ? 'w-full aspect-video rounded-2xl overflow-hidden border border-[#FACC15]/50 bg-black shadow-lg'
                  : 'w-[280px] h-[160px] pointer-events-none overflow-hidden'
              }
            >
              <iframe
                id="spurs-yt-player"
                key={activeTrack.id}
                ref={ytIframeRef}
                src={getTrackEmbedUrl(activeTrack)}
                title={activeTrack.title}
                referrerPolicy="strict-origin-when-cross-origin"
                onLoad={() => {
                  attachOfficialYouTubePlayer();
                  registerYouTubeListener();
                  sendYouTubeCommand('setVolume', [100]);
                  sendYouTubeCommand(audioEnabled ? 'unMute' : 'mute');
                  sendYouTubeCommand(isMediaPlaying ? 'playVideo' : 'pauseVideo');
                  window.setTimeout(() => {
                    registerYouTubeListener();
                    if (isMediaPlaying) {
                      sendYouTubeCommand('setVolume', [100]);
                      sendYouTubeCommand(audioEnabled ? 'unMute' : 'mute');
                      sendYouTubeCommand('playVideo');
                    }
                  }, 300);
                  window.setTimeout(() => {
                    if (isMediaPlaying && !ytPlayingConfirmedRef.current) {
                      sendYouTubeCommand('setVolume', [100]);
                      sendYouTubeCommand(audioEnabled ? 'unMute' : 'mute');
                      sendYouTubeCommand('playVideo');
                    }
                  }, 950);
                }}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                className="w-full h-full border-0"
              />
            </div>

            {showMediaModal && (
              <>
                {activeChannel && (
                  <div className="p-2.5 rounded-xl bg-[#090B0E] border border-[#FACC15]/60 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[8px] font-black uppercase text-[#5EEAD4] block">
                        SELECTED {activeChannel.kind}
                      </span>
                      <div className="text-xs font-black uppercase text-white truncate">
                        {activeChannel.name}
                      </div>
                      <div className="text-[9px] text-[#A1A1AA] truncate">{activeChannel.info}</div>
                    </div>
                    <a
                      href={activeChannel.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-[#FACC15] text-black text-[10px] font-black uppercase flex items-center gap-1 flex-shrink-0"
                    >
                      Open Live <ExternalLink size={11} />
                    </a>
                  </div>
                )}

                <div className="space-y-2">
                  {TRACKS.map(t => {
                    const isSelected = activeTrack.id === t.id;
                    return (
                      <div
                        key={t.id}
                        onClick={() => {
                          activateMediaFromGesture(t);
                          playSound('click');
                        }}
                        className={`p-2.5 rounded-xl border flex justify-between items-center cursor-pointer transition ${
                          isSelected
                            ? 'bg-[#111318] border-[#FACC15]'
                            : 'bg-black/50 border-white/10 hover:border-[#FACC15]/50'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 pr-2">
                          <EmeraldGoldIconBadge
                            sizeClass="w-9 h-9"
                            showEqBadge={isSelected}
                            eqActive={isSelected && audioEnabled && isMediaPlaying}
                            active={isSelected}
                          >
                            <Disc size={15} className={isSelected && audioEnabled && isMediaPlaying ? 'animate-spin' : ''} />
                          </EmeraldGoldIconBadge>
                          <div className="min-w-0">
                            <span className="text-[8px] font-black uppercase px-1.5 py-0.5 rounded bg-[#FFCD00] text-black">
                              {t.badge}
                            </span>
                            <div className="text-xs font-black uppercase text-white mt-0.5 truncate">{t.title}</div>
                            <div className="text-[10px] text-[#A1A1AA] truncate">{t.subtitle}</div>
                          </div>
                        </div>
                        <a
                          href={t.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={e => e.stopPropagation()}
                          aria-label={`Open ${t.title} externally`}
                          className="p-2 rounded-lg bg-white/10 text-white hover:bg-[#FFCD00] hover:text-black transition flex-shrink-0"
                        >
                          <ExternalLink size={14} />
                        </a>
                      </div>
                    );
                  })}
                </div>

                <div className="pt-2 border-t border-white/10">
                  <span className="text-[9px] font-black uppercase tracking-widest text-[#5EEAD4] block mb-2">
                    LIVE SPORTS RADIO &amp; PODCASTS
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {CHANNELS.map(ch => {
                      const isActive = activeChannel?.id === ch.id;
                      return (
                        <a
                          key={ch.id}
                          href={ch.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => {
                            setActiveChannel(ch);
                            playSound('click');
                          }}
                          className={`p-2 rounded-xl border text-left transition flex items-center gap-2 ${
                            isActive
                              ? 'bg-[#111318] border-[#FACC15] text-white'
                              : 'bg-black/50 border-white/10 text-[#A1A1AA] hover:text-white hover:border-[#FACC15]/50'
                          }`}
                        >
                          <EmeraldGoldIconBadge sizeClass="w-7 h-7" active={isActive}>
                            {ch.kind === 'RADIO' ? <Radio size={11} /> : <Headphones size={11} />}
                          </EmeraldGoldIconBadge>
                          <div className="min-w-0">
                            <div className="text-[10px] font-black uppercase truncate text-white">
                              {ch.name}
                            </div>
                            <div className="text-[9px] opacity-75 truncate">{ch.info}</div>
                          </div>
                        </a>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      <SpursTransitionSplash
        visible={splashTransition.visible}
        theme={appTheme}
        destinationLabel={splashTransition.label}
        durationMs={4500}
        onSwapContent={() => {
          splashCommitRef.current?.();
          splashCommitRef.current = null;
        }}
        onComplete={() => {
          setSplashTransition(prev => ({ ...prev, visible: false }));
        }}
      />
    </>
  );
}
