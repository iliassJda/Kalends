import type { CancelGuide } from '@/lib/core/cancel-guides';
import { GuideSteps } from '../../../cancel/guide-steps';

export function CancelGuideSection({
  guide,
  unused,
}: {
  guide: CancelGuide;
  unused: boolean;
}) {
  return (
    <section
      aria-labelledby="cancel-heading"
      className={`rounded-[3px] border p-5 ${
        unused ? 'border-(--st-amber)' : 'border-(--st-rule)'
      }`}
    >
      <h2 id="cancel-heading" className="st-heading text-[26px]">
        How to cancel {guide.name}
      </h2>
      <GuideSteps guide={guide} />
    </section>
  );
}
