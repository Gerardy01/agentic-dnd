// hooks
import useDiceMat, { type MatDie } from '@/hooks/play/dice/useDiceMat';

interface Props {
  dice: MatDie[];
  /** While waiting for the server's numbers */
  isShaking: boolean;
  onSettled: () => void;
}

/** A felt mat with 3D dice. Purely visual: whoever shows it must also give the result as text. */
export default function DiceMat({ dice, isShaking, onSettled }: Props): React.JSX.Element {
  const { matRef, isFlat } = useDiceMat(dice, isShaking, onSettled);

  if (isFlat) {
    return (
      <div className="dice-mat dice-mat-flat" aria-hidden>
        {dice.map((die, index) => (
          <span key={index} className={die.isDropped && die.value !== null ? 'play-die is-dropped' : 'play-die'}>
            {die.value ?? `d${die.sides}`}
          </span>
        ))}
      </div>
    );
  }

  return <div ref={matRef} className="dice-mat" aria-hidden />;
}
