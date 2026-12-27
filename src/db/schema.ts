export type InputMethod = 'touch' | 'switch' | 'head';

export type SupportedLanguage = 'en' | 'hi' | 'kn';

export type FontChoice = 'system' | 'lexend' | 'opendyslexic';

export type ThemeId =
  | 'warm-paper'
  | 'soft-sky'
  | 'mint-calm'
  | 'high-contrast-light'
  | 'high-contrast-dark';

export type MotionMode = 'full' | 'reduced' | 'minimal';

export type InterestId =
  | 'animals'
  | 'vehicles'
  | 'fruits'
  | 'nature'
  | 'objects'
  | 'shapes';

export type AvatarId = 'sunny' | 'leaf' | 'star' | 'kite' | 'boat' | 'bird';

export type ActivityType = 'matching' | 'rupees' | 'routines' | 'talk-and-do';

export type RoundOutcome = 'independent' | 'hint' | 'teacher';

export type ActionSceneType =
  | 'water'
  | 'food'
  | 'bus'
  | 'help'
  | 'toilet'
  | 'more'
  | 'stop'
  | 'custom';

export type PromptLevel = 'none' | 'visual' | 'audio' | 'teacher';

export type AppDecision = 'matched' | 'unsure' | 'no-match' | 'touch';

export type TeacherDecision = 'understood' | 'try-again' | 'skipped' | 'none';

export type CarryOverSetting =
  | 'classroom'
  | 'home'
  | 'canteen'
  | 'bus'
  | 'playground'
  | 'other';

export interface ChildProfile {
  id: string;
  nickname: string;
  avatarId: AvatarId;
  createdAt: number;
  updatedAt: number;
}

export interface PassportNeeds {
  largeText: boolean;
  highContrast: boolean;
  lessMotion: boolean;
  audio: boolean;
  pictureSymbols: boolean;
  language: SupportedLanguage;
}

export interface LearningPassport {
  childId: string;
  inputMethod: InputMethod;
  switchSpeedMs: number;
  needs: PassportNeeds;
  interests: InterestId[];
  updatedAt: number;
}

export interface LookSnapshot {
  textScale: number;
  letterSpacing: number;
  wordSpacing: number;
  lineHeight: number;
  fontFamily: FontChoice;
  theme: ThemeId;
  itemSize: number;
  soundOn: boolean;
  speechRate: number;
  motionMode: MotionMode;
  focusMode: boolean;
  captions: boolean;
}

export interface MyLookSettings extends LookSnapshot {
  childId: string;
  history: LookSnapshot[];
  updatedAt: number;
}

export interface RoundRecord {
  id: string;
  childId: string;
  activity: ActivityType;
  timestamp: number;
  choiceCount: number;
  unsuccessfulTries: number;
  usedHint: boolean;
  outcome: RoundOutcome;
  settingsSnapshot: {
    choiceCount: number;
    hintShown: boolean;
    theme: ThemeId;
    inputMethod: InputMethod;
    itemSize: number;
    audio: boolean;
    motionMode: MotionMode;
    speechRate: number;
    largeText: boolean;
    pictureSymbols: boolean;
    switchSpeedMs: number;
  };
}

export interface SnapObjectRecord {
  id: string;
  name: string;
  translations?: {
    hi?: string;
    kn?: string;
  };
  category: InterestId;
  photoBlob: Blob;
  audioBlob?: Blob;
  createdAt: number;
  updatedAt: number;
  archived: boolean;
}

export interface InsightRecord {
  id: string;
  childId: string;
  activity: ActivityType;
  settingKey: string;
  proposedValue: string | number | boolean;
  currentValue: string | number | boolean;
  evidenceSummary: string;
  status: 'pending' | 'accepted' | 'rejected' | 'undone';
  createdAt: number;
  decidedAt?: number;
}

export interface CalmResumeState {
  childId: string;
  route: string;
  activityState: unknown;
  savedAt: number;
}

export interface ChildWithConfig {
  profile: ChildProfile;
  passport: LearningPassport;
  look: MyLookSettings;
}

export const INTEREST_OPTIONS: { id: InterestId; labelKey: string }[] = [
  { id: 'animals', labelKey: 'interests.animals' },
  { id: 'vehicles', labelKey: 'interests.vehicles' },
  { id: 'fruits', labelKey: 'interests.fruits' },
  { id: 'nature', labelKey: 'interests.nature' },
  { id: 'objects', labelKey: 'interests.objects' },
  { id: 'shapes', labelKey: 'interests.shapes' },
];

export const THEME_OPTIONS: {
  id: ThemeId;
  nameKey: string;
  swatches: [string, string, string];
}[] = [
  { id: 'warm-paper', nameKey: 'themes.warmPaper', swatches: ['#FAF6F0', '#226664', '#EBA93D'] },
  { id: 'soft-sky', nameKey: 'themes.softSky', swatches: ['#EEF4F9', '#1D5A88', '#E6A64C'] },
  { id: 'mint-calm', nameKey: 'themes.mintCalm', swatches: ['#EFF6F2', '#21614A', '#E0B243'] },
  {
    id: 'high-contrast-light',
    nameKey: 'themes.hcLight',
    swatches: ['#FFFFFF', '#003A8C', '#000000'],
  },
  {
    id: 'high-contrast-dark',
    nameKey: 'themes.hcDark',
    swatches: ['#0D1217', '#FFD166', '#7CE0F9'],
  },
];

