import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import SegmentCard from './SegmentCard';
import EventMissing from '../kit/EventMissing';
import ShareButton from '../share/ShareButton';
import { getEvent, putEvent } from '../../db/eventRepo';
import { listAudio } from '../../db/audioRepo';
import { insertSegment, moveSegment, removeSegment, updateSegment } from '../../domain/segmentOps';
import { withStandardScripts } from '../../domain/templates/standardScripts';
import { STANDARD_EXTRA_SEEDS, blankSeed } from '../../domain/templates';
import { estimateTotalSeconds } from '../../domain/timeEstimator';
import { countBlanks } from '../../domain/blanks';
import { assetForSegment } from '../../audio/audioSource';
import { formatDuration } from '../../lib/format';
import { generateScripts, regenerateOne } from '../../gemini/generateScripts';
import { defaultDeps, GeminiError } from '../../gemini/client';
import { getProfile } from '../../db/profileRepo';
import { getSettings } from '../../db/settingsRepo';
import type { AudioAsset, EventCeremony, Segment } from '../../types';
import { loadLibrary, type LibraryTrack } from '../../media/library';

export default function EditorPage() {
  const { eventId = '' } = useParams();
  const [event, setEvent] = useState<EventCeremony | null>(null);
  const [assets, setAssets] = useState<AudioAsset[]>([]);
  const [library, setLibrary] = useState<LibraryTrack[]>([]);
  const [missing, setMissing] = useState(false);
  const [saveState, setSaveState] = useState<'idle' | 'saved' | 'failed'>('idle');
  /** 삭제·AI 작성 직전의 순서들. 그 뒤에 다른 것을 고치면 비운다. */
  const [undo, setUndo] = useState<Segment[] | null>(null);
  const latest = useRef<EventCeremony | null>(null);
  latest.current = event;
  /** 아직 저장하지 않은 마지막 내용. */
  const pending = useRef<EventCeremony | null>(null);
  const [showPalette, setShowPalette] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState('');
  // 아직 확인 전에는 null이다. 잠깐 스쳐 지나가는 안내를 보이지 않으려는 것이다.
  const [hasApiKey, setHasApiKey] = useState<boolean | null>(null);

  useEffect(() => {
    void getEvent(eventId).then((loaded) => {
      setEvent(loaded);
      setMissing(loaded === null);
    });
    void reloadAssets();
    void loadLibrary().then(setLibrary);
    void getSettings().then((settings) => setHasApiKey(settings.geminiApiKey.trim() !== ''));
  }, [eventId]);

  const reloadAssets = useCallback(async () => {
    setAssets(await listAudio());
  }, []);

  const flush = useCallback(async () => {
    const target = pending.current;
    if (target === null) return;
    pending.current = null;
    try {
      await putEvent({ ...target, updatedAt: Date.now() });
      // 저장하는 사이 더 고쳤으면 아직 다 저장된 것이 아니다.
      if (pending.current === null) setSaveState('saved');
    } catch {
      // 그 사이 더 고친 내용이 있으면 그것이 최신이다. 옛 내용으로 덮지 않는다.
      pending.current ??= target;
      setSaveState('failed');
    }
  }, []);

  // 저장을 누르지 않고 점검이나 홈으로 가면 고친 멘트가 사라지고 옛 대본으로
  // 행사를 치르게 된다. 고친 뒤 잠깐 기다렸다가 저장하고, 화면을 떠날 때도 저장한다.
  useEffect(() => {
    if (pending.current === null) return;
    const timer = window.setTimeout(() => void flush(), 600);
    return () => window.clearTimeout(timer);
  }, [event, flush]);

  useEffect(() => {
    const onHide = () => void flush();
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onHide);
      void flush();
    };
  }, [flush]);

  const setSegments = useCallback((segments: Segment[], undoable = false) => {
    const current = latest.current;
    if (current === null) return;
    const next = { ...current, segments };
    setUndo(undoable ? current.segments : null);
    setSaveState('idle');
    latest.current = next;
    pending.current = next;
    setEvent(next);
  }, []);

  /**
   * AI가 쓴 멘트만 지금 화면에 옮긴다. 기다리는 동안 순서를 더하거나 고쳤을 수 있어
   * 통째로 바꾸면 그 사이의 손질이 사라진다. 사람이 고친 멘트는 그대로 둔다.
   */
  function mergeScripts(asked: Segment[], written: Segment[]) {
    const before = new Map(asked.map((segment) => [segment.id, segment.script]));
    const after = new Map(written.map((segment) => [segment.id, segment.script]));
    setSegments(
      (latest.current?.segments ?? []).map((segment) =>
        after.has(segment.id) && before.get(segment.id) === segment.script
          ? { ...segment, script: after.get(segment.id)! }
          : segment,
      ),
      true,
    );
  }

  const totalSeconds = useMemo(
    () => (event === null ? 0 : estimateTotalSeconds(event.segments, assets)),
    [event, assets],
  );

  if (missing) return <EventMissing />;
  if (event === null) {
    return <main className="p-8">행사를 불러오는 중입니다…</main>;
  }

  const blankCount = countBlanks(event);

  async function handleSave() {
    pending.current ??= latest.current;
    await flush();
  }

  async function handleStandard() {
    if (latest.current === null) return;
    const profile = await getProfile();
    if (latest.current !== null) {
      setSegments(withStandardScripts(latest.current, profile).segments, true);
    }
  }

  function describeAiError(caught: unknown): string {
    if (caught instanceof GeminiError) return caught.info.message;
    if (caught instanceof Error) return caught.message;
    return '멘트를 만들지 못했습니다. 잠시 후 다시 시도해 주세요.';
  }

  async function handleGenerateAll() {
    if (event === null) return;
    setAiBusy(true);
    setAiError('');
    try {
      const profile = await getProfile();
      mergeScripts(event.segments, await generateScripts(event, profile, defaultDeps()));
    } catch (caught) {
      setAiError(describeAiError(caught));
    } finally {
      setAiBusy(false);
    }
  }

  async function handleRegenerate(segmentId: string) {
    if (event === null) return;
    setAiBusy(true);
    setAiError('');
    try {
      const profile = await getProfile();
      mergeScripts(event.segments, await regenerateOne(event, segmentId, profile, defaultDeps()));
    } catch (caught) {
      setAiError(describeAiError(caught));
    } finally {
      setAiBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-2xl pb-16">
      {/* 좁은 폰에서는 제목 아래로 버튼이 흐른다. 한 줄로 묶어 두면 긴 행사 제목이
          몇 글자만 남고 잘린다. 버튼들은 한 덩어리로 묶어 따로 흩어지지 않게 한다. */}
      <header className="glass sticky top-0 z-10 space-y-2 border-b border-white/80 p-3 shadow-soft">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Link to="/" className="shrink-0 text-accent">← 홈</Link>
          {/* min-w-40 이 있어야 좁은 화면에서 버튼 덩어리가 아랫줄로 내려간다.
              없으면 버튼이 자리를 먼저 차지하고 제목이 세로로 길게 접힌다. */}
          <h1 className="min-w-40 flex-1 text-lg font-bold">{event.title}</h1>
          <div className="flex shrink-0 items-center gap-2">
            <button className="min-h-11 rounded-full bg-accent font-semibold px-4 text-white"
                    onClick={() => void handleSave()}>
              저장
            </button>
            <ShareButton event={event} />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span data-testid="total-time">예상 {formatDuration(totalSeconds)}</span>
          {blankCount > 0 && (
            <span data-testid="blank-warning" className="rounded-xl bg-warn-soft px-2">
              채워야 할 빈칸 {blankCount}곳
            </span>
          )}
          {saveState === 'saved' && <span className="text-ok">저장했습니다</span>}
          {saveState === 'failed' && (
            <span role="alert" className="text-danger">
              저장하지 못했습니다. 저장을 다시 눌러 주세요.
            </span>
          )}
          {undo !== null && (
            <button className="min-h-11 rounded-xl border border-accent px-3 text-accent"
                    onClick={() => setSegments(undo)}>
              방금 한 일 되돌리기
            </button>
          )}
          <Link to={`/event/${event.id}/print`} className="ml-auto shrink-0 text-accent">인쇄</Link>
          <Link to={`/event/${event.id}/preflight`} className="shrink-0 text-accent">
            점검하러 가기 →
          </Link>
        </div>
      </header>

      <div className="border-b border-line p-3">
        <div className="flex flex-wrap items-center gap-3">
          <button
            className="min-h-11 rounded-full bg-accent font-semibold px-4 text-white disabled:bg-line disabled:text-ink-soft"
            disabled={aiBusy || hasApiKey === false}
            onClick={() => void handleGenerateAll()}
          >
            {aiBusy ? '멘트를 쓰는 중입니다…' : 'AI로 멘트 채우기'}
          </button>
          {event.segments.some((segment) => segment.script.trim() === '') && (
            <button className="min-h-11 rounded-full border border-accent px-4 text-accent"
                    onClick={() => void handleStandard()}>
              빈 순서에 표준 멘트 넣기
            </button>
          )}
          {aiError !== '' && <span className="text-sm text-danger">{aiError}</span>}
        </div>

        {/* 키가 없으면 버튼만 회색이 되어 왜 안 되는지 알 수 없다. 무엇을 하면
            되는지, 그리고 안 해도 되는지를 함께 알려 준다. */}
        {hasApiKey === false && (
          <p data-testid="no-api-key" className="mt-2 text-sm text-ink-soft">
            <Link to="/settings" className="text-accent">설정에서 무료 API 키</Link>를 넣으면
            멘트를 자동으로 써 드립니다. 넣지 않아도 아래에서 직접 쓰고 행사를 진행할 수 있습니다.
          </p>
        )}
      </div>

      <ul className="space-y-2 p-3">
        {event.segments.map((segment) => (
          <SegmentCard
            key={segment.id}
            segment={segment}
            audioDurationSec={assetForSegment(assets, segment)?.durationSec ?? null}
            audioMissing={segment.audioRole !== null && assetForSegment(assets, segment) === null}
            assets={assets}
            library={library}
            onAssetsChanged={() => void reloadAssets()}
            onChange={(patch) => setSegments(updateSegment(event.segments, segment.id, patch))}
            onMove={(delta) => setSegments(moveSegment(event.segments, segment.id, delta))}
            onRemove={() => setSegments(removeSegment(event.segments, segment.id), true)}
            aiBusy={aiBusy}
            onRegenerate={() => void handleRegenerate(segment.id)}
          />
        ))}
      </ul>

      <div className="px-3">
        <button className="rounded-xl border border-line px-3 py-2"
                onClick={() => setShowPalette(!showPalette)}>
          ＋ 순서 추가
        </button>

        {showPalette && (
          <ul className="mt-2 flex flex-wrap gap-2">
            {STANDARD_EXTRA_SEEDS.map((seed) => (
              <li key={seed.name}>
                <button
                  className="rounded-xl border border-accent px-3 py-1 text-accent"
                  onClick={() => {
                    setSegments(insertSegment(event.segments, seed, event.segments.length));
                    setShowPalette(false);
                  }}
                >
                  {seed.name}
                </button>
              </li>
            ))}
            <li>
              <button
                className="rounded-xl border border-line px-3 py-1"
                onClick={() => {
                  setSegments(insertSegment(event.segments, blankSeed(), event.segments.length));
                  setShowPalette(false);
                }}
              >
                직접 입력
              </button>
            </li>
          </ul>
        )}
      </div>
    </main>
  );
}
