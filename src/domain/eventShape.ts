import { newId } from '../lib/id';
import type { AudioRole, EventCeremony, Segment, SegmentKind } from '../types';

function text(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function oneOf<T extends string>(list: readonly T[], value: unknown, fallback: T): T {
  return list.includes(value as T) ? (value as T) : fallback;
}

function numberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function textOrNull(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null;
}

const KINDS: readonly SegmentKind[] = ['speech', 'audio', 'timer', 'address'];

/**
 * 링크나 백업 파일처럼 밖에서 들어온 값을 행사로 바꾼다. 행사가 아니면 null.
 *
 * 멘트가 빠진 순서 하나가 그대로 저장되면 홈 화면이 시간을 계산하다 멈춰
 * 다른 행사까지 열 수 없게 된다. 들어오는 문에서 모자란 칸을 채운다.
 */
export function toEvent(raw: unknown): EventCeremony | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const source = raw as Record<string, unknown>;
  if (typeof source.id !== 'string' || typeof source.title !== 'string') return null;
  if (!Array.isArray(source.segments)) return null;

  const segments: Segment[] = [];
  const seen = new Set<string>(['']);
  for (const entry of source.segments) {
    if (typeof entry !== 'object' || entry === null) continue;
    const row = entry as Record<string, unknown>;
    if (typeof row.name !== 'string') continue;
    // 번호가 없거나 겹치면 한 순서를 고칠 때 다른 순서까지 바뀐다.
    const given = text(row.id);
    const id = seen.has(given) ? newId('seg') : given;
    seen.add(id);
    segments.push({
      id,
      order: segments.length,
      name: row.name,
      groupLabel: textOrNull(row.groupLabel),
      kind: oneOf(KINDS, row.kind, 'speech'),
      script: text(row.script),
      audioRole: textOrNull(row.audioRole) as AudioRole | null,
      audioSourceId: textOrNull(row.audioSourceId),
      autoPlay: row.autoPlay === true,
      fadeOutSec: numberOrNull(row.fadeOutSec),
      timerSec: numberOrNull(row.timerSec),
      manualDurationSec: numberOrNull(row.manualDurationSec),
      note: text(row.note),
    });
  }

  return {
    id: source.id,
    title: source.title,
    templateId: text(source.templateId, 'custom'),
    date: text(source.date),
    place: text(source.place),
    mode: oneOf(['inPerson', 'broadcast'] as const, source.mode, 'inPerson'),
    audience: oneOf(['lower', 'upper', 'all', 'withParents'] as const, source.audience, 'all'),
    tone: oneOf(['formal', 'warm', 'concise'] as const, source.tone, 'formal'),
    targetMinutes: numberOrNull(source.targetMinutes),
    segments,
    createdAt: numberOrNull(source.createdAt) ?? 0,
    updatedAt: numberOrNull(source.updatedAt) ?? 0,
  };
}
