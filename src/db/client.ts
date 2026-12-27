import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  CalmResumeState,
  CarryOverLog,
  ChildProfile,
  ChildVoiceSettings,
  IEPWord,
  InsightRecord,
  LearningPassport,
  LessonDraft,
  MyLookSettings,
  PracticeAttempt,
  PracticeSessionLog,
  RoundRecord,
  SchoolSurveyRecord,
  SnapObjectRecord,
  VoiceSample,
} from './schema';

const DB_NAME = 'swarasetu-db';
const DB_VERSION = 2;

interface SwaraSetuDB extends DBSchema {
  children: {
    key: string;
    value: ChildProfile;
  };
  passports: {
    key: string;
    value: LearningPassport;
  };
  myLook: {
    key: string;
    value: MyLookSettings;
  };
  rounds: {
    key: string;
    value: RoundRecord;
    indexes: {
      'by-child': string;
      'by-child-activity': [string, string];
    };
  };
  snapObjects: {
    key: string;
    value: SnapObjectRecord;
    indexes: {
      'by-category': string;
    };
  };
  insightsHistory: {
    key: string;
    value: InsightRecord;
    indexes: {
      'by-child': string;
    };
  };
  calmResume: {
    key: string;
    value: CalmResumeState;
  };
  iepWords: {
    key: string;
    value: IEPWord;
    indexes: {
      'by-child': string;
    };
  };
  voiceSamples: {
    key: string;
    value: VoiceSample;
    indexes: {
      'by-child': string;
      'by-word': string;
    };
  };
  voiceSettings: {
    key: string;
    value: ChildVoiceSettings;
  };
  practiceAttempts: {
    key: string;
    value: PracticeAttempt;
    indexes: {
      'by-child': string;
      'by-word': string;
    };
  };
  carryOverLogs: {
    key: string;
    value: CarryOverLog;
    indexes: {
      'by-child': string;
    };
  };
  lessonDrafts: {
    key: string;
    value: LessonDraft;
    indexes: {
      'by-child': string;
    };
  };
  sessionLogs: {
    key: string;
    value: PracticeSessionLog;
    indexes: {
      'by-child': string;
    };
  };
  schoolSurvey: {
    key: string;
    value: SchoolSurveyRecord;
  };
}

let dbPromise: Promise<IDBPDatabase<SwaraSetuDB>> | null = null;

export function getDb(): Promise<IDBPDatabase<SwaraSetuDB>> {
  if (!dbPromise) {
    dbPromise = openDB<SwaraSetuDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('children')) {
          db.createObjectStore('children', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('passports')) {
          db.createObjectStore('passports', { keyPath: 'childId' });
        }
        if (!db.objectStoreNames.contains('myLook')) {
          db.createObjectStore('myLook', { keyPath: 'childId' });
        }
        if (!db.objectStoreNames.contains('rounds')) {
          const rounds = db.createObjectStore('rounds', { keyPath: 'id' });
          rounds.createIndex('by-child', 'childId');
          rounds.createIndex('by-child-activity', ['childId', 'activity']);
        }
        if (!db.objectStoreNames.contains('snapObjects')) {
          const snaps = db.createObjectStore('snapObjects', { keyPath: 'id' });
          snaps.createIndex('by-category', 'category');
        }
        if (!db.objectStoreNames.contains('insightsHistory')) {
          const insights = db.createObjectStore('insightsHistory', { keyPath: 'id' });
          insights.createIndex('by-child', 'childId');
        }
        if (!db.objectStoreNames.contains('calmResume')) {
          db.createObjectStore('calmResume', { keyPath: 'childId' });
        }
        if (!db.objectStoreNames.contains('iepWords')) {
          const store = db.createObjectStore('iepWords', { keyPath: 'id' });
          store.createIndex('by-child', 'childId');
        }
        if (!db.objectStoreNames.contains('voiceSamples')) {
          const store = db.createObjectStore('voiceSamples', { keyPath: 'id' });
          store.createIndex('by-child', 'childId');
          store.createIndex('by-word', 'wordId');
        }
        if (!db.objectStoreNames.contains('voiceSettings')) {
          db.createObjectStore('voiceSettings', { keyPath: 'childId' });
        }
        if (!db.objectStoreNames.contains('practiceAttempts')) {
          const store = db.createObjectStore('practiceAttempts', { keyPath: 'id' });
          store.createIndex('by-child', 'childId');
          store.createIndex('by-word', 'wordId');
        }
        if (!db.objectStoreNames.contains('carryOverLogs')) {
          const store = db.createObjectStore('carryOverLogs', { keyPath: 'id' });
          store.createIndex('by-child', 'childId');
        }
        if (!db.objectStoreNames.contains('lessonDrafts')) {
          const store = db.createObjectStore('lessonDrafts', { keyPath: 'id' });
          store.createIndex('by-child', 'childId');
        }
        if (!db.objectStoreNames.contains('sessionLogs')) {
          const store = db.createObjectStore('sessionLogs', { keyPath: 'id' });
          store.createIndex('by-child', 'childId');
        }
        if (!db.objectStoreNames.contains('schoolSurvey')) {
          db.createObjectStore('schoolSurvey', { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}
