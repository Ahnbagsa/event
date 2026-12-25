import type { EventCeremony, SchoolProfile, Segment } from '../../types';

/** 마지막 글자에 받침이 있으면 '을', 없으면 '를'. 한글이 아니면 '을(를)'. */
function withObjectParticle(word: string): string {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  if (!(code >= 0 && code < 11172)) return `${word}을(를)`;
  return word + (code % 28 === 0 ? '를' : '을');
}

type Names = { title: string; opening: string; principal: string };

// 이름으로 고른다. 위에서부터 먼저 맞는 것을 쓴다.
const SCRIPTS: [RegExp, (names: Names, event: EventCeremony) => string][] = [
  [/^개식/, ({ opening }, event) =>
    `지금부터 ${withObjectParticle(opening)} 시작하겠습니다.\n` +
    (event.mode === 'broadcast'
      ? '각 교실에서는 바른 자세로 화면을 봐 주시기 바랍니다.'
      : '모두 바른 자세로 앞을 봐 주시기 바랍니다.')],
  [/^폐식/, ({ title }) => `이상으로 ${withObjectParticle(title)} 모두 마치겠습니다.\n감사합니다.`],
  [/국기에 대한/, (_, event) =>
    '먼저 국민의례가 있겠습니다.\n' +
    (event.mode === 'broadcast'
      ? '각 교실에서는 모두 자리에서 일어나 교실의 국기를 향해 서 주시기 바랍니다.'
      : '모두 자리에서 일어나 국기를 향해 서 주시기 바랍니다.') +
    '\n국기에 대하여 경례.'],
  [/애국가/, () => '이어서 애국가를 제창하겠습니다.'],
  [/묵념/, () => '이어서 순국선열과 호국영령에 대한 묵념이 있겠습니다.\n일동 묵념.'],
  [/교가/, () => '다음은 교가를 제창하겠습니다.\n모두 자리에서 일어나 주시기 바랍니다.'],
  [/^졸업식 노래/, () => '다음은 졸업식 노래를 함께 부르겠습니다.'],
  [/^학교장 말씀/, ({ principal }) => `다음은 ${principal}의 말씀이 있겠습니다.`],
  [/^입학 허가/, ({ principal }) => `다음은 ${principal}의 입학 허가 선언이 있겠습니다.`],
  [/^졸업생 입장/, () => '졸업생이 입장하겠습니다.\n큰 박수로 맞이해 주시기 바랍니다.'],
  [/^신입생 입장/, () => '신입생이 입장하겠습니다.\n큰 박수로 맞이해 주시기 바랍니다.'],
  [/^입장/, () => '곧 입장이 있겠습니다.\n큰 박수로 맞이해 주시기 바랍니다.'],
  [/^퇴장/, () => '이제 퇴장이 있겠습니다.\n큰 박수를 보내 주시기 바랍니다.'],
  [/^학사 보고/, () => '다음은 학사 보고가 있겠습니다.'],
  [/^졸업장 수여/, () => '다음은 졸업장 수여가 있겠습니다.\n이름을 부르면 앞으로 나와 주시기 바랍니다.'],
  [/^(시상|상장 수여)/, () => '다음은 상장 수여가 있겠습니다.\n이름을 부르면 앞으로 나와 주시기 바랍니다.'],
  [/^재학생 송사/, () => '다음은 재학생 대표의 송사가 있겠습니다.'],
  [/^졸업생 답사/, () => '다음은 졸업생 대표의 답사가 있겠습니다.'],
  [/^담임/, () => '다음은 담임 선생님을 소개하겠습니다.'],
  [/^재학생 환영/, () => '다음은 재학생 대표의 환영 인사가 있겠습니다.'],
  [/^학생 대표 인사/, () => '다음은 학생 대표의 인사가 있겠습니다.'],
  [/^전달 사항/, () => '다음은 전달 사항을 안내해 드리겠습니다.'],
  [/^내빈 소개/, () => '다음은 오늘 함께해 주신 내빈을 소개하겠습니다.\n{{내빈 직함과 성함}}'],
  [/^축사/, () => '다음은 {{축사하실 분}}의 축사가 있겠습니다.'],
];

/** 앞 순서의 동작을 풀어 주는 말. 경례와 묵념은 '바로'가 있어야 끝난다. */
function release(previous: Segment | undefined, current: Segment): string {
  if (previous === undefined) return '';
  // 약식으로 경례만 하고 넘어가면 선 채로 남는다. 국민의례가 이어질 때만 세워 둔다.
  const standing = /애국가|묵념/.test(current.name);
  if (/국기에 대한/.test(previous.name) && standing) return '바로.\n';
  if (/국기에 대한|묵념/.test(previous.name)) return '바로. 모두 자리에 앉아 주시기 바랍니다.\n';
  return '';
}

/**
 * 멘트가 빈 순서에만 표준 멘트를 채운다. 이미 쓴 멘트는 건드리지 않는다.
 * 모르는 값은 {{교장 성함}}처럼 남겨 점검 화면이 잡아내게 한다.
 */
export function withStandardScripts(
  event: EventCeremony,
  profile: SchoolProfile | null,
): EventCeremony {
  const school = profile?.schoolName.trim() || '{{학교명}}';
  const principalName = profile?.principal.name.trim() || '{{교장 성함}}';
  const names: Names = {
    title: event.title,
    opening: event.title.includes(school) ? event.title : `${school} ${event.title}`,
    principal: `${profile?.principal.title.trim() || '교장'} ${principalName} 선생님`,
  };

  return {
    ...event,
    segments: event.segments.map((segment, index) => {
      if (segment.script.trim() !== '') return segment;
      const write = SCRIPTS.find(([pattern]) => pattern.test(segment.name))?.[1];
      if (write === undefined) return segment;
      return { ...segment, script: release(event.segments[index - 1], segment) + write(names, event) };
    }),
  };
}
