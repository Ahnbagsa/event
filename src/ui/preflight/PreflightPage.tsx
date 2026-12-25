import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getEvent } from '../../db/eventRepo';
import { listAudio } from '../../db/audioRepo';
import { checkReadiness, requiredAudioRoles, type PreflightResult } from '../../domain/preflight';
import { estimateTotalSeconds } from '../../domain/timeEstimator';
import { usePlayer } from '../../audio/usePlayer';
import { assetForSegment } from '../../audio/audioSource';
import EventMissing from '../kit/EventMissing';
import { roleLabel } from '../../audio/roles';
import { formatDuration } from '../../lib/format';
import type { AudioAsset, EventCeremony } from '../../types';

function CheckRow({
  testId,
  ok,
  title,
  children,
}: {
  testId: string;
  ok: boolean;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <li data-testid={testId} className="rounded-xl border border-line p-3">
      <p className="font-medium">
        {ok ? '✅' : '⚠️'} {title}
      </p>
      {children !== undefined && <div className="mt-1 text-sm">{children}</div>}
    </li>
  );
}

export default function PreflightPage() {
  const { eventId = '' } = useParams();
  const navigate = useNavigate();

  const [event, setEvent] = useState<EventCeremony | null>(null);
  const [missing, setMissing] = useState(false);
  const [assets, setAssets] = useState<AudioAsset[]>([]);
  const [result, setResult] = useState<PreflightResult | null>(null);
  const [soundConfirmed, setSoundConfirmed] = useState(false);
  const [testStarted, setTestStarted] = useState(false);
  const [dndConfirmed, setDndConfirmed] = useState(false);
  const [wakeLockNote, setWakeLockNote] = useState('');

  // 이 행사에서 실제로 나갈 음원으로 시험한다. 다른 음원이 들려 봐야 확인이 안 된다.
  const testAsset =
    event?.segments.map((segment) => assetForSegment(assets, segment)).find((asset) => asset !== null) ??
    null;
  const player = usePlayer(testAsset);

  useEffect(() => {
    void (async () => {
      const [loadedEvent, loadedAssets] = await Promise.all([getEvent(eventId), listAudio()]);
      setEvent(loadedEvent);
      setMissing(loadedEvent === null);
      setAssets(loadedAssets);
      // 순서마다 다른 음원을 쓸 수 있으므로 역할 목록이 아니라 음원 자체를 넘긴다.
      if (loadedEvent !== null) setResult(checkReadiness(loadedEvent, loadedAssets));
    })();
  }, [eventId]);

  useEffect(() => {
    if (!('wakeLock' in navigator)) {
      setWakeLockNote('이 브라우저는 화면 꺼짐 방지를 지원하지 않습니다. 화면 자동 잠금을 직접 꺼 주세요.');
    }
  }, []);

  if (missing) return <EventMissing />;
  if (event === null || result === null) {
    return <main className="p-8">행사를 불러오는 중입니다…</main>;
  }

  const totalSeconds = estimateTotalSeconds(event.segments, assets);
  // 음원을 쓰지 않는 행사는 들어 볼 것이 없다. 확인을 요구하면 영영 시작하지 못한다.
  const needsSound = requiredAudioRoles(event).length > 0;
  const canStart = result.ok && (soundConfirmed || !needsSound);

  async function handleSoundTest() {
    setTestStarted(true);
    await player.play();
    window.setTimeout(() => player.pause(), 3000);
  }

  return (
    <main className="mx-auto max-w-xl p-4 pb-24">
      <header className="mb-4 flex items-center gap-3">
        <Link to={`/event/${event.id}/edit`} className="text-accent">← 편집</Link>
        <h1 className="text-lg font-bold">행사 전 점검</h1>
      </header>

      <p className="mb-3 text-sm text-ink-soft">
        행사 5분 전에 이 화면을 통과시켜 주세요. 빈칸·음원·소리를 미리 확인해 당일 실수를 줄입니다.
      </p>

      <ul className="space-y-2">
        {event.segments.length === 0 && (
          <CheckRow testId="check-empty" ok={false} title="순서가 하나도 없습니다">
            <Link to={`/event/${event.id}/edit`} className="text-accent">편집에서 순서 넣기</Link>
          </CheckRow>
        )}
        {result.warnings.length > 0 && (
          <CheckRow testId="check-warnings" ok={false} title="시작은 할 수 있지만 확인해 주세요">
            <ul className="list-disc pl-5">
              {result.warnings.map((warning) => <li key={warning}>{warning}</li>)}
            </ul>
          </CheckRow>
        )}
        <CheckRow
          testId="check-blanks"
          ok={result.blanks.length === 0}
          title={result.blanks.length === 0 ? '채워야 할 빈칸이 없습니다' : '아직 빈칸이 남아 있습니다'}
        >
          {result.blanks.length > 0 && (
            <ul className="list-disc pl-5">
              {result.blanks.map((hit) => (
                <li key={hit.segmentId}>
                  {hit.segmentName} — {hit.labels.join(', ')}
                </li>
              ))}
            </ul>
          )}
        </CheckRow>

        <CheckRow
          testId="check-malformed"
          ok={result.malformed.length === 0}
          title={
            result.malformed.length === 0
              ? '망가진 빈칸 표시가 없습니다'
              : '중괄호가 깨진 곳이 있습니다'
          }
        >
          {result.malformed.length > 0 && (
            <>
              <p className="text-ink-soft">
                {'{{교장 성함}}'}처럼 짝이 맞아야 합니다. 한쪽이 빠지면 대본에 그대로 찍힙니다.
              </p>
              <ul className="list-disc pl-5">
                {result.malformed.map((hit) => (
                  <li key={hit.segmentId}>{hit.segmentName}</li>
                ))}
              </ul>
            </>
          )}
        </CheckRow>

        <CheckRow
          testId="check-audio"
          ok={result.missingAudioRoles.length === 0}
          title={
            result.missingAudioRoles.length === 0
              ? '필요한 음원이 이 기기에 모두 있습니다'
              : '이 기기에 없는 음원이 있습니다'
          }
        >
          {result.missingAudioRoles.length > 0 && (
            <p>
              {result.missingAudioRoles.map(roleLabel).join(', ')} —{' '}
              <Link to="/settings" className="text-accent">지금 등록하기</Link>
              <br />
              앱으로 틀지 않는 음원이면 편집에서 그 순서의 연결 음원을 ‘없음’으로 바꿔 주세요.
            </p>
          )}
        </CheckRow>

        <CheckRow testId="check-sound" ok={soundConfirmed || !needsSound}
                  title={needsSound ? '소리가 실제로 나는지 확인' : '앱으로 트는 음원이 없는 행사입니다'}>
          {needsSound && !soundConfirmed && (
            <div className="space-y-2">
              <p className="text-ink-soft">
                아이폰은 옆면 무음 스위치가 켜져 있으면 소리가 나지 않습니다. 꼭 귀로 확인해 주세요.
              </p>
              <div className="flex gap-2">
                <button
                  className="rounded-xl border border-line px-3 py-1"
                  disabled={testAsset === null}
                  onClick={() => void handleSoundTest()}
                >
                  소리 테스트
                </button>
                {testStarted && !player.failed && (
                  <button
                    className="rounded-xl bg-ok px-3 py-1 text-white"
                    onClick={() => setSoundConfirmed(true)}
                  >
                    들렸어요
                  </button>
                )}
              </div>
              {player.failed && (
                <p role="alert" className="text-danger">
                  소리를 내지 못했습니다. 다시 눌러 보고, 계속 안 되면 설정에서 음원을 다시 등록해 주세요.
                </p>
              )}
            </div>
          )}
        </CheckRow>

        <CheckRow testId="check-dnd" ok={dndConfirmed} title="방해금지 모드">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={dndConfirmed}
              onChange={(e) => setDndConfirmed(e.target.checked)}
            />
            전화가 오면 소리가 끊깁니다. 방해금지 모드를 켰습니다.
          </label>
          {wakeLockNote !== '' && <p className="mt-1 text-warn">{wakeLockNote}</p>}
        </CheckRow>
      </ul>

      <p data-testid="total-time" className="mt-4 text-sm">
        전체 예상 소요 시간 <strong>{formatDuration(totalSeconds)}</strong>
      </p>

      <button
        className="mt-4 w-full rounded-full bg-accent font-semibold px-4 py-3 text-lg text-white disabled:bg-line"
        disabled={!canStart}
        onClick={() => navigate(`/event/${event.id}/run`)}
      >
        진행 시작
      </button>
    </main>
  );
}
