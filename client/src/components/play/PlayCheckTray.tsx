import { Button } from 'antd';
import { useState } from 'react';

// hooks
import { useTranslation } from 'react-i18next';

// components
import DiceMat from '@/components/play/dice/DiceMat';
import PlayCheckCard from '@/components/play/PlayCheckCard';

// utils
import { RollModeEnum } from '@/utils/enums';

// interfaces
import type { MatDie } from '@/hooks/play/dice/useDiceMat';
import type { CheckCard } from '@/models/playInterfaces';

interface Props {
  check: CheckCard;
  isRolling: boolean;
  isBusy: boolean;
  /** Rolls, or continues the story after a roll the DM has not answered */
  onAct: () => void;
  onDiceSettled: () => void;
}

/** Takes the message box's place while a check waits: the dice mat with its button, and what the roll is for. */
export default function PlayCheckTray({ check, isRolling, isBusy, onAct, onDiceSettled }: Props): React.JSX.Element {
  const { t } = useTranslation();
  const { roll } = check;
  // A check rolled before this was shown, e.g. before a reload, has nothing left to reveal
  const [isRevealed, setIsRevealed] = useState<boolean>(Boolean(roll));

  const keptIndex = roll ? roll.dice.indexOf(roll.kept) : -1;
  const waitingDice = check.mode === RollModeEnum.NORMAL ? [null] : [null, null];
  const dice = (roll?.dice ?? waitingDice).map(
    (value, index): MatDie => ({ sides: 20, value, isDropped: keptIndex !== -1 && index !== keptIndex })
  );

  const handleSettled = (): void => {
    setIsRevealed(true);
    onDiceSettled();
  };

  return (
    <div className="check-tray">
      <div className="check-mat">
        <DiceMat dice={dice} isShaking={isRolling} onSettled={handleSettled} />
        {!roll && (
          <Button type="primary" className="check-mat-roll" loading={isRolling} disabled={isBusy} onClick={onAct}>
            {t(check.mode === RollModeEnum.NORMAL ? 'campaignPlay.check.roll' : 'campaignPlay.check.rollTwo')}
          </Button>
        )}
      </div>
      <PlayCheckCard
        check={isRevealed ? check : { ...check, roll: null }}
        onContinue={isRolling ? undefined : onAct}
        isBusy={isBusy}
      />
    </div>
  );
}
