import { useCallback, useEffect, useState } from 'react';
import {
  GLOBAL_DEFAULT_LOOK,
  defaultLookFromPassport,
  defaultVoiceSettings,
  type CarryOverLog,
  type ChildProfile,
  type ChildVoiceSettings,
  type ChildWithConfig,
  type IEPWord,
  type LearningPassport,
  type LessonDraft,
  type LookSnapshot,
  type PracticeAttempt,
  type PracticeSessionLog,
  type VoiceSample,
} from './db/schema';
import {
  deleteChild,
  extractLookSnapshot,
  listChildrenWithConfig,
  saveChildPassport,
  saveMyLook,
} from './db/repos/profiles';
import {
  getVoiceSettings,
  listAttemptsForChild,
  listCarryOverForChild,
  listLessonDraftsForChild,
  listSamplesForChild,
  listSessionsForChild,
  listWordsForChild,
} from './db/repos/swarasetu';
import { getDict } from './i18n';
import { speakText, stopSpeech } from './lib/speech';
import { TopBar } from './components/layout/TopBar';
import { MyLookDrawer } from './components/my-look/MyLookDrawer';
import { SwitchScanner } from './components/switch-scan/SwitchScanner';
import { CalmModal } from './components/calm/CalmModal';
import { WelcomeScreen } from './features/profiles/WelcomeScreen';
import { PassportScreen } from './features/profiles/PassportScreen';
import { HomeScreen } from './features/home/HomeScreen';
import { TalkAndDoScreen } from './features/talk-and-do/TalkAndDoScreen';
import { MyWordsScreen } from './features/my-words/MyWordsScreen';
import { GoalRecordScreen } from './features/goal-record/GoalRecordScreen';
import { TeacherHubScreen } from './features/teacher/TeacherHubScreen';

type ScreenState =
  | { view: 'welcome' }
  | { view: 'passport'; editChildId: string | null }
  | { view: 'home'; childId: string }
  | { view: 'talk-and-do'; childId: string; lesson?: LessonDraft }
  | { view: 'my-words'; childId: string }
  | { view: 'goal-record'; childId: string }
  | { view: 'teacher-hub'; childId: string };

