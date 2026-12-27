import { Pencil, Plus, ShieldCheck, WifiOff } from 'lucide-react';
import {
  INTEREST_OPTIONS,
  type ChildWithConfig,
  type InterestId,
} from '../../db/schema';
import type { TranslationDict } from '../../i18n/en';
import { AvatarArt } from '../../components/ui/Avatars';
import { HoldButton } from '../../components/ui/HoldButton';

interface WelcomeScreenProps {
  dict: TranslationDict;
  childrenList: ChildWithConfig[];
  onStartChild: (childId: string) => void;
  onNewPassport: () => void;
  onEditPassport: (childId: string) => void;
  onOpenTeacherGate: () => void;
}

export function WelcomeScreen({
  dict,
  childrenList,
  onStartChild,
  onNewPassport,
  onEditPassport,
  onOpenTeacherGate,
}: WelcomeScreenProps) {
  const getInterestLabel = (id: InterestId) => {
    const found = INTEREST_OPTIONS.find((i) => i.id === id);
    if (!found) return id;
    const key = found.labelKey.split('.')[1] as keyof TranslationDict['interests'];
    return dict.interests[key];
  };

  return (
    <div className="page-container">
      <div className="row-between" style={{ marginBottom: 8 }}>
        <div>
          <h1 className="page-title">{dict.welcome.title}</h1>
          <p className="page-subtitle">{dict.welcome.subtitle}</p>
        </div>
        <HoldButton label={dict.nav.holdTeacher} onComplete={onOpenTeacherGate} />
      </div>

      <div className="row-wrap focus-hide" style={{ marginTop: 14 }}>
        <span className="chip chip-calm">
          <WifiOff size={15} aria-hidden="true" />
          <span>{dict.welcome.offlineReady}</span>
        </span>
        <span className="chip">
          <ShieldCheck size={15} aria-hidden="true" />
          <span>{dict.welcome.noCloudNote}</span>
        </span>
      </div>

      {childrenList.length === 0 ? (
        <div
          className="card"
          style={{
            marginTop: 28,
            textAlign: 'center',
            padding: '44px 24px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 14,
          }}
        >
          <h2 style={{ margin: 0, fontSize: '1.35em' }}>{dict.welcome.emptyTitle}</h2>
          <p className="muted" style={{ margin: 0, maxWidth: 460 }}>
            {dict.welcome.emptyBody}
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={onNewPassport}
            data-scan-item="true"
            style={{ marginTop: 8 }}
          >
            <Plus size={20} aria-hidden="true" />
            <span>{dict.welcome.newPassport}</span>
          </button>
        </div>
      ) : (
        <div className="welcome-grid">
          {childrenList.map(({ profile, passport }) => (
            <div key={profile.id} className="card stack-sm">
              <div className="row-wrap" style={{ gap: 14 }}>
                <AvatarArt id={profile.avatarId} size={64} />
                <div style={{ flex: 1, minWidth: 120 }}>
                  <div style={{ fontSize: '1.3em', fontWeight: 700 }}>
                    {profile.nickname}
                  </div>
                  <div className="muted" style={{ fontSize: '0.88em' }}>
                    {passport.inputMethod === 'switch'
                      ? dict.passport.inputSwitch
                      : passport.inputMethod === 'head'
                        ? dict.passport.inputHead
                        : dict.passport.inputTouch}
                  </div>
                </div>
              </div>

              {passport.interests.length > 0 && (
                <div className="row-wrap focus-hide">
                  {passport.interests.slice(0, 3).map((interest) => (
                    <span key={interest} className="chip" style={{ fontSize: '0.78em' }}>
                      {getInterestLabel(interest)}
                    </span>
                  ))}
                </div>
              )}

              <div className="row-wrap" style={{ marginTop: 6 }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ flex: 1 }}
                  onClick={() => onStartChild(profile.id)}
                  data-scan-item="true"
                >
                  {dict.welcome.startLearning}
                </button>
                <button
                  type="button"
                  className="btn btn-compact focus-hide"
                  onClick={() => onEditPassport(profile.id)}
                  aria-label={`${dict.welcome.editPassport} ${profile.nickname}`}
                  data-scan-item="true"
                >
                  <Pencil size={16} aria-hidden="true" />
                  <span>{dict.welcome.editPassport}</span>
                </button>
              </div>
            </div>
          ))}

          <button
            type="button"
            className="card card-interactive"
            onClick={onNewPassport}
            data-scan-item="true"
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              minHeight: 196,
              borderStyle: 'dashed',
              borderColor: 'var(--primary)',
              background: 'var(--surface-raised)',
            }}
          >
            <Plus size={32} color="var(--primary)" aria-hidden="true" />
            <span style={{ fontWeight: 700, fontSize: '1.05em' }}>
              {dict.welcome.newPassport}
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
