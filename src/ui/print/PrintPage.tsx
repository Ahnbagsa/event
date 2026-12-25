import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Button from '../kit/Button';
import EventMissing from '../kit/EventMissing';
import { getEvent } from '../../db/eventRepo';
import { listAudio } from '../../db/audioRepo';
import { assetForSegment } from '../../audio/audioSource';
import { roleLabel } from '../../audio/roles';
import { estimateSegmentSeconds, estimateTotalSeconds } from '../../domain/timeEstimator';
import { formatDuration } from '../../lib/format';
import type { AudioAsset, EventCeremony } from '../../types';

/** 종이 대본. 결재를 받거나, 기기가 멈췄을 때 그대로 읽고 진행하기 위한 것이다. */
export default function PrintPage() {
  const { eventId = '' } = useParams();
  const [event, setEvent] = useState<EventCeremony | null>(null);
  const [assets, setAssets] = useState<AudioAsset[]>([]);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    void (async () => {
      const [loadedEvent, loadedAssets] = await Promise.all([getEvent(eventId), listAudio()]);
      setEvent(loadedEvent);
      setAssets(loadedAssets);
      setMissing(loadedEvent === null);
    })();
  }, [eventId]);

  if (missing) return <EventMissing />;
  if (event === null) return <main className="p-8">행사를 불러오는 중입니다…</main>;

  return (
    <main className="mx-auto max-w-3xl bg-white p-6 text-black print:max-w-none print:p-0">
      <div className="mb-6 flex items-center gap-3 print:hidden">
        <Link to={`/event/${event.id}/edit`} className="mr-auto text-accent">← 편집</Link>
        <Button variant="primary" onClick={() => window.print()}>인쇄하기</Button>
      </div>

      <h1 className="text-center text-2xl font-bold">{event.title} 사회 대본</h1>
      <p className="mt-1 mb-4 text-center text-sm">
        {[event.date, event.place, `예상 ${formatDuration(estimateTotalSeconds(event.segments, assets))}`]
          .filter((part) => part !== '')
          .join(' · ')}
      </p>

      <table className="w-full border-collapse text-base">
        <thead className="text-sm">
          <tr>
            <th className="w-10 border border-black p-2">순</th>
            <th className="w-1/4 border border-black p-2">순서</th>
            <th className="border border-black p-2">사회자 멘트</th>
          </tr>
        </thead>
        <tbody>
          {event.segments.map((segment, index) => {
            const asset = assetForSegment(assets, segment);
            return (
              <tr key={segment.id} className="break-inside-avoid align-top">
                <td className="border border-black p-2 text-center">{index + 1}</td>
                <td className="border border-black p-2">
                  <p className="font-bold">{segment.name}</p>
                  <p className="text-xs">
                    {formatDuration(estimateSegmentSeconds(segment, asset?.durationSec ?? null))}
                  </p>
                  {segment.audioRole !== null && (
                    <p className="text-xs">
                      음원: {roleLabel(segment.audioRole)}
                      {asset !== null && asset.label !== roleLabel(segment.audioRole) && ` (${asset.label})`}
                    </p>
                  )}
                </td>
                <td className="border border-black p-2">
                  <p className="whitespace-pre-wrap">{segment.script}</p>
                  {segment.note !== '' && <p className="mt-1 text-xs">※ {segment.note}</p>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </main>
  );
}
