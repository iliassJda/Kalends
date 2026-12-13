import { ImageResponse } from 'next/og';
import { site } from '@/lib/core/site';

export const alt = `${site.name}: ${site.seoTitle}. ${site.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const ink = '#0a0b0c';
const white = '#f2efe7';
const dim = '#a9a59c';
const yellow = '#ffc20e';
const rule = '#26292c';

// Sample rows, as on the homepage board: illustrative, not user data.
const rows = [
  ['NETFLIX', 'RENEWS', '3 DAYS'],
  ['CAR INSURANCE', 'RENEWS', '11 DAYS'],
  ['PASSPORT', 'EXPIRES', '41 DAYS'],
] as const;

export default function OpengraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        background: ink,
        color: white,
        padding: '64px 72px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'baseline', fontSize: 88 }}>
        <span style={{ fontWeight: 800, letterSpacing: '-0.02em' }}>
          {site.name}
        </span>
        <span style={{ color: yellow, fontWeight: 800 }}>.</span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {rows.map(([name, what, when]) => (
          <div
            key={name}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              borderTop: `2px solid ${rule}`,
              padding: '18px 0',
              fontSize: 34,
              letterSpacing: '0.04em',
            }}
          >
            <span>{name}</span>
            <span style={{ display: 'flex', gap: 40 }}>
              <span style={{ color: dim }}>{what}</span>
              <span style={{ color: yellow, width: 190, textAlign: 'right' }}>
                {when}
              </span>
            </span>
          </div>
        ))}
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'baseline',
          fontSize: 30,
        }}
      >
        <span>{site.tagline}</span>
        <span style={{ color: dim }}>kalends.me</span>
      </div>
    </div>,
    size,
  );
}
