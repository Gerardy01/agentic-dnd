import { EnvironmentFilled } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';

// components
import PlayWorldMap from '@/components/play/PlayWorldMap';

// constants
import { palette } from '@/constants/theme';

// interfaces
import type { SceneSurroundings, SurroundingPlace } from '@/models/playInterfaces';

interface Props {
  surroundings: SceneSurroundings;
}

function PlaceLocation({ place }: { place: SurroundingPlace }): React.JSX.Element | null {
  if (!place.location && !place.direction) return null;

  return (
    <>
      {place.direction && <div style={styles.direction}>{place.direction}</div>}
      {place.location && (
        <div style={styles.location} title={place.location}>
          {place.location}
        </div>
      )}
    </>
  );
}

/** Where the player is in the world, and where the places around them lie */
export default function PlaySurroundings({ surroundings }: Props): React.JSX.Element | null {
  const { t } = useTranslation();

  const home = surroundings.areas.find((area) => area.isCurrent);
  if (!home) return null;

  const neighbours = surroundings.areas.filter((area) => !area.isCurrent);

  return (
    <div style={styles.card}>
      <div style={styles.heading}>{t('campaignPlay.surroundings.title')}</div>
      {surroundings.chart && <PlayWorldMap chart={surroundings.chart} />}
      {surroundings.trail.length > 0 && (
        <div style={styles.trail}>{surroundings.trail.map((area) => area.name).join(' › ')}</div>
      )}

      <div style={styles.areaName}>
        {home.name}
        <span style={styles.levelType}>{home.levelType}</span>
      </div>
      <ul style={styles.list}>
        {home.pois.map((poi) => (
          <li key={poi.id} style={poi.isCurrent ? { ...styles.place, ...styles.currentPlace } : styles.place}>
            <div style={styles.placeName}>
              {poi.isCurrent && <EnvironmentFilled style={styles.pin} />}
              {poi.name}
              {poi.isCurrent && <span style={styles.here}>{t('campaignPlay.surroundings.youAreHere')}</span>}
            </div>
            <PlaceLocation place={poi} />
          </li>
        ))}
      </ul>

      {neighbours.length > 0 && (
        <>
          <div style={{ ...styles.heading, ...styles.neighboursHeading }}>
            {t('campaignPlay.surroundings.neighbours')}
          </div>
          {neighbours.map((area) => (
            <details key={area.id} style={styles.neighbour}>
              <summary style={styles.summary}>
                {area.name}
                <span style={styles.levelType}>{area.levelType}</span>
              </summary>
              <PlaceLocation place={area} />
              {area.pois.length > 0 && (
                <div style={styles.neighbourPlaces}>{area.pois.map((poi) => poi.name).join(' · ')}</div>
              )}
            </details>
          ))}
        </>
      )}
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  card: {
    padding: '14px 16px',
    borderRadius: '14px',
    background: palette.surface,
    border: `1px solid ${palette.border}`,
    fontSize: '14px',
  },
  heading: {
    fontSize: '11px',
    letterSpacing: '1.5px',
    textTransform: 'uppercase',
    color: palette.bronze,
    marginBottom: '4px',
  },
  neighboursHeading: {
    marginTop: '14px',
  },
  trail: {
    fontSize: '12.5px',
    color: palette.inkSubtle,
    overflowWrap: 'anywhere',
  },
  areaName: {
    fontWeight: 600,
    color: palette.ink,
    marginTop: '2px',
  },
  levelType: {
    marginLeft: '6px',
    fontSize: '12px',
    fontWeight: 400,
    color: palette.inkSubtle,
  },
  list: {
    listStyle: 'none',
    margin: '6px 0 0',
    padding: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  place: {
    paddingLeft: '10px',
    borderLeft: `2px solid ${palette.border}`,
  },
  currentPlace: {
    borderLeftColor: palette.crimson,
  },
  placeName: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '6px',
    color: palette.ink,
  },
  pin: {
    color: palette.crimson,
  },
  here: {
    fontSize: '11px',
    letterSpacing: '0.5px',
    textTransform: 'uppercase',
    color: palette.crimson,
  },
  direction: {
    fontSize: '12px',
    color: palette.bronze,
  },
  location: {
    fontSize: '12.5px',
    lineHeight: 1.45,
    color: palette.inkMuted,
    display: '-webkit-box',
    WebkitLineClamp: 3,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden',
  },
  neighbour: {
    marginTop: '4px',
  },
  summary: {
    cursor: 'pointer',
    color: palette.ink,
  },
  neighbourPlaces: {
    marginTop: '2px',
    fontSize: '12.5px',
    color: palette.inkSubtle,
  },
};
