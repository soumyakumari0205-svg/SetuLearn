import { getDb } from '../client';
import {
  defaultVoiceSettings,
  type ActionSceneType,
  type CarryOverLog,
  type ChildVoiceSettings,
  type IEPWord,
  type InterestId,
  type LessonDraft,
  type PracticeAttempt,
  type PracticeSessionLog,
  type SchoolSurveyRecord,
  type SupportedLanguage,
  type VoiceSample,
} from '../schema';
import { makeId } from './profiles';

export interface StarterWordTemplate {
  word: string;
  translations: { en: string; hi: string; kn: string };
  transliterations: { en: string; hi: string; kn: string };
  responseTemplates: { en: string; hi: string; kn: string };
  actionType: ActionSceneType;
  category: InterestId;
  goalLabel: string;
  core: boolean;
}

export const STARTER_IEP_WORDS: StarterWordTemplate[] = [
  {
    word: 'Water',
    translations: { en: 'Water', hi: 'पानी', kn: 'ನೀರು' },
    transliterations: { en: 'water', hi: 'paani', kn: 'neeru' },
    responseTemplates: {
      en: 'Water! {name} wants water.',
      hi: 'पानी! {name} को पानी चाहिए।',
      kn: 'ನೀರು! {name} ಗೆ ನೀರು ಬೇಕು.',
    },
    actionType: 'water',
    category: 'fruits',
    goalLabel: 'Ask for basic needs',
    core: true,
  },
  {
    word: 'Food',
    translations: { en: 'Food', hi: 'खाना', kn: 'ಊಟ' },
    transliterations: { en: 'food', hi: 'khana', kn: 'oota' },
    responseTemplates: {
      en: 'Food! {name} is ready to eat.',
      hi: 'खाना! {name} खाना चाहता है।',
      kn: 'ಊಟ! {name} ಗೆ ಊಟ ಬೇಕು.',
    },
    actionType: 'food',
    category: 'fruits',
    goalLabel: 'Order or ask for food',
    core: true,
  },
  {
    word: 'Bus',
    translations: { en: 'Bus', hi: 'बस', kn: 'ಬಸ್' },
    transliterations: { en: 'bus', hi: 'bus', kn: 'bus' },
    responseTemplates: {
      en: 'Bus! The school bus is here for {name}.',
      hi: 'बस! {name} के लिए स्कूल बस आ गई।',
      kn: 'ಬಸ್! {name} ಗಾಗಿ ಶಾಲಾ ಬಸ್ ಬಂದಿದೆ.',
    },
    actionType: 'bus',
    category: 'vehicles',
    goalLabel: 'Boarding the school bus',
    core: true,
  },
  {
    word: 'Help',
    translations: { en: 'Help', hi: 'मदद', kn: 'ಸಹಾಯ' },
    transliterations: { en: 'help', hi: 'madad', kn: 'sahaya' },
    responseTemplates: {
      en: 'Help! Teacher is coming to help {name}.',
      hi: 'मदद! शिक्षक {name} की मदद करने आ रहे हैं।',
      kn: 'ಸಹಾಯ! ಶಿಕ್ಷಕರು {name} ಗೆ ಸಹಾಯ ಮಾಡಲು ಬರುತ್ತಿದ್ದಾರೆ.',
    },
    actionType: 'help',
    category: 'objects',
    goalLabel: 'Ask teacher for help',
    core: true,
  },
  {
    word: 'Toilet',
    translations: { en: 'Toilet', hi: 'शौचालय', kn: 'ಶೌಚಾಲಯ' },
    transliterations: { en: 'toilet', hi: 'toilet', kn: 'toilet' },
    responseTemplates: {
      en: 'Toilet! {name} needs to go to the washroom.',
      hi: 'शौचालय! {name} को वॉशरूम जाना है।',
      kn: 'ಶೌಚಾಲಯ! {name} ಗೆ ಶೌಚಾಲಯಕ್ಕೆ ಹೋಗಬೇಕು.',
    },
    actionType: 'toilet',
    category: 'objects',
    goalLabel: 'Ask for basic needs',
    core: true,
  },
  {
    word: 'More',
    translations: { en: 'More', hi: 'और', kn: 'ಇನ್ನೂ' },
    transliterations: { en: 'more', hi: 'aur', kn: 'innu' },
    responseTemplates: {
      en: 'More! Here is one more for {name}.',
      hi: 'और! {name} के लिए थोड़ा और।',
      kn: 'ಇನ್ನೂ! {name} ಗೆ ಇನ್ನೊಂದು ಇಲ್ಲಿ ಇದೆ.',
    },
    actionType: 'more',
    category: 'objects',
    goalLabel: 'Request more items',
    core: true,
  },
  {
    word: 'Stop',
    translations: { en: 'Stop', hi: 'रुको', kn: 'ನಿಲ್ಲು' },
    transliterations: { en: 'stop', hi: 'ruko', kn: 'nillu' },
    responseTemplates: {
      en: 'Stop! We are pausing for {name}.',
      hi: 'रुको! हम {name} के लिए रुक रहे हैं।',
      kn: 'ನಿಲ್ಲು! {name} ಗಾಗಿ ನಾವು ನಿಲ್ಲಿಸುತ್ತಿದ್ದೇವೆ.',
    },
    actionType: 'stop',
    category: 'objects',
    goalLabel: 'Ask for a pause or break',
    core: false,
  },
  {
    word: 'Yes',
    translations: { en: 'Yes', hi: 'हाँ', kn: 'ಹೌದು' },
    transliterations: { en: 'yes', hi: 'haan', kn: 'haudu' },
    responseTemplates: {
      en: 'Yes! {name} said yes.',
      hi: 'हाँ! {name} ने हाँ कहा।',
      kn: 'ಹೌದು! {name} ಹೌದು ಎಂದರು.',
    },
    actionType: 'custom',
    category: 'objects',
    goalLabel: 'Answer yes or no questions',
    core: false,
  },
  {
    word: 'No',
    translations: { en: 'No', hi: 'नहीं', kn: 'ಇಲ್ಲ' },
    transliterations: { en: 'no', hi: 'nahi', kn: 'illa' },
    responseTemplates: {
      en: 'No! Thank you for telling us, {name}.',
      hi: 'नहीं! बताने के लिए धन्यवाद, {name}।',
      kn: 'ಇಲ್ಲ! ತಿಳಿಸಿದ್ದಕ್ಕೆ ಧನ್ಯವಾದಗಳು, {name}.',
    },
    actionType: 'stop',
    category: 'objects',
    goalLabel: 'Answer yes or no questions',
    core: false,
  },
  {
    word: 'Teacher',
    translations: { en: 'Teacher', hi: 'शिक्षक', kn: 'ಶಿಕ್ಷಕರು' },
    transliterations: { en: 'teacher', hi: 'teacher', kn: 'teacher' },
    responseTemplates: {
      en: 'Teacher! {name} is calling teacher.',
      hi: 'शिक्षक! {name} शिक्षक को बुला रहा है।',
      kn: 'ಶಿಕ್ಷಕರು! {name} ಶಿಕ್ಷಕರನ್ನು ಕರೆಯುತ್ತಿದ್ದಾರೆ.',
    },
    actionType: 'help',
    category: 'objects',
    goalLabel: 'Get adult attention',
    core: false,
  },
];

