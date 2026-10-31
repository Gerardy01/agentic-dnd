import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

// hooks
import useStaticModal from '@/hooks/global/useStaticModal';

// api
import { campaignApi, characterApi } from '@/api';

// interfaces
import type { CampaignListReturn } from '@/models/campaignInterfaces';
import type { CharacterDataReturn } from '@/models/characterInterfaces';

interface UseCampaignPlayReturn {
  pageLoad: boolean;
  campaign: CampaignListReturn | null;
  character: CharacterDataReturn | null;
  handleBackToCampaign: () => void;
}

export default function useCampaignPlay(): UseCampaignPlayReturn {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { serverErrorModal } = useStaticModal();

  const campaignId = Number(id);

  const [pageLoad, setPageLoad] = useState<boolean>(true);
  const [campaign, setCampaign] = useState<CampaignListReturn | null>(null);
  const [character, setCharacter] = useState<CharacterDataReturn | null>(null);

  // Opening play directly without a character sends the player to character creation
  useEffect(() => {
    const loadPlayData = async (): Promise<void> => {
      if (!campaignId || isNaN(campaignId)) {
        navigate('/campaigns');
        return;
      }

      setPageLoad(true);
      try {
        const [[campaignErr, campaignData], [charactersErr, characters]] = await Promise.all([
          campaignApi.getCampaignById(campaignId),
          characterApi.getCharacters(campaignId),
        ]);

        if (campaignErr || charactersErr) {
          serverErrorModal();
          navigate(`/campaigns/${campaignId}`);
          return;
        }

        if (characters.length === 0) {
          navigate(`/campaigns/${campaignId}/character/new`, { replace: true });
          return;
        }

        setCampaign(campaignData);
        setCharacter(characters[0]);
      } finally {
        setPageLoad(false);
      }
    };

    loadPlayData();
    // Runs once per campaign; the modal helper is recreated on every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaignId, navigate]);

  const handleBackToCampaign = (): void => {
    navigate(`/campaigns/${campaignId}`);
  };

  return { pageLoad, campaign, character, handleBackToCampaign };
}
