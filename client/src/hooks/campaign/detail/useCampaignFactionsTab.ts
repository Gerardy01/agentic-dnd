import { useState, useMemo } from 'react';

// interfaces
import type { FactionDataReturn } from '@/models/factionInterfaces';

interface UseCampaignFactionsTabReturn {
  searchQuery: string;
  filteredFactions: FactionDataReturn[];
  selectedFaction: FactionDataReturn | null;
  setSearchQuery: (query: string) => void;
  getReputationColor: (reputation: string) => string;
  handleSelectFaction: (faction: FactionDataReturn) => void;
  handleCloseFaction: () => void;
}

export default function useCampaignFactionsTab(factions: FactionDataReturn[]): UseCampaignFactionsTabReturn {

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedFaction, setSelectedFaction] = useState<FactionDataReturn | null>(null);

  const filteredFactions = useMemo<FactionDataReturn[]>(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return factions;

    return factions.filter(
      (faction) =>
        faction.name.toLowerCase().includes(query) ||
        (faction.description?.toLowerCase().includes(query) ?? false) ||
        faction.reputation.toLowerCase().includes(query)
    );
  }, [factions, searchQuery]);

  const getReputationColor = (reputation: string): string => {
    const normalizedReputation = reputation.toLowerCase();
    if (normalizedReputation.includes('hostile') || normalizedReputation.includes('enemy')) return 'red';
    if (normalizedReputation.includes('friendly') || normalizedReputation.includes('allied')) return 'green';
    if (normalizedReputation.includes('revered') || normalizedReputation.includes('honored')) return 'gold';
    return 'blue';
  };

  const handleSelectFaction = (faction: FactionDataReturn): void => {
    setSelectedFaction(faction);
  };

  const handleCloseFaction = (): void => {
    setSelectedFaction(null);
  };

  return {
    searchQuery,
    filteredFactions,
    selectedFaction,
    setSearchQuery,
    getReputationColor,
    handleSelectFaction,
    handleCloseFaction,
  };
}
