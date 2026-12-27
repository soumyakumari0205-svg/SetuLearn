import { useMemo, useState } from 'react';
import { ArrowLeft, Download, Plus, Trash2 } from 'lucide-react';
import type {
  CarryOverLog,
  CarryOverSetting,
  ChildVoiceSettings,
  ChildWithConfig,
  IEPWord,
  PracticeAttempt,
  PracticeSessionLog,
} from '../../db/schema';
import { makeId } from '../../db/repos/profiles';
import { deleteCarryOverLog, saveCarryOverLog } from '../../db/repos/swarasetu';
import type { TranslationDict } from '../../i18n/en';
import {
  buildProgressCsv,
  buildProgressJson,
  computeGoalMetrics,
  downloadTextFile,
} from '../../lib/export';

interface GoalRecordScreenProps {
  dict: TranslationDict;
  child: ChildWithConfig;
  words: IEPWord[];
  attempts: PracticeAttempt[];
  carryOverLogs: CarryOverLog[];
  sessions: PracticeSessionLog[];
  voiceSettings: ChildVoiceSettings;
  onCarryOverChange: (next: CarryOverLog[]) => void;
  onBack: () => void;
}

const SETTINGS_OPTIONS: CarryOverSetting[] = [
  'classroom',
  'home',
  'canteen',
  'bus',
  'playground',
  'other',
];

