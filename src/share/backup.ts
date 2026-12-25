import { listEvents, putEvent } from '../db/eventRepo';
import { getProfile, saveProfile } from '../db/profileRepo';
import { toEvent } from '../domain/eventShape';
import type { EventCeremony, SchoolProfile } from '../types';

const FORMAT = 'haengsa-baksa-backup';
const FAILURE = '행사박사 백업 파일이 아니거나 파일이 손상되었습니다.';

/** 행사와 학교 프로필만 담는다. API 키는 남에게 건넬 수 있는 파일에 넣지 않는다. */
export async function createBackup(): Promise<string> {
  const [events, profile] = await Promise.all([listEvents(), getProfile()]);
  return JSON.stringify({ format: FORMAT, version: 1, events, profile });
}

function toProfile(raw: unknown): SchoolProfile | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const source = raw as Record<string, unknown>;
  const person = (value: unknown) => {
    const { title, name } = (value ?? {}) as Record<string, unknown>;
    return typeof title === 'string' && typeof name === 'string' ? { title, name } : null;
  };
  const principal = person(source.principal);
  if (typeof source.schoolName !== 'string' || principal === null) return null;
  return {
    id: 'singleton',
    schoolName: source.schoolName,
    principal,
    vicePrincipal: person(source.vicePrincipal),
    foundedDate: typeof source.foundedDate === 'string' ? source.foundedDate : null,
    updatedAt: Date.now(),
  };
}

/**
 * 백업을 이 기기에 더한다. 지우는 것은 없다.
 * 같은 행사가 이미 있으면 더 나중에 고친 쪽을 남기고, 학교 프로필은 비어 있을 때만 채운다.
 */
export async function restoreBackup(text: string): Promise<{ restored: number; kept: number }> {
  let raw: { format?: unknown; events?: unknown; profile?: unknown } | null;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error(FAILURE);
  }
  if (raw?.format !== FORMAT || !Array.isArray(raw.events)) throw new Error(FAILURE);

  const incoming = raw.events.map(toEvent).filter((event): event is EventCeremony => event !== null);
  const mine = new Map((await listEvents()).map((event) => [event.id, event.updatedAt]));
  let restored = 0;
  for (const event of incoming) {
    if ((mine.get(event.id) ?? -1) >= event.updatedAt) continue;
    await putEvent(event);
    mine.set(event.id, event.updatedAt);
    restored += 1;
  }

  const profile = toProfile(raw.profile);
  if (profile !== null && (await getProfile()) === null) await saveProfile(profile);
  return { restored, kept: incoming.length - restored };
}
