import type { AudioRole } from '../types';

export const STANDARD_ROLES: { role: AudioRole; label: string; hint: string }[] = [
  { role: 'pledge', label: '국기에 대한 맹세', hint: '맹세문 낭독 음원' },
  { role: 'anthem', label: '애국가', hint: '보통 1절' },
  { role: 'silence', label: '묵념곡', hint: '순국선열에 대한 묵념' },
  { role: 'schoolSong', label: '교가', hint: '우리 학교 교가' },
  { role: 'entrance', label: '입장곡', hint: '졸업식·입학식 입장' },
  { role: 'exit', label: '퇴장곡', hint: '행사 마무리' },
  { role: 'award', label: '시상 배경음', hint: '시상식 배경' },
  { role: 'graduationSong', label: '졸업식 노래', hint: '졸업식에서 함께 부를 곡' },
];

export function roleLabel(role: AudioRole): string {
  const found = STANDARD_ROLES.find((entry) => entry.role === role);
  if (found !== undefined) return found.label;
  return role.startsWith('custom:') ? role.slice('custom:'.length) : role;
}

// 위에서부터 먼저 맞는 것을 쓴다. '졸업식 노래'가 '졸업생 입장'보다 앞서야 한다.
const ROLE_HINTS: [RegExp, AudioRole][] = [
  [/애국가/, 'anthem'],
  [/국기|맹세/, 'pledge'],
  [/묵념/, 'silence'],
  [/교가/, 'schoolSong'],
  [/졸업식?\s*노래/, 'graduationSong'],
  [/입장/, 'entrance'],
  [/퇴장/, 'exit'],
  [/시상|상장/, 'award'],
];

/** 계획서에서 뽑은 순서는 이름뿐이다. 이름으로 어떤 음원이 필요한지 짐작한다. */
export function guessRole(name: string): AudioRole | null {
  return ROLE_HINTS.find(([pattern]) => pattern.test(name))?.[1] ?? null;
}
