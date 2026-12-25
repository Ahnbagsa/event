import type { Segment } from '../../types';

// 씨앗은 순서로 자랄 때 id·order를 받는다. audioSourceId도 그때 정해지므로
// 씨앗 단계에서는 적지 않아도 된다(createEventFromSeeds가 null로 채운다).
export type SegmentSeed = Omit<Segment, 'id' | 'order' | 'audioSourceId'> &
  Partial<Pick<Segment, 'audioSourceId'>>;

function seed(partial: Partial<SegmentSeed> & { name: string; kind: Segment['kind'] }): SegmentSeed {
  return {
    groupLabel: null,
    script: '',
    audioRole: null,
    autoPlay: false,
    fadeOutSec: null,
    timerSec: null,
    manualDurationSec: null,
    note: '',
    ...partial,
  };
}

const nationalRites: SegmentSeed[] = [
  seed({
    name: '국기에 대한 경례',
    kind: 'audio',
    groupLabel: '국민의례',
    audioRole: 'pledge',
    note: '맹세문 낭독. 약식으로 진행할 때는 이 순서만 남깁니다.',
  }),
  seed({
    name: '애국가 제창',
    kind: 'audio',
    groupLabel: '국민의례',
    audioRole: 'anthem',
    note: '보통 1절만 제창합니다.',
  }),
  seed({
    name: '순국선열 및 호국영령에 대한 묵념',
    kind: 'timer',
    groupLabel: '국민의례',
    audioRole: 'silence',
    timerSec: 60,
  }),
];

export const semesterOpeningSeeds: SegmentSeed[] = [
  seed({ name: '개식사', kind: 'speech' }),
  ...nationalRites,
  seed({ name: '학교장 말씀', kind: 'address', manualDurationSec: 180 }),
  seed({ name: '교가 제창', kind: 'audio', audioRole: 'schoolSong' }),
  seed({ name: '폐식사', kind: 'speech' }),
];

export const graduationSeeds: SegmentSeed[] = [
  seed({ name: '졸업생 입장', kind: 'audio', audioRole: 'entrance' }),
  seed({ name: '개식사', kind: 'speech' }),
  ...nationalRites,
  seed({ name: '학사 보고', kind: 'address', manualDurationSec: 120, note: '보통 교감 또는 교무부장' }),
  seed({ name: '졸업장 수여', kind: 'address', manualDurationSec: 600, note: '졸업생 수에 맞춰 시간을 고치세요.' }),
  seed({ name: '상장 수여', kind: 'audio', audioRole: 'award' }),
  seed({ name: '학교장 말씀', kind: 'address', manualDurationSec: 180 }),
  seed({ name: '재학생 송사', kind: 'address', manualDurationSec: 120 }),
  seed({ name: '졸업생 답사', kind: 'address', manualDurationSec: 120 }),
  seed({ name: '졸업식 노래', kind: 'audio', audioRole: 'graduationSong' }),
  seed({ name: '교가 제창', kind: 'audio', audioRole: 'schoolSong' }),
  seed({ name: '폐식사', kind: 'speech' }),
];

export const entranceSeeds: SegmentSeed[] = [
  seed({ name: '신입생 입장', kind: 'audio', audioRole: 'entrance' }),
  seed({ name: '개식사', kind: 'speech' }),
  ...nationalRites,
  seed({ name: '입학 허가 선언', kind: 'address', manualDurationSec: 60 }),
  seed({ name: '학교장 말씀', kind: 'address', manualDurationSec: 180 }),
  seed({ name: '담임 선생님 소개', kind: 'address', manualDurationSec: 120 }),
  seed({ name: '재학생 환영 인사', kind: 'address', manualDurationSec: 120 }),
  seed({ name: '교가 제창', kind: 'audio', audioRole: 'schoolSong' }),
  seed({ name: '폐식사', kind: 'speech' }),
];

// 기본 식순에는 없지만 학교 사정에 따라 넣는 순서들.
// 편집기의 "순서 추가"에서 고를 수 있다.
export const standardExtraSeeds: SegmentSeed[] = [
  seed({ name: '전달 사항', kind: 'address', manualDurationSec: 120, note: '교무·생활·보건' }),
  seed({ name: '내빈 소개', kind: 'speech' }),
  seed({ name: '축사', kind: 'address', manualDurationSec: 180 }),
  seed({ name: '시상', kind: 'audio', audioRole: 'award' }),
  seed({ name: '학생 대표 인사', kind: 'address', manualDurationSec: 120 }),
  seed({ name: '입장', kind: 'audio', audioRole: 'entrance' }),
  seed({ name: '퇴장', kind: 'audio', audioRole: 'exit', fadeOutSec: 3 }),
];

// 팔레트에서 "직접 입력"을 골랐을 때 넣는 빈 순서.
// standardExtraSeeds에 넣지 않는다 — 그것은 실제 식순 이름들의 목록이고,
// 여기에 UI 동작을 섞으면 "새로 만들기"라는 이름의 순서가 식순에 들어간다.
export function blankSeed(): SegmentSeed {
  return seed({ name: '새 순서', kind: 'speech' });
}
