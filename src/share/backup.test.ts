import { describe, it, expect, beforeEach } from 'vitest';
import { clearDb } from '../db/testUtils';
import { getEvent, listEvents, putEvent } from '../db/eventRepo';
import { getSettings, saveSettings } from '../db/settingsRepo';
import { createEventFromTemplate } from '../domain/templates';
import { createBackup, restoreBackup } from './backup';

const init = {
  title: '개학식', date: '2026-08-18', place: '강당',
  mode: 'inPerson' as const, audience: 'all' as const, tone: 'formal' as const, targetMinutes: null,
};

describe('백업', () => {
  beforeEach(clearDb);

  it('내보낸 행사를 빈 기기에서 그대로 되살린다', async () => {
    const event = createEventFromTemplate('semester-opening', init);
    await putEvent(event);
    const file = await createBackup();
    await clearDb();

    expect(await restoreBackup(file)).toEqual({ restored: 1, kept: 0 });
    expect(await getEvent(event.id)).toEqual(event);
  });

  it('이 기기에서 더 나중에 고친 행사를 옛 백업으로 덮지 않는다', async () => {
    const event = createEventFromTemplate('semester-opening', init);
    await putEvent(event);
    const file = await createBackup();
    await putEvent({ ...event, title: '고친 제목', updatedAt: event.updatedAt + 1 });

    expect(await restoreBackup(file)).toEqual({ restored: 0, kept: 1 });
    expect((await getEvent(event.id))?.title).toBe('고친 제목');
  });

  it('API 키를 담지 않는다', async () => {
    await saveSettings({ ...(await getSettings()), geminiApiKey: 'AIza-비밀' });
    expect(await createBackup()).not.toContain('AIza');
  });

  it('다른 파일은 거절하고, 멘트가 빠진 순서는 채워 넣는다', async () => {
    await expect(restoreBackup('{"a":1}')).rejects.toThrow('백업 파일이 아니거나');
    await expect(restoreBackup('엉뚱한 글')).rejects.toThrow('백업 파일이 아니거나');
    await restoreBackup(JSON.stringify({
      format: 'haengsa-baksa-backup',
      events: [{ id: 'e', title: '망가진 행사', segments: [{ name: '개식사' }, null] }, 3],
    }));
    expect((await listEvents())[0].segments).toMatchObject([{ name: '개식사', script: '' }]);
  });
});
