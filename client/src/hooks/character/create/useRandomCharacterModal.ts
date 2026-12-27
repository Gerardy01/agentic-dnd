import { useState } from 'react';

interface UseRandomCharacterModalReturn {
  description: string;
  handleChangeDescription: (value: string) => void;
  handleRoll: () => Promise<void>;
}

/** The description stays when the window closes, so the player can tweak it and roll again */
export default function useRandomCharacterModal(
  onRoll: (description: string) => Promise<void>
): UseRandomCharacterModalReturn {
  const [description, setDescription] = useState<string>('');

  const handleChangeDescription = (value: string): void => {
    setDescription(value);
  };

  const handleRoll = async (): Promise<void> => {
    await onRoll(description.trim());
  };

  return { description, handleChangeDescription, handleRoll };
}
