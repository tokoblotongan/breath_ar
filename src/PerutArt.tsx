import './perut.css';

const bulat = (kiri: boolean) => (
  <>
    <circle cx={kiri ? 184 : 196} cy="164" r="3" />
    <circle cx={kiri ? 178 : 202} cy="169" r="5" />
    <circle cx={kiri ? 169 : 211} cy="175" r="7" opacity="0.6" />
  </>
);

/** Ilustrasi Napas Perut: duduk bersila, tampak depan. */
export default function PerutArt({ running }: { running: boolean }) {
  return (
    <svg className={'perut-art' + (running ? '' : ' diam')} viewBox="50 90 280 310" aria-hidden="true">
      <ellipse cx="190" cy="380" rx="138" ry="14" fill="#cfe5e1" />
      <path d="M190 326C140 328 70 340 66 362C70 384 140 378 190 372C240 378 310 384 314 362C310 340 240 328 190 326Z" fill="#3f4f7a" />
      <path d="M106 372C140 348 200 348 232 374C200 388 130 388 106 372Z" fill="#54669a" />
      <path d="M274 372C250 352 206 350 172 374C200 386 250 386 274 372Z" fill="#4a5b8c" />
      <path d="M146 200C160 190 220 190 234 200C244 230 226 270 228 300C230 320 236 332 240 344C210 354 170 354 140 344C144 332 150 320 152 300C154 270 136 230 146 200Z" fill="#7383ad" />
      <rect x="179" y="172" width="22" height="22" fill="#a9b6d6" />
      <path d="M148 204C128 232 130 272 118 292L94 346M232 204C252 232 250 272 262 292L286 346" fill="none" stroke="#5a6a94" strokeWidth="17" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="92" cy="352" r="11" fill="#a9b6d6" />
      <circle cx="288" cy="352" r="11" fill="#a9b6d6" />
      <circle cx="190" cy="145" r="34" fill="#a9b6d6" />
      <path d="M155 146C148 98 232 98 225 146C218 128 204 120 190 124C174 120 162 130 155 146Z" fill="#2f3a5c" />
      <path d="M171 143q6 4 12 0M197 143q6 4 12 0M190 147v12M184 160q6 3 12 0M182 170q8 3 16 0" fill="none" stroke="#2f3a5c" strokeWidth="2" strokeLinecap="round" />
      <ellipse className="g" cx="190" cy="305" rx="30" ry="28" fill="#ffd577" opacity="0.4" style={{ transformOrigin: '190px 305px', animationName: 'pa-perut' }} />
      <rect className="g warna" x="186" y="208" width="8" height="70" rx="4" fill="#5cc0ff" style={{ transformOrigin: '190px 208px', animationName: 'pa-batang, pa-warna' }} />
      <path className="g warna" d="M176 274L190 296L204 274Z" fill="#5cc0ff" style={{ animationName: 'pa-ujung, pa-warna' }} />
      <circle cx="190" cy="305" r="5" fill="#2f3a5c" />
      <circle className="g" cx="190" cy="305" r="16" fill="none" stroke="#f0a830" strokeWidth="3" opacity="0" style={{ transformOrigin: '190px 305px', animationName: 'pa-cincin' }} />
      <g fill="#3fa7e0">
        <g className="g" opacity="0" style={{ animationName: 'pa-masuk-kiri' }}>{bulat(true)}</g>
        <g className="g" opacity="0" style={{ animationName: 'pa-masuk-kanan' }}>{bulat(false)}</g>
        <g className="g" opacity="0" style={{ animationName: 'pa-keluar-kiri' }}>{bulat(true)}</g>
        <g className="g" opacity="0" style={{ animationName: 'pa-keluar-kanan' }}>{bulat(false)}</g>
      </g>
    </svg>
  );
}
