import { memo } from 'react';
import { CHASSIS_SPECS } from '../game/constants';
import { ChassisId, BusUpgrades } from '../game/types';

interface BusSchematicSvgProps {
  chassisId: ChassisId;
  liveryColor: string;
  liveryStripe: string;
  hullNumber: string;
  upgrades: BusUpgrades;
  highlightPart?: 'engine' | 'fuelTank' | 'suspension' | null;
}

export const BusSchematicSvg = memo(function BusSchematicSvg({
  chassisId,
  liveryColor,
  liveryStripe,
  hullNumber,
  upgrades,
  highlightPart = null,
}: BusSchematicSvgProps) {
  const spec = CHASSIS_SPECS[chassisId];
  const isDouble = Boolean(spec.isDoubleDeck);
  const isShd = !isDouble && spec.tier === 'eksekutif';
  const isHdd = !isDouble && spec.tier === 'menengah';

  const bodyTopY = isDouble ? 34 : isShd ? 48 : isHdd ? 56 : 66;
  const bodyBottomY = 148;
  const bodyHeight = bodyBottomY - bodyTopY;
  const wheelY = 152;
  const tankWidth = 38 + upgrades.fuelTank * 15; // expands visually with level 1..5
  const engineBoxWidth = 34 + upgrades.engine * 6;
  const hasAirBag = upgrades.suspension >= 3;
  const hasActiveDamper = upgrades.suspension >= 4;
  const tripleAxle = isDouble || chassisId.includes('tronton') || chassisId.includes('2445');

  const engineStroke = highlightPart === 'engine' ? '#0369A1' : '#334155';
  const tankStroke = highlightPart === 'fuelTank' ? '#0369A1' : '#334155';
  const suspStroke = highlightPart === 'suspension' ? '#0369A1' : '#334155';

  return (
    <div className="relative w-full bg-[#F8FAFC] border border-slate-200 rounded-lg overflow-hidden">
      <svg
        viewBox="0 0 560 205"
        className="w-full h-auto block select-none"
        role="img"
        aria-label={`Skema teknis bus ${hullNumber}`}
      >
        {/* Garis grid halus ala bengkel desain */}
        <defs>
          <pattern id="workshop-grid" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#E2E8F0" strokeWidth="0.6" />
          </pattern>
        </defs>
        <rect x="0" y="0" width="560" height="205" fill="url(#workshop-grid)" />

        {/* Lantai aspal bengkel */}
        <line x1="24" y1="170" x2="536" y2="170" stroke="#94A3B8" strokeWidth="1.5" />

        {/* Bayangan bawah bus */}
        <ellipse cx="280" cy="171" rx="220" ry="4" fill="#CBD5E1" opacity="0.7" />

        {/* Unit AC Atap */}
        <rect
          x="210"
          y={bodyTopY - 8}
          width="115"
          height="9"
          rx="4"
          fill="#E2E8F0"
          stroke="#94A3B8"
          strokeWidth="1"
        />

        {/* Bodi Utama Bus */}
        <path
          d={`
            M 62 ${bodyBottomY}
            L 62 ${bodyTopY + 12}
            Q 62 ${bodyTopY} 76 ${bodyTopY}
            L 468 ${bodyTopY}
            Q 488 ${bodyTopY} 495 ${bodyTopY + 20}
            L 500 ${bodyBottomY - 10}
            Q 500 ${bodyBottomY} 488 ${bodyBottomY}
            Z
          `}
          fill="#FFFFFF"
          stroke="#475569"
          strokeWidth="1.5"
        />

        {/* Bagian Warna Livery Bawah */}
        <path
          d={`
            M 62 ${bodyBottomY - 34}
            L 499 ${bodyBottomY - 34}
            L 500 ${bodyBottomY - 10}
            Q 500 ${bodyBottomY} 488 ${bodyBottomY}
            L 62 ${bodyBottomY}
            Z
          `}
          fill={liveryColor}
        />

        {/* Garis Aksen Livery Dinamis */}
        <path
          d={`
            M 62 ${bodyBottomY - 40}
            L 498 ${bodyBottomY - 40}
            L 499 ${bodyBottomY - 30}
            L 140 ${bodyBottomY - 30}
            L 106 ${bodyBottomY - 16}
            L 62 ${bodyBottomY - 16}
            Z
          `}
          fill={liveryStripe}
          opacity="0.95"
        />

        {/* Kaca Jendela Atas */}
        <rect
          x="74"
          y={bodyTopY + 10}
          width={isDouble ? 392 : 386}
          height={isDouble ? 34 : Math.min(44, bodyHeight * 0.42)}
          rx="4"
          fill="#1E293B"
          opacity="0.88"
        />

        {/* Pilar Kaca */}
        {[148, 224, 300, 376, 444].map((px) => (
          <line
            key={px}
            x1={px}
            y1={bodyTopY + 9}
            x2={px}
            y2={bodyTopY + 10 + (isDouble ? 34 : Math.min(44, bodyHeight * 0.42))}
            stroke="#FFFFFF"
            strokeWidth="2.5"
          />
        ))}

        {/* Kaca Dek Bawah khusus Double Decker */}
        {isDouble && (
          <>
            <rect
              x="164"
              y={bodyTopY + 54}
              width="254"
              height="24"
              rx="3"
              fill="#1E293B"
              opacity="0.86"
            />
            {[232, 298, 362].map((px) => (
              <line
                key={`ld-${px}`}
                x1={px}
                y1={bodyTopY + 53}
                x2={px}
                y2={bodyTopY + 79}
                stroke="#FFFFFF"
                strokeWidth="2"
              />
            ))}
          </>
        )}

        {/* Kaca Depan (kanan) */}
        <path
          d={`
            M 468 ${bodyTopY + 12}
            L 485 ${bodyTopY + 14}
            L 495 ${bodyBottomY - 46}
            L 468 ${bodyBottomY - 46}
            Z
          `}
          fill="#0F172A"
          opacity="0.86"
        />

        {/* Nomor Lambung */}
        <rect x="74" y={bodyBottomY - 29} width="64" height="20" rx="3" fill="#FFFFFF" opacity="0.94" />
        <text
          x="106"
          y={bodyBottomY - 15}
          textAnchor="middle"
          fontSize="11"
          fontWeight="700"
          fill="#0F172A"
          fontFamily="IBM Plex Mono, monospace"
        >
          {hullNumber}
        </text>

        {/* Lampu Depan & Belakang */}
        <rect x="492" y={bodyBottomY - 22} width="8" height="8" rx="2" fill="#FEF08A" stroke="#CA8A04" strokeWidth="0.6" />
        <rect x="61" y={bodyBottomY - 24} width="5" height="14" rx="1" fill="#DC2626" />

        {/* === SUBSISTEM 1: KOMPARTEMEN MESIN (Belakang Kiri) === */}
        <g opacity={highlightPart && highlightPart !== 'engine' ? 0.35 : 1}>
          <rect
            x="66"
            y={bodyBottomY - 30}
            width={engineBoxWidth}
            height="24"
            rx="2"
            fill={highlightPart === 'engine' ? '#E0F2FE' : '#F8FAFC'}
            stroke={engineStroke}
            strokeWidth={highlightPart === 'engine' ? 2 : 1.1}
            strokeDasharray={highlightPart === 'engine' ? '0' : '2 2'}
          />
          {/* Kisi-kisi pendingin mesin */}
          {[0, 1, 2, 3].map((i) => (
            <line
              key={`eng-l-${i}`}
              x1="71"
              y1={bodyBottomY - 25 + i * 5}
              x2={66 + engineBoxWidth - 6}
              y2={bodyBottomY - 25 + i * 5}
              stroke={highlightPart === 'engine' ? '#0369A1' : '#64748B'}
              strokeWidth="1.2"
            />
          ))}
          {upgrades.engine >= 3 && (
            <circle cx={66 + engineBoxWidth - 10} cy={bodyBottomY - 18} r="4" fill="#0284C7" opacity="0.85" />
          )}
          <line x1={66 + engineBoxWidth / 2} y1={bodyBottomY - 30} x2="96" y2="22" stroke={engineStroke} strokeWidth="0.8" strokeDasharray="2 2" opacity="0.6" />
          <text x="96" y="16" textAnchor="middle" fontSize="9.5" fontWeight="600" fill={engineStroke} fontFamily="Plus Jakarta Sans, sans-serif">
            Mesin Lv.{upgrades.engine}
          </text>
        </g>

        {/* === SUBSISTEM 2: TANGKI BBM (Tengah Bawah) === */}
        <g opacity={highlightPart && highlightPart !== 'fuelTank' ? 0.35 : 1}>
          <rect
            x={290 - tankWidth / 2}
            y={bodyBottomY - 24}
            width={tankWidth}
            height="19"
            rx="3"
            fill={highlightPart === 'fuelTank' ? '#E0F2FE' : '#F1F5F9'}
            stroke={tankStroke}
            strokeWidth={highlightPart === 'fuelTank' ? 2 : 1.1}
          />
          {/* Tangki tambahan bila level >= 3 */}
          {upgrades.fuelTank >= 3 && (
            <line
              x1={290}
              y1={bodyBottomY - 24}
              x2={290}
              y2={bodyBottomY - 5}
              stroke={tankStroke}
              strokeWidth="1"
            />
          )}
          <text
            x="290"
            y={bodyBottomY - 11}
            textAnchor="middle"
            fontSize="8.5"
            fontWeight="600"
            fill={highlightPart === 'fuelTank' ? '#0369A1' : '#334155'}
            fontFamily="IBM Plex Mono, monospace"
          >
            BBM L{upgrades.fuelTank}
          </text>
          <line x1="290" y1={bodyBottomY - 5} x2="290" y2="184" stroke={tankStroke} strokeWidth="0.8" strokeDasharray="2 2" opacity="0.6" />
          <text x="290" y="196" textAnchor="middle" fontSize="9.5" fontWeight="600" fill={tankStroke} fontFamily="Plus Jakarta Sans, sans-serif">
            Tangki BBM Lv.{upgrades.fuelTank}
          </text>
        </g>

        {/* === SUBSISTEM 3: SUSPENSI & KAKI-KAKI === */}
        <g opacity={highlightPart && highlightPart !== 'suspension' ? 0.35 : 1}>
          {(tripleAxle ? [150, 198, 412] : [166, 412]).map((wx) => (
            <g key={`wheel-${wx}`}>
              {/* Balon Air Suspension / Per */}
              {hasAirBag ? (
                <rect
                  x={wx - 11}
                  y={wheelY - 27}
                  width="22"
                  height="10"
                  rx="4"
                  fill={highlightPart === 'suspension' ? '#0284C7' : '#0369A1'}
                  opacity={hasActiveDamper ? 0.95 : 0.7}
                />
              ) : (
                <path
                  d={`M ${wx - 14} ${wheelY - 22} Q ${wx} ${wheelY - 27} ${wx + 14} ${wheelY - 22}`}
                  fill="none"
                  stroke={suspStroke}
                  strokeWidth="2"
                />
              )}
              {/* Roda */}
              <circle cx={wx} cy={wheelY} r="18" fill="#1E293B" />
              <circle cx={wx} cy={wheelY} r="9" fill="#CBD5E1" stroke="#475569" strokeWidth="1" />
              <circle cx={wx} cy={wheelY} r="3.5" fill="#334155" />
            </g>
          ))}
          <line x1="412" y1={wheelY - 24} x2="452" y2="184" stroke={suspStroke} strokeWidth="0.8" strokeDasharray="2 2" opacity="0.6" />
          <text x="452" y="196" textAnchor="middle" fontSize="9.5" fontWeight="600" fill={suspStroke} fontFamily="Plus Jakarta Sans, sans-serif">
            Suspensi Lv.{upgrades.suspension}
          </text>
        </g>
      </svg>
    </div>
  );
});
