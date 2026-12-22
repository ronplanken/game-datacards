export const getVisibleRange = ({ offset, length, step, total, overscan = 4 }) => ({
  start: Math.max(0, Math.min(total, Math.floor(offset / step)) - overscan),
  end: Math.min(total, Math.ceil((offset + length) / step) + overscan),
});
