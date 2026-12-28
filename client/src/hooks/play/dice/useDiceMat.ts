import { useEffect, useRef, useState, type RefObject } from 'react';

// interfaces
import type { DiceMatScene } from '@/utils/diceMat/DiceMatScene';
import type { DieSides } from '@/utils/diceMat/diceShapes';

export interface MatDie {
  sides: DieSides;
  /** Null until the server has rolled */
  value: number | null;
  isDropped: boolean;
}

interface UseDiceMatReturn {
  matRef: RefObject<HTMLDivElement | null>;
  /** True when the dice are drawn flat: reduced motion, no WebGL, or the 3D code did not load */
  isFlat: boolean;
}

const prefersStill = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** `onSettled` is called once a throw has come to rest, not for dice that were rolled before the mat was shown. */
export default function useDiceMat(dice: MatDie[], isShaking: boolean, onSettled: () => void): UseDiceMatReturn {
  const matRef = useRef<HTMLDivElement | null>(null);
  const [scene, setScene] = useState<DiceMatScene | null>(null);
  const [isFlat, setIsFlat] = useState<boolean>(prefersStill);

  const sidesKey = dice.map((die) => die.sides).join(',');
  const isRolled = dice.every((die) => die.value !== null);
  const hasThrownRef = useRef<boolean>(isRolled);
  // The latest dice and callback, without restarting a throw whenever the parent renders
  const latestRef = useRef({ dice, onSettled });
  useEffect(() => {
    latestRef.current = { dice, onSettled };
  });

  useEffect(() => {
    if (isFlat) return undefined;

    let created: DiceMatScene | null = null;
    let isGone = false;
    // Loaded with the first check, so the rest of the game does not wait for the 3D code
    import('@/utils/diceMat/DiceMatScene')
      .then((module) => {
        if (isGone || !matRef.current) return;

        created = new module.DiceMatScene(matRef.current);
        setScene(created);
      })
      .catch(() => {
        if (!isGone) setIsFlat(true);
      });

    return () => {
      isGone = true;
      created?.dispose();
      setScene(null);
    };
  }, [isFlat]);

  useEffect(() => {
    if (!scene) return;

    const current = latestRef.current.dice;
    const results = hasThrownRef.current ? current.map((die) => ({ value: die.value ?? 1, isDropped: die.isDropped })) : null;
    scene.setDice(current.map((die) => die.sides), results);
  }, [scene, sidesKey]);

  useEffect(() => {
    if (!scene || isRolled || !isShaking) return undefined;

    scene.shake();
    return () => scene.hold();
  }, [scene, isShaking, isRolled]);

  useEffect(() => {
    if (!isRolled || hasThrownRef.current || !(scene || isFlat)) return;

    hasThrownRef.current = true;
    const settle = (): void => latestRef.current.onSettled();
    if (!scene) {
      settle();
      return;
    }

    scene.throwDice(
      latestRef.current.dice.map((die) => ({ value: die.value ?? 1, isDropped: die.isDropped })),
      settle
    );
  }, [scene, isFlat, isRolled]);

  return { matRef, isFlat };
}
