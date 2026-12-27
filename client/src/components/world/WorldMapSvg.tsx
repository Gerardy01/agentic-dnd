// constants
import { palette } from '@/constants/theme';

// interfaces
import type { WorldMapFrame } from '@/hooks/world/useWorldMapFrames';
import type { WorldChart } from '@/models/worldInterfaces';

interface Props {
  chart: WorldChart;
  frame: WorldMapFrame;
  /** Areas in drawing order, outer first */
  drawOrder: WorldChart['areas'];
  /** Drawn in bronze: the areas the focus lies in */
  focusAreaIds: Set<number>;
  /** Ringed in crimson: the player's place, or the selected one */
  focusPoiId: number | null;
  ariaLabel: string;
  style: React.CSSProperties;
  /** When given, areas and places can be clicked */
  onSelectArea?: (areaId: number) => void;
  onSelectPoi?: (poiId: number) => void;
}

// Fill strength per depth: the outer lands faint, the inner areas a little stronger
const AREA_FILL_OPACITY = [0.35, 0.45, 0.6];

/** A schematic world map: areas as circles, places as dots, the focus marked. North is up. */
export default function WorldMapSvg({
  chart,
  frame,
  drawOrder,
  focusAreaIds,
  focusPoiId,
  ariaLabel,
  style,
  onSelectArea,
  onSelectPoi,
}: Props): React.JSX.Element {
  const { unit, box } = frame;
  const isRightHalf = (x: number): boolean => x > box.x + box.width / 2;

  return (
    <svg viewBox={frame.viewBox} style={{ ...styles.svg, ...style }} role="img" aria-label={ariaLabel}>
      {drawOrder.map((area) => (
        <circle
          key={area.id}
          cx={area.x}
          cy={area.y}
          r={area.radius}
          onClick={onSelectArea ? () => onSelectArea(area.id) : undefined}
          style={{
            fill: palette.surface,
            fillOpacity: AREA_FILL_OPACITY[Math.min(area.depth, AREA_FILL_OPACITY.length - 1)],
            stroke: focusAreaIds.has(area.id) ? palette.bronze : palette.borderStrong,
            strokeWidth: (focusAreaIds.has(area.id) ? 0.45 : 0.25) * unit,
            cursor: onSelectArea ? 'pointer' : undefined,
          }}
        >
          <title>{area.name}</title>
        </circle>
      ))}

      {drawOrder
        .filter((area) => frame.labelledAreaIds.has(area.id))
        .map((area) => (
          <text
            key={`label-${area.id}`}
            x={area.x}
            y={area.y - area.radius + 3.2 * unit}
            textAnchor="middle"
            style={{
              ...styles.label,
              fontSize: 2.6 * unit,
              fill: focusAreaIds.has(area.id) ? palette.bronze : palette.inkMuted,
              fontWeight: focusAreaIds.has(area.id) ? 600 : 400,
            }}
          >
            {area.name}
          </text>
        ))}

      {chart.pois.map((poi) => {
        const isFocus = poi.id === focusPoiId;
        return (
          <g
            key={poi.id}
            onClick={onSelectPoi ? () => onSelectPoi(poi.id) : undefined}
            style={{ cursor: onSelectPoi ? 'pointer' : undefined }}
          >
            {isFocus && (
              <circle
                cx={poi.x}
                cy={poi.y}
                r={2.2 * unit}
                style={{ fill: 'none', stroke: palette.crimson, strokeWidth: 0.5 * unit }}
              />
            )}
            {/* A larger invisible target, so a small dot is easy to click */}
            {onSelectPoi && <circle cx={poi.x} cy={poi.y} r={2.4 * unit} style={styles.hitArea} />}
            <circle
              cx={poi.x}
              cy={poi.y}
              r={(isFocus ? 1.1 : 0.8) * unit}
              style={{ fill: isFocus ? palette.crimson : palette.ink }}
            >
              <title>{poi.name}</title>
            </circle>
            {frame.labelledPoiIds.has(poi.id) && (
              <text
                // Right of the dot, or left of it in the right half, so the name stays inside the frame
                x={isRightHalf(poi.x) ? poi.x - 2.6 * unit : poi.x + 2.6 * unit}
                y={poi.y + 0.9 * unit}
                textAnchor={isRightHalf(poi.x) ? 'end' : 'start'}
                style={{
                  ...styles.label,
                  fontSize: 2.4 * unit,
                  fill: isFocus ? palette.crimson : palette.ink,
                  fontWeight: isFocus ? 600 : 400,
                }}
              >
                {poi.name}
              </text>
            )}
          </g>
        );
      })}

      <g style={styles.label}>
        <line
          x1={box.x + 4 * unit}
          y1={box.y + box.height - 4 * unit}
          x2={box.x + 4 * unit + frame.scaleBar.length}
          y2={box.y + box.height - 4 * unit}
          style={{ stroke: palette.ink, strokeWidth: 0.5 * unit }}
        />
        <text x={box.x + 4 * unit} y={box.y + box.height - 5.5 * unit} style={{ fontSize: 2.4 * unit, fill: palette.ink }}>
          {frame.scaleBar.label}
        </text>
      </g>
    </svg>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  svg: {
    display: 'block',
    background: palette.surfaceInset,
    fontFamily: 'var(--font-body)',
  },
  // Names never block a click on what lies under them
  label: {
    pointerEvents: 'none',
  },
  hitArea: {
    fill: 'transparent',
  },
};
