const parseRange = (rangeHeader, fileSize) => {
  if (!rangeHeader) return null;
  const headerValue = String(rangeHeader).trim();
  if (headerValue.includes(',')) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(headerValue);
  if (!match) return { invalid: true };
  const startValue = match[1];
  const endValue = match[2];
  if (startValue === '' && endValue === '') return { invalid: true };
  if (!Number.isSafeInteger(fileSize) || fileSize <= 0) return { invalid: true };
  if (startValue === '') {
    const suffixLength = Number(endValue);
    if (!Number.isFinite(suffixLength) || suffixLength <= 0) return { invalid: true };
    return { start: Math.max(fileSize - suffixLength, 0), end: fileSize - 1 };
  }
  const start = Number(startValue);
  if (!Number.isFinite(start) || start >= fileSize) return { invalid: true };
  const requestedEnd = endValue === '' ? fileSize - 1 : Number(endValue);
  if (!Number.isFinite(requestedEnd)) return { invalid: true };
  const end = Math.min(requestedEnd, fileSize - 1);
  if (end < start) return { invalid: true };
  return { start, end };
};

module.exports = { parseRange };
