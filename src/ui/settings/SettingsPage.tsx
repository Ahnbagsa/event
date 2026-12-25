import { useState } from 'react';
import PageHeader from '../kit/PageHeader';
import ProfileForm from './ProfileForm';
import AudioDrawer from './AudioDrawer';
import StorageNotice from './StorageNotice';
import BackupSection from './BackupSection';
import ApiKeyForm from './ApiKeyForm';

export default function SettingsPage() {
  // 백업에서 학교 프로필이 들어오면 입력칸을 다시 읽는다. 빈칸인 채로 저장하면 덮어쓴다.
  const [restores, setRestores] = useState(0);

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="설정" backTo="/" backLabel="← 홈" />
      <ProfileForm key={restores} />
      <StorageNotice />
      <AudioDrawer />
      <ApiKeyForm />
      <BackupSection onRestored={() => setRestores((count) => count + 1)} />
    </div>
  );
}
