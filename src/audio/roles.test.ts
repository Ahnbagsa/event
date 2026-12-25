import { describe, it, expect } from 'vitest';
import { guessRole } from './roles';

describe('guessRole', () => {
  it.each([
    ['애국가 제창', 'anthem'], ['국기에 대한 경례', 'pledge'], ['묵념', 'silence'],
    ['교가 제창', 'schoolSong'], ['졸업식 노래', 'graduationSong'], ['졸업생 입장', 'entrance'],
    ['상장 수여', 'award'], ['학교장 말씀', null],
  ])('%s → %s', (name, role) => expect(guessRole(name)).toBe(role));
});
