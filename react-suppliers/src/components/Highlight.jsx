import React, { memo } from 'react'

function Highlight({ text = '', query = '' }){
  if (!query) return <>{text}</>
  const q = String(query).trim()
  if (!q) return <>{text}</>
  const str = String(text ?? '')
  const lower = str.toLowerCase()
  const idx = lower.indexOf(q.toLowerCase())
  if (idx === -1) return <>{str}</>
  const before = str.slice(0, idx)
  const match = str.slice(idx, idx + q.length)
  const after = str.slice(idx + q.length)
  return <>{before}<mark className="bg-yellow-200 rounded px-1">{match}</mark>{after}</>
}

export default memo(Highlight)