export function GoalRecordScreen({
  dict,
  child,
  words,
  attempts,
  carryOverLogs,
  sessions,
  voiceSettings,
  onCarryOverChange,
  onBack,
}: GoalRecordScreenProps) {
  const t = dict.goalRecord;
  const [selectedWordId, setSelectedWordId] = useState(words[0]?.id ?? '');
  const [setting, setSetting] = useState<CarryOverSetting>('classroom');
  const [notedBy, setNotedBy] = useState<'teacher' | 'parent'>('teacher');
  const [note, setNote] = useState('');

  const metrics = useMemo(
    () => computeGoalMetrics(words, attempts, carryOverLogs, sessions),
    [words, attempts, carryOverLogs, sessions],
  );

  const handleExportCsv = () => {
    const csv = buildProgressCsv(voiceSettings, metrics);
    downloadTextFile(
      `swarasetu-${voiceSettings.studentCode}-iep-progress.csv`,
      csv,
      'text/csv;charset=utf-8',
    );
  };

  const handleExportJson = () => {
    const json = buildProgressJson(voiceSettings, metrics, carryOverLogs, attempts);
    downloadTextFile(
      `swarasetu-${voiceSettings.studentCode}-iep-progress.json`,
      json,
      'application/json;charset=utf-8',
    );
  };

  const handleAddCarryOver = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = selectedWordId || words[0]?.id;
    if (!targetId) return;
    const log: CarryOverLog = {
      id: makeId('carry'),
      childId: child.profile.id,
      wordId: targetId,
      setting,
      notedBy,
      note: note.trim(),
      timestamp: Date.now(),
    };
    const saved = await saveCarryOverLog(log);
    onCarryOverChange([saved, ...carryOverLogs]);
    setNote('');
  };

  const handleDeleteCarryOver = async (id: string) => {
    await deleteCarryOverLog(id);
    onCarryOverChange(carryOverLogs.filter((l) => l.id !== id));
  };

  const wordName = (id: string) => {
    const found = words.find((w) => w.id === id);
    return found ? found.homeWord || found.word : 'Word';
  };

  return (
    <div className="page-container stack-md">
      <div className="row-between">
        <button type="button" className="btn btn-compact" onClick={onBack}>
          <ArrowLeft size={18} aria-hidden="true" />
          <span>{dict.nav.back}</span>
        </button>

        <div className="row-wrap">
          <button type="button" className="btn btn-compact btn-primary" onClick={handleExportCsv}>
            <Download size={16} aria-hidden="true" />
            <span>{t.exportCsv}</span>
          </button>
          <button type="button" className="btn btn-compact" onClick={handleExportJson}>
            <Download size={16} aria-hidden="true" />
            <span>{t.exportJson}</span>
          </button>
        </div>
      </div>

      <div>
        <h1 className="page-title">{t.title}</h1>
        <p className="page-subtitle">
          {t.subtitle} ({voiceSettings.studentCode})
        </p>
      </div>

      {/* Pilot Feasibility Metric Cards */}
      <div className="metrics-grid">
        <div
          className={`metric-card ${
            metrics.agreementPct !== null && metrics.agreementPct >= 80 ? 'is-good' : ''
          }`}
        >
          <span className="muted" style={{ fontSize: '0.84em', fontWeight: 600 }}>
            {t.agreementLabel}
          </span>
          <span className="metric-value">
            {metrics.agreementPct === null ? '—' : `${metrics.agreementPct}%`}
          </span>
          <span className="muted" style={{ fontSize: '0.8em' }}>{t.agreementTarget}</span>
        </div>

        <div
          className={`metric-card ${
            metrics.wrongAcceptedPct !== null && metrics.wrongAcceptedPct < 10 ? 'is-good' : ''
          }`}
        >
          <span className="muted" style={{ fontSize: '0.84em', fontWeight: 600 }}>
            {t.wrongAcceptedLabel}
          </span>
          <span className="metric-value">
            {metrics.wrongAcceptedPct === null ? '—' : `${metrics.wrongAcceptedPct}%`}
          </span>
          <span className="muted" style={{ fontSize: '0.8em' }}>{t.wrongAcceptedTarget}</span>
        </div>

        <div className="metric-card">
          <span className="muted" style={{ fontSize: '0.84em', fontWeight: 600 }}>
            {t.unpromptedLabel}
          </span>
          <span className="metric-value">{metrics.unpromptedWordCount}</span>
          <span className="muted" style={{ fontSize: '0.8em' }}>{t.unpromptedTarget}</span>
        </div>

        <div className={`metric-card ${metrics.carryOverWordCount >= 2 ? 'is-good' : ''}`}>
          <span className="muted" style={{ fontSize: '0.84em', fontWeight: 600 }}>
            {t.carryOverLabel}
          </span>
          <span className="metric-value">{metrics.carryOverWordCount}</span>
          <span className="muted" style={{ fontSize: '0.8em' }}>{t.carryOverTarget}</span>
        </div>

        <div className="metric-card">
          <span className="muted" style={{ fontSize: '0.84em', fontWeight: 600 }}>
            {t.recordTimeLabel}
          </span>
          <span className="metric-value">
            {metrics.avgRecordMinutes === null ? '—' : `${metrics.avgRecordMinutes}m`}
          </span>
          <span className="muted" style={{ fontSize: '0.8em' }}>{t.recordTimeTarget}</span>
        </div>
      </div>

      {/* Per-Word Progress Table */}
      <div className="card stack-sm">
        <h2 className="section-title" style={{ margin: 0 }}>{t.wordTableTitle}</h2>
        {attempts.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>{t.noAttempts}</p>
        ) : (
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{t.colWord}</th>
                  <th>{t.colGoal}</th>
                  <th>{t.colAttempts}</th>
                  <th>{t.colPrompts}</th>
                  <th>{t.colSuccess}</th>
                  <th>{t.colCarryOver}</th>
                </tr>
              </thead>
              <tbody>
                {metrics.byWord.map((row) => (
                  <tr key={row.wordId}>
                    <td>
                      <strong>{row.homeWord || row.word}</strong>
                      {row.homeWord && row.homeWord !== row.word && (
                        <div className="muted" style={{ fontSize: '0.82em' }}>
                          {row.word}
                        </div>
                      )}
                    </td>
                    <td>{row.goalLabel}</td>
                    <td>
                      {row.totalAttempts}
                      <span className="muted" style={{ fontSize: '0.8em' }}>
                        {' '}({row.speechAttempts}🎙 / {row.touchAttempts}👆)
                      </span>
                    </td>
                    <td>{row.promptsNeededCount}</td>
                    <td>
                      <span className={`chip ${row.successRatePct >= 80 ? 'chip-calm' : ''}`}>
                        {row.successRatePct}%
                      </span>
                    </td>
                    <td>{row.carryOverCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Carry-Over Outside App Logger */}
      {words.length > 0 && (
        <div className="card stack-sm">
          <h2 className="section-title" style={{ margin: 0 }}>{t.carryOverFormTitle}</h2>
          <p className="muted" style={{ margin: 0, fontSize: '0.9em' }}>{t.carryOverHint}</p>

          <form className="row-wrap" onSubmit={handleAddCarryOver} style={{ alignItems: 'flex-end' }}>
            <div style={{ minWidth: 160 }}>
              <label htmlFor="carry-word" style={{ fontWeight: 600, fontSize: '0.88em' }}>
                {t.colWord}
              </label>
              <select
                id="carry-word"
                className="text-input"
                value={selectedWordId || words[0]?.id || ''}
                onChange={(e) => setSelectedWordId(e.target.value)}
              >
                {words.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.homeWord || w.word} ({w.word})
                  </option>
                ))}
              </select>
            </div>

            <div style={{ minWidth: 140 }}>
              <label htmlFor="carry-setting" style={{ fontWeight: 600, fontSize: '0.88em' }}>
                {t.settingLabel}
              </label>
              <select
                id="carry-setting"
                className="text-input"
                value={setting}
                onChange={(e) => setSetting(e.target.value as CarryOverSetting)}
              >
                {SETTINGS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ minWidth: 130 }}>
              <label htmlFor="carry-by" style={{ fontWeight: 600, fontSize: '0.88em' }}>
                {t.notedByLabel}
              </label>
              <select
                id="carry-by"
                className="text-input"
                value={notedBy}
                onChange={(e) => setNotedBy(e.target.value as 'teacher' | 'parent')}
              >
                <option value="teacher">Teacher</option>
                <option value="parent">Parent</option>
              </select>
            </div>

            <div style={{ flex: 1, minWidth: 200 }}>
              <label htmlFor="carry-note" style={{ fontWeight: 600, fontSize: '0.88em' }}>
                Note
              </label>
              <input
                id="carry-note"
                className="text-input"
                placeholder={t.notePlaceholder}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>

            <button type="submit" className="btn btn-primary">
              <Plus size={18} aria-hidden="true" />
              <span>{t.addCarryOver}</span>
            </button>
          </form>

          {carryOverLogs.length > 0 && (
            <div className="stack-sm" style={{ marginTop: 8 }}>
              {carryOverLogs.map((log) => (
                <div key={log.id} className="sample-row">
                  <span>
                    <strong>{wordName(log.wordId)}</strong> · {log.setting} ({log.notedBy})
                    {log.note ? ` — ${log.note}` : ''}
                    <span className="muted" style={{ fontSize: '0.8em' }}>
                      {' '}· {new Date(log.timestamp).toLocaleDateString('en-IN')}
                    </span>
                  </span>
                  <button
                    type="button"
                    className="btn btn-compact"
                    style={{ minHeight: 36, padding: '4px 10px' }}
                    onClick={() => handleDeleteCarryOver(log.id)}
                    aria-label="Delete carry-over log"
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
