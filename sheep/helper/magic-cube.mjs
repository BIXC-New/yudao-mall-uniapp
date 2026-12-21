// 装修编辑器以 0 为起点，使用 4×4 坐标；保存顺序也是键盘访问顺序。
const SIZE = 4;
const MAX_GAP_FRACTION = 0.05;

const integer = (value) =>
  typeof value === 'number' || (typeof value === 'string' && /^\d+$/.test(value))
    ? Number(value)
    : NaN;

const pixels = (value) => Math.min(Math.max(integer(value) || 0, 0), 100);
const text = (value) => (typeof value === 'string' ? value.trim() : '');

export function magicCubeLayout(data) {
  const items = [];
  const list = Array.isArray(data?.list) ? data.list : [];
  const occupied = new Set();
  for (const tile of list) {
    const left = integer(tile?.left);
    const top = integer(tile?.top);
    const width = integer(tile?.width);
    const height = integer(tile?.height);
    if (
      ![left, top, width, height].every(Number.isInteger) ||
      left < 0 ||
      top < 0 ||
      width < 1 ||
      height < 1 ||
      left + width > SIZE ||
      top + height > SIZE
    ) {
      continue;
    }
    const cells = [];
    for (let row = top; row < top + height; row++) {
      for (let column = left; column < left + width; column++) cells.push(row * SIZE + column);
    }
    if (cells.some((cell) => occupied.has(cell))) {
      continue;
    }
    cells.forEach((cell) => occupied.add(cell));
    items.push({
      key: top * SIZE + left,
      end: top + height,
      imgUrl: text(tile.imgUrl),
      url: text(tile.url),
      alt: text(tile.alt),
      position: {
        gridColumn: `${left + 1} / span ${width}`,
        gridRow: `${top + 1} / span ${height}`,
      },
    });
  }
  const rows = Math.max(1, ...items.map((item) => item.end));
  const gap = pixels(data?.space);
  const fraction = rows / SIZE;
  // 两个方向的间距相同，单元格保持方形。以容器而非视口宽度计算；窄容器限制超大间隔。
  const correction = 1 - fraction;
  const rowGapLimit = MAX_GAP_FRACTION / (fraction - correction * MAX_GAP_FRACTION);
  return {
    items,
    spacer: {
      paddingTop:
        correction && gap
          ? `calc(${fraction * 100}% - min(${gap * correction}px, ${
              MAX_GAP_FRACTION * correction * 100
            }%))`
          : `${fraction * 100}%`,
    },
    grid: {
      gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
      columnGap: `min(${gap}px, ${MAX_GAP_FRACTION * 100}%)`,
      rowGap: `min(${gap}px, ${rowGapLimit * 100}%)`,
    },
    radius: {
      borderTopLeftRadius: `${pixels(data?.borderRadiusTop)}px`,
      borderTopRightRadius: `${pixels(data?.borderRadiusTop)}px`,
      borderBottomLeftRadius: `${pixels(data?.borderRadiusBottom)}px`,
      borderBottomRightRadius: `${pixels(data?.borderRadiusBottom)}px`,
    },
  };
}
