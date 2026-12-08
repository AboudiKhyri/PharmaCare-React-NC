import React, { memo } from 'react'

function MiniChart({ values = [24, 48, 30, 70, 42, 58], labels = ['يناير', 'فبراير', 'مارس', 'ابريل', 'مايو', 'يونيو'], height = 120 }){
  const max = Math.max(...values, 1)
  const w = Math.max(values.length * 36, 200)
  return (
    <div className="w-full">
      <svg width="100%" viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" style={{ height }}>
        {values.map((v, i) => {
          const bw = 28
          const gap = 8
          const x = i * (bw + gap)
          const h = Math.round((v / max) * (height - 30))
          const y = height - 20 - h
          return (
            <g key={i}>
              <rect x={x} y={y} width={bw} height={h} rx="6" fill="#0b74ff" opacity="0.9" />
              <text x={x + bw / 2} y={height - 6} fontSize="10" fill="#6b7280" textAnchor="middle">{labels[i]}</text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

export default memo(MiniChart)
