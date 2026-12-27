import { getDb } from '../client';
import {
  defaultLookFromPassport,
  type ChildProfile,
  type ChildWithConfig,
  type LearningPassport,
  type LookSnapshot,
  type MyLookSettings,
} from '../schema';

export function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export async function listChildrenWithConfig(): Promise<ChildWithConfig[]> {
  const db = await getDb();
  const [children, passports, looks] = await Promise.all([
    db.getAll('children'),
    db.getAll('passports'),
    db.getAll('myLook'),
  ]);

  const passportMap = new Map(passports.map((p) => [p.childId, p]));
  const lookMap = new Map(looks.map((l) => [l.childId, l]));

  const results: ChildWithConfig[] = [];
  for (const profile of children.sort((a, b) => a.createdAt - b.createdAt)) {
    const passport = passportMap.get(profile.id);
    if (!passport) continue;
    const look: MyLookSettings = lookMap.get(profile.id) ?? {
      childId: profile.id,
      ...defaultLookFromPassport(passport),
      history: [],
      updatedAt: Date.now(),
    };
    results.push({ profile, passport, look });
  }
  return results;
}

export async function saveChildPassport(
  profile: ChildProfile,
  passport: LearningPassport,
  resetLookToPassport: boolean,
): Promise<ChildWithConfig> {
  const db = await getDb();
  const tx = db.transaction(['children', 'passports', 'myLook'], 'readwrite');
  await tx.objectStore('children').put(profile);
  await tx.objectStore('passports').put(passport);

  const existingLook = await tx.objectStore('myLook').get(profile.id);
  let look: MyLookSettings;
  if (!existingLook || resetLookToPassport) {
    look = {
      childId: profile.id,
      ...defaultLookFromPassport(passport),
      history: [],
      updatedAt: Date.now(),
    };
    await tx.objectStore('myLook').put(look);
  } else {
    look = existingLook;
  }

  await tx.done;
  return { profile, passport, look };
}

export async function saveMyLook(
  childId: string,
  nextSnapshot: LookSnapshot,
  pushUndoSnapshot?: LookSnapshot,
  currentHistory: LookSnapshot[] = [],
): Promise<MyLookSettings> {
  const db = await getDb();
  const nextHistory = pushUndoSnapshot
    ? [...currentHistory.slice(-19), pushUndoSnapshot]
    : currentHistory;

  const updated: MyLookSettings = {
    childId,
    ...nextSnapshot,
    history: nextHistory,
    updatedAt: Date.now(),
  };
  await db.put('myLook', updated);
  return updated;
}

export async function deleteChild(childId: string): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(
    [
      'children',
      'passports',
      'myLook',
      'calmResume',
      'iepWords',
      'voiceSamples',
      'voiceSettings',
      'practiceAttempts',
      'carryOverLogs',
      'lessonDrafts',
      'sessionLogs',
    ],
    'readwrite',
  );
  await tx.objectStore('children').delete(childId);
  await tx.objectStore('passports').delete(childId);
  await tx.objectStore('myLook').delete(childId);
  await tx.objectStore('calmResume').delete(childId);
  await tx.objectStore('voiceSettings').delete(childId);

  const byChildStores = [
    'iepWords',
    'voiceSamples',
    'practiceAttempts',
    'carryOverLogs',
    'lessonDrafts',
    'sessionLogs',
  ] as const;

  for (const storeName of byChildStores) {
    const keys = await tx.objectStore(storeName).index('by-child').getAllKeys(childId);
    for (const k of keys) {
      await tx.objectStore(storeName).delete(k);
    }
  }
  await tx.done;
}

export function extractLookSnapshot(look: MyLookSettings): LookSnapshot {
  return {
    textScale: look.textScale,
    letterSpacing: look.letterSpacing,
    wordSpacing: look.wordSpacing,
    lineHeight: look.lineHeight,
    fontFamily: look.fontFamily,
    theme: look.theme,
    itemSize: look.itemSize,
    soundOn: look.soundOn,
    speechRate: look.speechRate,
    motionMode: look.motionMode,
    focusMode: look.focusMode,
    captions: typeof look.captions === 'boolean' ? look.captions : true,
  };
}
