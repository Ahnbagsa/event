import { Link } from 'react-router-dom';

/** 지운 행사의 주소를 다시 열었을 때. 없으면 '불러오는 중'에서 영영 멈춘다. */
export default function EventMissing() {
  return (
    <main className="mx-auto max-w-xl p-6">
      <p>이 기기에서 그 행사를 찾을 수 없습니다. 지웠거나 다른 기기에서 만든 행사입니다.</p>
      <Link to="/" className="mt-3 inline-block text-accent">← 홈으로</Link>
    </main>
  );
}
