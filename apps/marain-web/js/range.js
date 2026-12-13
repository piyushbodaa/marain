// Media players request individual byte ranges, including a two-byte probe in Safari.
// Serve them from the complete local file, including when a device is offline.
export function videoRange(header, length) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header)
  if (!match || !(match[1] || match[2])) return null
  const start = match[1] ? Number(match[1]) : Math.max(0, length - Number(match[2]))
  const end = match[1] && match[2] ? Math.min(Number(match[2]), length - 1) : length - 1
  if (start > end) return { status: 416, headers: { 'Content-Range': `bytes */${length}` } }
  return {
    start, end, status: 206,
    headers: {
      'Accept-Ranges': 'bytes',
      'Content-Range': `bytes ${start}-${end}/${length}`,
      'Content-Length': String(end - start + 1),
      'Content-Type': 'video/mp4',
    },
  }
}
