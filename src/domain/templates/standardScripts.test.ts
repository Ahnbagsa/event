import { describe, it, expect } from 'vitest';
import { TEMPLATES, createEventFromTemplate } from './index';
import { withStandardScripts } from './standardScripts';
import { countBlanks } from '../blanks';
import type { SchoolProfile } from '../../types';

const init = {
  title: '졸업식', date: '2027-01-08', place: '강당',
  mode: 'inPerson' as const, audience: 'all' as const, tone: 'formal' as const, targetMinutes: null,
};
const profile: SchoolProfile = {
  id: 'singleton', schoolName: '한빛초등학교', principal: { title: '교장', name: '김한빛' },
  vicePrincipal: null, foundedDate: null, updatedAt: 1,
};

describe('withStandardScripts', () => {
  it.each(TEMPLATES.filter((t) => t.seeds.length > 0).map((t) => t.id))(
    '%s 템플릿은 프로필이 있으면 빈 멘트도 빈칸도 남지 않는다',
    (id) => {
      const event = withStandardScripts(createEventFromTemplate(id, init), profile);
      expect(event.segments.filter((s) => s.script === '').map((s) => s.name)).toEqual([]);
      expect(countBlanks(event)).toBe(0);
    },
  );

  it('프로필이 없으면 빈칸 표시를 남겨 점검이 잡아내게 한다', () => {
    const event = withStandardScripts(createEventFromTemplate('graduation', init), null);
    expect(event.segments[1].script).toContain('{{학교명}}');
  });

  it('이미 쓴 멘트는 건드리지 않는다', () => {
    const event = createEventFromTemplate('graduation', init);
    event.segments[1].script = '직접 쓴 개식사';
    expect(withStandardScripts(event, profile).segments[1].script).toBe('직접 쓴 개식사');
  });

  it('제목의 받침에 맞춰 을·를을 고른다', () => {
    const say = (title: string) =>
      withStandardScripts(createEventFromTemplate('semester-opening', { ...init, title }), profile)
        .segments[0].script;
    expect(say('졸업식')).toContain('졸업식을');
    expect(say('어린이날 행사')).toContain('행사를');
  });

  it('경례만 하는 약식이면 다음 순서에서 자리에 앉힌다', () => {
    const event = createEventFromTemplate('semester-opening', init);
    event.segments = event.segments.filter((s) => !/애국가|묵념/.test(s.name));
    expect(withStandardScripts(event, profile).segments[2].script).toMatch(/^바로\. 모두 자리에 앉아/);
  });
});
