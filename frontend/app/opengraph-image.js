import { ImageResponse } from 'next/og';

export const alt = 'Foundry: AI startup idea validator';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', background: '#0A0E15', color: '#EDF1F7', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: 80 }}>
        <div style={{ display: 'flex', alignItems: 'center', fontSize: 38, fontWeight: 800 }}>
          <div style={{ width: 30, height: 30, background: '#FF6B35', borderRadius: 7, transform: 'rotate(45deg)', marginRight: 18 }} />
          Foundry
        </div>
        <div style={{ fontSize: 76, fontWeight: 800, lineHeight: 1.05, marginTop: 36, display: 'flex', flexWrap: 'wrap' }}>
          <span>Stress-test your startup idea</span>
          <span style={{ color: '#FF6B35', marginLeft: 18 }}>before you build it.</span>
        </div>
        <div style={{ fontSize: 30, color: '#8D9AAE', marginTop: 34 }}>Five AI agents. Market research, 2,000 simulations, brand, prototype, investor critique.</div>
      </div>
    ),
    size
  );
}
