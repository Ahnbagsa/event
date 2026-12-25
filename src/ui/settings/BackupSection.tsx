import { useState } from 'react';
import Button from '../kit/Button';
import { createBackup, restoreBackup } from '../../share/backup';
import { todayLocal } from '../../lib/format';

export default function BackupSection({ onRestored }: { onRestored: () => void }) {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function handleSave() {
    setError('');
    const url = URL.createObjectURL(new Blob([await createBackup()], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `행사박사-백업-${todayLocal()}.json`;
    link.click();
    // 바로 거두면 내려받기가 시작되기 전에 주소가 사라지는 브라우저가 있다.
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setMessage('백업 파일을 내려받았습니다. USB나 클라우드에 옮겨 두세요.');
  }

  async function handleRestore(file: File) {
    setMessage('');
    setError('');
    try {
      const { restored, kept } = await restoreBackup(await file.text());
      onRestored();
      setMessage(
        `행사 ${restored}개를 가져왔습니다.` +
          (kept > 0 ? ` ${kept}개는 이 기기의 내용이 같거나 더 새로워 그대로 두었습니다.` : ''),
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '백업을 가져오지 못했습니다.');
    }
  }

  return (
    <section className="mx-auto max-w-xl space-y-3 p-4">
      <h2 className="text-xl font-bold">백업과 옮기기</h2>
      <p className="text-sm text-ink-soft">
        행사 대본과 학교 프로필을 파일 하나로 보관하거나 다른 컴퓨터로 옮깁니다. 음원과 API 키는
        담기지 않습니다. 파일에 선생님 성함이 들어갈 수 있으니 필요한 분에게만 전해 주세요.
      </p>
      <Button onClick={() => void handleSave()}>백업 파일 내려받기</Button>
      <div>
        <label className="block text-sm font-medium" htmlFor="backupFile">백업 파일 가져오기</label>
        <input
          id="backupFile"
          type="file"
          accept=".json,application/json"
          className="text-sm"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file !== undefined) void handleRestore(file);
          }}
        />
      </div>
      {message !== '' && <p className="text-sm text-ok">{message}</p>}
      {error !== '' && <p role="alert" className="text-sm text-danger">{error}</p>}
    </section>
  );
}