// --- IEP Words ---

export async function listWordsForChild(childId: string): Promise<IEPWord[]> {
  const db = await getDb();
  const words = await db.getAllFromIndex('iepWords', 'by-child', childId);
  return words.sort((a, b) => a.createdAt - b.createdAt);
}

export async function saveIEPWord(word: IEPWord): Promise<IEPWord> {
  const db = await getDb();
  const updated = { ...word, updatedAt: Date.now() };
  await db.put('iepWords', updated);
  return updated;
}

export async function deleteIEPWord(wordId: string): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(['iepWords', 'voiceSamples', 'practiceAttempts'], 'readwrite');
  await tx.objectStore('iepWords').delete(wordId);
  const sampleKeys = await tx.objectStore('voiceSamples').index('by-word').getAllKeys(wordId);
  for (const k of sampleKeys) {
    await tx.objectStore('voiceSamples').delete(k);
  }
  await tx.done;
}

export async function seedStarterWordsForChild(
  childId: string,
  lang: SupportedLanguage,
  includeOptional = false,
): Promise<IEPWord[]> {
  const existing = await listWordsForChild(childId);
  const existingNames = new Set(existing.map((w) => w.word.toLowerCase()));
  const templates = includeOptional
    ? STARTER_IEP_WORDS
    : STARTER_IEP_WORDS.filter((t) => t.core);

  const now = Date.now();
  const db = await getDb();
  const tx = db.transaction('iepWords', 'readwrite');
  const created: IEPWord[] = [];

  for (let i = 0; i < templates.length; i++) {
    const tpl = templates[i];
    if (existingNames.has(tpl.word.toLowerCase())) continue;
    const item: IEPWord = {
      id: makeId('word'),
      childId,
      word: tpl.word,
      homeWord: tpl.translations[lang],
      transliteration: tpl.transliterations[lang],
      translations: { ...tpl.translations },
      responseTemplate: tpl.responseTemplates[lang],
      actionType: tpl.actionType,
      category: tpl.category,
      goalLabel: tpl.goalLabel,
      active: true,
      createdAt: now + i,
      updatedAt: now + i,
    };
    await tx.objectStore('iepWords').put(item);
    created.push(item);
  }

  await tx.done;
  return [...existing, ...created];
}

// --- Voice Samples ---

export async function listSamplesForChild(childId: string): Promise<VoiceSample[]> {
  const db = await getDb();
  const samples = await db.getAllFromIndex('voiceSamples', 'by-child', childId);
  return samples.sort((a, b) => a.createdAt - b.createdAt);
}