export function defaultLookFromPassport(passport: LearningPassport): LookSnapshot {
  return {
    textScale: passport.needs.largeText ? 1.25 : 1.0,
    letterSpacing: 0.01,
    wordSpacing: 0.02,
    lineHeight: 1.55,
    fontFamily: 'lexend',
    theme: passport.needs.highContrast ? 'high-contrast-light' : 'warm-paper',
    itemSize: passport.needs.largeText ? 1.15 : 1.0,
    soundOn: passport.needs.audio,
    speechRate: 0.9,
    motionMode: passport.needs.lessMotion ? 'reduced' : 'full',
    focusMode: false,
    captions: true,
  };
}

export const GLOBAL_DEFAULT_LOOK: LookSnapshot = {
  textScale: 1.0,
  letterSpacing: 0.01,
  wordSpacing: 0.02,
  lineHeight: 1.55,
  fontFamily: 'lexend',
  theme: 'warm-paper',
  itemSize: 1.0,
  soundOn: true,
  speechRate: 0.9,
  motionMode: 'full',
  focusMode: false,
  captions: true,
};

// SwaraSetu IEP Voice Partner Models

export interface IEPWord {
  id: string;
  childId: string;
  word: string; // Primary English word, e.g. "Water"
  homeWord: string; // Child's home-language word, e.g. "Neeru"
  transliteration?: string; // e.g. "neeru"
  translations: {
    en: string;
    hi: string;
    kn: string;
  };
  responseTemplate: string; // e.g. "{home}! {name} wants water."
  actionType: ActionSceneType;
  category: InterestId;
  goalLabel: string; // e.g. "Ask for basic needs"
  photoBlob?: Blob;
  teacherVoiceBlob?: Blob;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface VoiceSample {
  id: string;
  childId: string;
  wordId: string;
  audioBlob: Blob;
  trimmedDurationMs: number;
  features: number[][]; // Normalized MFCC + energy + delta frames
  dayLabel: string; // e.g. "Day 1", "Day 2"
  source: 'training' | 'teacher-confirmed';
  createdAt: number;
}

export interface ChildVoiceSettings {
  childId: string;
  studentCode: string; // e.g. "S-01" (pseudonym for privacy)
  matchThreshold: number; // 0.45 - 0.92; below => "unsure"
  marginThreshold: number; // min gap between #1 and #2 match
  consentSigned: boolean;
  consentDate?: string; // YYYY-MM-DD
  consentGuardian?: string;
  researchAudioAllowed: boolean;
  notes?: string;
  updatedAt: number;
}

export interface PracticeAttempt {
  id: string;
  childId: string;
  wordId: string;
  sessionId: string;
  inputMode: 'speech' | 'touch';
  appPredictionWordId?: string;
  appConfidence: number; // 0..1
  appDecision: AppDecision;
  teacherDecision: TeacherDecision;
  promptUsed: PromptLevel;
  tryNumber: 1 | 2;
  savedAsSample: boolean;
  sampleId?: string;
  timestamp: number;
}

export interface CarryOverLog {
  id: string;
  childId: string;
  wordId: string;
  setting: CarryOverSetting;
  notedBy: 'teacher' | 'parent';
  note: string;
  timestamp: number;
}

export interface LessonDraft {
  id: string;
  childId: string;
  goalText: string;
  title: string;
  scenario: string;
  actionType: ActionSceneType;
  targetWords: string[]; // English words or IEP word names
  wordIds: string[];
  teacherScript: string;
  carryOverTip: string;
  visualCue: string;
  durationMinutes: number;
  approved: boolean;
  createdAt: number;
  approvedAt?: number;
}

export interface PracticeSessionLog {
  id: string;
  childId: string;
  activityTitle: string;
  startedAt: number;
  endedAt?: number;
  recordTimeMinutes?: number; // Teacher self-report for pilot comparison
  assentGiven: boolean;
  stoppedByChild: boolean;
  attemptCount: number;
}

export interface SchoolSurveyRecord {
  id: 'default';
  schoolName: string;
  unclearSpeechCount: number;
  homeLanguages: SupportedLanguage[];
  studentsPerTeacher: number;
  devicesAvailable: string;
  internetAccess: 'reliable' | 'patchy' | 'none';
  weeklyRecordMinutes: number;
  annualBudgetNote: string;
  primaryProfile:
    | 'unclear-speech'
    | 'non-speaking'
    | 'deaf'
    | 'blind'
    | 'dyslexic';
  updatedAt: number;
}

export function defaultVoiceSettings(childId: string, index = 1): ChildVoiceSettings {
  return {
    childId,
    studentCode: `S-${String(index).padStart(2, '0')}`,
    matchThreshold: 0.68,
    marginThreshold: 0.06,
    consentSigned: false,
    researchAudioAllowed: false,
    notes: '',
    updatedAt: Date.now(),
  };
}