export default function App() {
  const [childrenList, setChildrenList] = useState<ChildWithConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [screen, setScreen] = useState<ScreenState>({ view: 'welcome' });
  const [myLookOpen, setMyLookOpen] = useState(false);
  const [calmOpen, setCalmOpen] = useState(false);
  const [globalLook, setGlobalLook] = useState<LookSnapshot>(GLOBAL_DEFAULT_LOOK);
  const [globalHistory, setGlobalHistory] = useState<LookSnapshot[]>([]);
  const [speechBadge, setSpeechBadge] = useState<string | null>(null);

  // Per-child SwaraSetu state loaded lazily when entering a child workspace
  const [words, setWords] = useState<IEPWord[]>([]);
  const [samples, setSamples] = useState<VoiceSample[]>([]);
  const [attempts, setAttempts] = useState<PracticeAttempt[]>([]);
  const [carryOverLogs, setCarryOverLogs] = useState<CarryOverLog[]>([]);
  const [lessonDrafts, setLessonDrafts] = useState<LessonDraft[]>([]);
  const [sessions, setSessions] = useState<PracticeSessionLog[]>([]);
  const [voiceSettings, setVoiceSettings] = useState<ChildVoiceSettings>(
    defaultVoiceSettings('none', 1),
  );

  // Load saved children from IndexedDB
  useEffect(() => {
    let mounted = true;
    listChildrenWithConfig()
      .then((list) => {
        if (!mounted) return;
        setChildrenList(list);
        setLoading(false);
      })
      .catch(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const activeChildId =
    'childId' in screen
      ? screen.childId
      : screen.view === 'passport'
        ? screen.editChildId
        : null;

  const activeChild: ChildWithConfig | null = activeChildId
    ? childrenList.find((c) => c.profile.id === activeChildId) ?? null
    : null;

  // Load SwaraSetu records for active child whenever child changes
  useEffect(() => {
    if (!activeChildId) return;
    let mounted = true;
    const childIdx = Math.max(
      1,
      childrenList.findIndex((c) => c.profile.id === activeChildId) + 1,
    );
    Promise.all([
      listWordsForChild(activeChildId),
      listSamplesForChild(activeChildId),
      listAttemptsForChild(activeChildId),
      listCarryOverForChild(activeChildId),
      listLessonDraftsForChild(activeChildId),
      listSessionsForChild(activeChildId),
      getVoiceSettings(activeChildId, childIdx),
    ])
      .then(([w, s, a, c, d, sess, vs]) => {
        if (!mounted) return;
        setWords(w);
        setSamples(s);
        setAttempts(a);
        setCarryOverLogs(c);
        setLessonDrafts(d);
        setSessions(sess);
        setVoiceSettings(vs);
      })
      .catch(() => undefined);

    return () => {
      mounted = false;
    };
  }, [activeChildId, childrenList]);

  const activeLang = activeChild?.passport.needs.language ?? 'en';
  const dict = getDict(activeLang);

  const isChildScreen =
    screen.view === 'home' ||
    screen.view === 'talk-and-do' ||
    screen.view === 'my-words' ||
    screen.view === 'goal-record' ||
    screen.view === 'teacher-hub';

  const activeLook: LookSnapshot =
    isChildScreen && activeChild
      ? extractLookSnapshot(activeChild.look)
      : globalLook;

  const canUndo =
    isChildScreen && activeChild
      ? activeChild.look.history.length > 0
      : globalHistory.length > 0;

  // Apply My Look variables globally on <html>
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', activeLook.theme);
    root.setAttribute('data-font', activeLook.fontFamily);
    root.setAttribute('data-motion', activeLook.motionMode);
    root.setAttribute('data-focus-mode', String(activeLook.focusMode));
    root.style.setProperty('--text-scale', String(activeLook.textScale));
    root.style.setProperty('--letter-spacing', `${activeLook.letterSpacing}em`);
    root.style.setProperty('--word-spacing', `${activeLook.wordSpacing}em`);
    root.style.setProperty('--line-height', String(activeLook.lineHeight));
    root.style.setProperty('--item-scale', String(activeLook.itemSize));
    root.lang = activeLang;
  }, [activeLook, activeLang]);

  const showSpeechBadge = useCallback((msg: string) => {
    setSpeechBadge(msg);
    window.setTimeout(() => {
      setSpeechBadge((cur) => (cur === msg ? null : cur));
    }, 3500);
  }, []);

  const handleListen = useCallback(() => {
    const text =
      screen.view === 'welcome'
        ? `${dict.welcome.title}. ${dict.welcome.subtitle}`
        : screen.view === 'passport'
          ? `${dict.passport.titleNew}. ${dict.passport.subtitle}`
          : screen.view === 'talk-and-do'
            ? dict.talkAndDo.title
            : screen.view === 'my-words'
              ? `${dict.myWords.title}. ${dict.myWords.subtitle}`
              : screen.view === 'goal-record'
                ? `${dict.goalRecord.title}. ${dict.goalRecord.subtitle}`
                : `${dict.home.greeting}, ${activeChild?.profile.nickname ?? ''}. ${dict.home.subtitle}`;

    const result = speakText(
      text,
      {
        lang: activeLang,
        rate: activeLook.speechRate,
        soundOn: activeLook.soundOn,
      },
      () => {
        setSpeechBadge((cur) => (cur === dict.speech.speaking ? null : cur));
      },
    );

    if (result === 'spoken') showSpeechBadge(dict.speech.speaking);
    else if (result === 'muted') showSpeechBadge(dict.speech.muted);
    else showSpeechBadge(dict.speech.noVoice);
  }, [screen, dict, activeChild, activeLang, activeLook.speechRate, activeLook.soundOn, showSpeechBadge]);

  const handleSavePassport = async (
    profile: ChildProfile,
    passport: LearningPassport,
    resetLook: boolean,
    startImmediately: boolean,
  ) => {
    const saved = await saveChildPassport(profile, passport, resetLook);
    setChildrenList((prev) => {
      const idx = prev.findIndex((c) => c.profile.id === saved.profile.id);
      if (idx === -1) return [...prev, saved];
      const next = [...prev];
      next[idx] = saved;
      return next;
    });
    if (startImmediately) {
      setScreen({ view: 'home', childId: saved.profile.id });
    } else {
      setScreen({ view: 'welcome' });
    }
  };

  const handleDeleteChild = async (childId: string) => {
    await deleteChild(childId);
    setChildrenList((prev) => prev.filter((c) => c.profile.id !== childId));
    setScreen({ view: 'welcome' });
  };

  const handleLookChange = async (patch: Partial<LookSnapshot>) => {
    if (isChildScreen && activeChild) {
      const prevSnap = extractLookSnapshot(activeChild.look);
      const nextSnap: LookSnapshot = { ...prevSnap, ...patch };
      const savedLook = await saveMyLook(
        activeChild.profile.id,
        nextSnap,
        prevSnap,
        activeChild.look.history,
      );
      setChildrenList((prev) =>
        prev.map((c) =>
          c.profile.id === activeChild.profile.id ? { ...c, look: savedLook } : c,
        ),
      );
    } else {
      setGlobalHistory((prev) => [...prev.slice(-19), globalLook]);
      setGlobalLook((prev) => ({ ...prev, ...patch }));
    }
  };

  const handleLookUndo = async () => {
    if (isChildScreen && activeChild) {
      const hist = activeChild.look.history;
      if (!hist.length) return;
      const previous = hist[hist.length - 1];
      const savedLook = await saveMyLook(
        activeChild.profile.id,
        previous,
        undefined,
        hist.slice(0, -1),
      );
      setChildrenList((prev) =>
        prev.map((c) =>
          c.profile.id === activeChild.profile.id ? { ...c, look: savedLook } : c,
        ),
      );
    } else if (globalHistory.length > 0) {
      const previous = globalHistory[globalHistory.length - 1];
      setGlobalLook(previous);
      setGlobalHistory((prev) => prev.slice(0, -1));
    }
  };

  const handleLookReset = async () => {
    if (isChildScreen && activeChild) {
      const prevSnap = extractLookSnapshot(activeChild.look);
      const resetSnap = defaultLookFromPassport(activeChild.passport);
      const savedLook = await saveMyLook(
        activeChild.profile.id,
        resetSnap,
        prevSnap,
        activeChild.look.history,
      );
      setChildrenList((prev) =>
        prev.map((c) =>
          c.profile.id === activeChild.profile.id ? { ...c, look: savedLook } : c,
        ),
      );
    } else {
      setGlobalHistory((prev) => [...prev.slice(-19), globalLook]);
      setGlobalLook(GLOBAL_DEFAULT_LOOK);
    }
  };

  const handleOpenTeacherGate = () => {
    if (childrenList.length > 0) {
      const targetId = activeChild?.profile.id ?? childrenList[0].profile.id;
      setScreen({ view: 'teacher-hub', childId: targetId });
    } else {
      setScreen({ view: 'passport', editChildId: null });
    }
  };

  const scannerActive =
    isChildScreen && activeChild?.passport.inputMethod === 'switch';

  const refreshSessions = useCallback(async (childId: string) => {
    const next = await listSessionsForChild(childId);
    setSessions(next);
  }, []);

  return (
    <div className={`app-shell${scannerActive ? ' has-scanner' : ''}`}>
      <TopBar
        dict={dict}
        showHome={screen.view !== 'welcome'}
        onHome={() => {
          stopSpeech();
          setScreen({ view: 'welcome' });
        }}
        onCalm={() => {
          stopSpeech();
          setCalmOpen(true);
        }}
        onListen={handleListen}
        onOpenMyLook={() => setMyLookOpen(true)}
        speechBadge={speechBadge}
      />

      <main id="main-content" style={{ flex: 1 }}>
        {loading ? (
          <div className="page-container">
            <p className="muted">Loading SwaraSetu…</p>
          </div>
        ) : screen.view === 'welcome' ? (
          <WelcomeScreen
            dict={dict}
            childrenList={childrenList}
            onStartChild={(childId) => setScreen({ view: 'home', childId })}
            onNewPassport={() => setScreen({ view: 'passport', editChildId: null })}
            onEditPassport={(childId) => setScreen({ view: 'passport', editChildId: childId })}
            onOpenTeacherGate={handleOpenTeacherGate}
          />
        ) : screen.view === 'passport' ? (
          <PassportScreen
            existing={activeChild}
            onSave={handleSavePassport}
            onDelete={handleDeleteChild}
            onCancel={() =>
              setScreen(
                screen.editChildId && activeChild
                  ? { view: 'home', childId: activeChild.profile.id }
                  : { view: 'welcome' },
              )
            }
          />
        ) : screen.view === 'talk-and-do' && activeChild ? (
          <TalkAndDoScreen
            dict={dict}
            child={activeChild}
            look={activeLook}
            words={words}
            samples={samples}
            voiceSettings={voiceSettings}
            activityTitle={screen.lesson?.title}
            filterWordIds={screen.lesson?.wordIds}
            onSamplesUpdated={setSamples}
            onAttemptSaved={(att) =>
              setAttempts((prev) => {
                const idx = prev.findIndex((x) => x.id === att.id);
                if (idx === -1) return [...prev, att];
                const next = [...prev];
                next[idx] = att;
                return next;
              })
            }
            onExit={() => {
              refreshSessions(activeChild.profile.id);
              setScreen({ view: 'home', childId: activeChild.profile.id });
            }}
            onGoToMyWords={() =>
              setScreen({ view: 'my-words', childId: activeChild.profile.id })
            }
          />
        ) : screen.view === 'my-words' && activeChild ? (
          <MyWordsScreen
            dict={dict}
            child={activeChild}
            look={activeLook}
            words={words}
            samples={samples}
            onWordsChange={setWords}
            onSamplesChange={setSamples}
            onBack={() => setScreen({ view: 'home', childId: activeChild.profile.id })}
          />
        ) : screen.view === 'goal-record' && activeChild ? (
          <GoalRecordScreen
            dict={dict}
            child={activeChild}
            words={words}
            attempts={attempts}
            carryOverLogs={carryOverLogs}
            sessions={sessions}
            voiceSettings={voiceSettings}
            onCarryOverChange={setCarryOverLogs}
            onBack={() => setScreen({ view: 'home', childId: activeChild.profile.id })}
          />
        ) : screen.view === 'teacher-hub' && activeChild ? (
          <TeacherHubScreen
            dict={dict}
            child={activeChild}
            words={words}
            samples={samples}
            voiceSettings={voiceSettings}
            lessonDrafts={lessonDrafts}
            onVoiceSettingsChange={setVoiceSettings}
            onLessonDraftsChange={setLessonDrafts}
            onRecordingsDeleted={() => {
              setSamples([]);
              setWords((prev) => prev.map((w) => ({ ...w, teacherVoiceBlob: undefined })));
            }}
            onLaunchLesson={(draft) =>
              setScreen({
                view: 'talk-and-do',
                childId: activeChild.profile.id,
                lesson: draft,
              })
            }
            onBack={() => setScreen({ view: 'home', childId: activeChild.profile.id })}
          />
        ) : activeChild ? (
          <HomeScreen
            dict={dict}
            child={activeChild}
            wordCount={words.length}
            sampleCount={samples.length}
            approvedLessons={lessonDrafts.filter((d) => d.approved)}
            onOpenTalkAndDo={(lesson) =>
              setScreen({
                view: 'talk-and-do',
                childId: activeChild.profile.id,
                lesson,
              })
            }
            onOpenMyWords={() =>
              setScreen({ view: 'my-words', childId: activeChild.profile.id })
            }
            onOpenGoalRecord={() =>
              setScreen({ view: 'goal-record', childId: activeChild.profile.id })
            }
            onOpenTeacherHub={() =>
              setScreen({ view: 'teacher-hub', childId: activeChild.profile.id })
            }
            onEditPassport={() =>
              setScreen({ view: 'passport', editChildId: activeChild.profile.id })
            }
            onOpenMyLook={() => setMyLookOpen(true)}
            onListen={handleListen}
          />
        ) : (
          <WelcomeScreen
            dict={dict}
            childrenList={childrenList}
            onStartChild={(childId) => setScreen({ view: 'home', childId })}
            onNewPassport={() => setScreen({ view: 'passport', editChildId: null })}
            onEditPassport={(childId) => setScreen({ view: 'passport', editChildId: childId })}
            onOpenTeacherGate={handleOpenTeacherGate}
          />
        )}
      </main>

      <MyLookDrawer
        open={myLookOpen}
        dict={dict}
        look={activeLook}
        canUndo={canUndo}
        onChange={handleLookChange}
        onUndo={handleLookUndo}
        onReset={handleLookReset}
        onClose={() => setMyLookOpen(false)}
      />

      <CalmModal
        open={calmOpen}
        dict={dict}
        motionMode={activeLook.motionMode}
        onClose={() => setCalmOpen(false)}
      />

      <SwitchScanner
        enabled={scannerActive}
        speedMs={activeChild?.passport.switchSpeedMs ?? 1800}
        containerSelector={myLookOpen ? '#my-look-drawer' : '.app-shell'}
        drawerOpen={myLookOpen}
        labels={dict.scan}
      />
    </div>
  );
}