export async function saveVoiceSample(sample: VoiceSample): Promise<VoiceSample> {
  const db = await getDb();
  await db.put('voiceSamples', sample);
  return sample;
}

export async function deleteVoiceSample(sampleId: string): Promise<void> {
  const db = await getDb();
  await db.delete('voiceSamples', sampleId);
}

export async function deleteAllRecordingsForChild(childId: string): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(['voiceSamples', 'iepWords'], 'readwrite');
  const sampleKeys = await tx.objectStore('voiceSamples').index('by-child').getAllKeys(childId);
  for (const k of sampleKeys) {
    await tx.objectStore('voiceSamples').delete(k);
  }
  const words = await tx.objectStore('iepWords').index('by-child').getAll(childId);
  for (const w of words) {
    if (w.teacherVoiceBlob) {
      await tx.objectStore('iepWords').put({
        ...w,
        teacherVoiceBlob: undefined,
        updatedAt: Date.now(),
      });
    }
  }
  await tx.done;
}

// --- Voice & Privacy Settings ---

export async function getVoiceSettings(
  childId: string,
  childIndex = 1,
): Promise<ChildVoiceSettings> {
  const db = await getDb();
  const found = await db.get('voiceSettings', childId);
  if (found) return found;
  const fresh = defaultVoiceSettings(childId, childIndex);
  await db.put('voiceSettings', fresh);
  return fresh;
}

export async function saveVoiceSettings(
  settings: ChildVoiceSettings,
): Promise<ChildVoiceSettings> {
  const db = await getDb();
  const updated = { ...settings, updatedAt: Date.now() };
  await db.put('voiceSettings', updated);
  return updated;
}

// --- Practice Attempts ---

export async function listAttemptsForChild(childId: string): Promise<PracticeAttempt[]> {
  const db = await getDb();
  const list = await db.getAllFromIndex('practiceAttempts', 'by-child', childId);
  return list.sort((a, b) => a.timestamp - b.timestamp);
}

export async function savePracticeAttempt(
  attempt: PracticeAttempt,
): Promise<PracticeAttempt> {
  const db = await getDb();
  await db.put('practiceAttempts', attempt);
  return attempt;
}

export async function updatePracticeAttempt(
  attempt: PracticeAttempt,
): Promise<PracticeAttempt> {
  const db = await getDb();
  await db.put('practiceAttempts', attempt);
  return attempt;
}

// --- Carry-Over Logs ---

export async function listCarryOverForChild(childId: string): Promise<CarryOverLog[]> {
  const db = await getDb();
  const list = await db.getAllFromIndex('carryOverLogs', 'by-child', childId);
  return list.sort((a, b) => b.timestamp - a.timestamp);
}

export async function saveCarryOverLog(log: CarryOverLog): Promise<CarryOverLog> {
  const db = await getDb();
  await db.put('carryOverLogs', log);
  return log;
}

export async function deleteCarryOverLog(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('carryOverLogs', id);
}

// --- Lesson Drafts ---

export async function listLessonDraftsForChild(childId: string): Promise<LessonDraft[]> {
  const db = await getDb();
  const list = await db.getAllFromIndex('lessonDrafts', 'by-child', childId);
  return list.sort((a, b) => b.createdAt - a.createdAt);
}

export async function saveLessonDraft(draft: LessonDraft): Promise<LessonDraft> {
  const db = await getDb();
  await db.put('lessonDrafts', draft);
  return draft;
}

export async function deleteLessonDraft(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('lessonDrafts', id);
}

// --- Session Logs ---

export async function listSessionsForChild(childId: string): Promise<PracticeSessionLog[]> {
  const db = await getDb();
  const list = await db.getAllFromIndex('sessionLogs', 'by-child', childId);
  return list.sort((a, b) => b.startedAt - a.startedAt);
}

export async function saveSessionLog(session: PracticeSessionLog): Promise<PracticeSessionLog> {
  const db = await getDb();
  await db.put('sessionLogs', session);
  return session;
}

// --- School Survey ---

export async function getSchoolSurvey(): Promise<SchoolSurveyRecord> {
  const db = await getDb();
  const found = await db.get('schoolSurvey', 'default');
  if (found) return found;
  return {
    id: 'default',
    schoolName: '',
    unclearSpeechCount: 0,
    homeLanguages: ['kn', 'en'],
    studentsPerTeacher: 12,
    devicesAvailable: 'Shared tablet / laptop',
    internetAccess: 'patchy',
    weeklyRecordMinutes: 45,
    annualBudgetNote: '',
    primaryProfile: 'unclear-speech',
    updatedAt: Date.now(),
  };
}

export async function saveSchoolSurvey(
  survey: SchoolSurveyRecord,
): Promise<SchoolSurveyRecord> {
  const db = await getDb();
  const updated = { ...survey, id: 'default' as const, updatedAt: Date.now() };
  await db.put('schoolSurvey', updated);
  return updated;
}
