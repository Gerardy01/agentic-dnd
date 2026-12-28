import { Button } from 'antd';
import { CompassOutlined } from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';
import useIsMobile from '@/hooks/global/useIsMobile';
import useScreenLock from '@/hooks/global/useScreenLock';
import useCampaignPlay from '@/hooks/play/useCampaignPlay';

// components
import PageLoading from '@/components/global/PageLoading';
import ChapterJournalDrawer from '@/components/play/chapter/ChapterJournalDrawer';
import CharacterDrawer from '@/components/play/character/CharacterDrawer';
import QuestLogDrawer from '@/components/play/quest/QuestLogDrawer';
import ItemGrantModal from '@/components/play/ItemGrantModal';
import PlayChatPanel from '@/components/play/PlayChatPanel';
import PlayHeaderBar from '@/components/play/PlayHeaderBar';
import PlayMobileHeader from '@/components/play/PlayMobileHeader';
import PlayOpeningProgress from '@/components/play/PlayOpeningProgress';
import PlaySceneMap from '@/components/play/PlaySceneMap';
import PlaySceneOccupants from '@/components/play/PlaySceneOccupants';
import PlaySurroundings from '@/components/play/PlaySurroundings';
import QuestOfferModal from '@/components/play/QuestOfferModal';
import SceneTokenDrawer from '@/components/play/SceneTokenDrawer';
import CombatScreen from '@/components/play/combat/CombatScreen';

// utils
import { GameStatusEnum } from '@/utils/enums';

export default function CampaignPlay(): React.JSX.Element {
  const {
    campaignId,
    pageLoad,
    campaign,
    playState,
    scene,
    messages,
    actions,
    hasOlderMessages,
    isLoadingOlder,
    isTurnRunning,
    pendingCheck,
    isRolling,
    handleRollCheck,
    handleDiceSettled,
    isMapOpen,
    isCharacterOpen,
    isJournalOpen,
    isQuestLogOpen,
    turnActivity,
    isAnswering,
    pendingGrantIds,
    openGrant,
    offeredQuestIds,
    openQuest,
    handleBackToCampaign,
    handleToggleMap,
    handleToggleCharacter,
    handleToggleJournal,
    handleToggleQuestLog,
    handleReviewQuestFromLog,
    handleCharacterChanged,
    handleOpeningReady,
    handleSendMessage,
    handleLoadOlder,
    handleReviewGrant,
    handleDismissGrant,
    handleAnswerGrant,
    handleReviewQuest,
    handleDismissQuest,
    handleAnswerQuest,
    isTokenPanelOpen,
    selectedTokens,
    handleSelectTokens,
    handleCloseTokenPanel,
    combat,
    isStartingCombat,
    handleAttackToken,
    handleCombatChange,
    handleCombatFinished,
  } = useCampaignPlay();

  const { t } = useTranslation();
  const isMobile = useIsMobile();
  // On a phone only the story (or the map's details) scrolls, never the page
  useScreenLock(isMobile && !pageLoad && Boolean(campaign) && playState?.status === GameStatusEnum.ACTIVE);

  if (pageLoad || !campaign || !playState) return <PageLoading />;

  if (playState.status !== GameStatusEnum.ACTIVE) {
    return (
      <PlayOpeningProgress
        campaignId={campaignId}
        status={playState.status}
        onReady={handleOpeningReady}
        onBack={handleBackToCampaign}
      />
    );
  }

  return (
    <div className="play-page">
      {isMobile ? (
        <PlayMobileHeader
          state={playState}
          isMapOpen={isMapOpen}
          onToggleMap={handleToggleMap}
          onBack={handleBackToCampaign}
          onOpenCharacter={handleToggleCharacter}
          onOpenJournal={handleToggleJournal}
          onOpenQuests={handleToggleQuestLog}
        />
      ) : (
        <>
          <PlayHeaderBar
            campaignName={campaign.name}
            state={playState}
            onBack={handleBackToCampaign}
            onOpenCharacter={handleToggleCharacter}
            onOpenJournal={handleToggleJournal}
            onOpenQuests={handleToggleQuestLog}
          />

          <Button className="play-map-toggle" icon={<CompassOutlined />} onClick={handleToggleMap}>
            {isMapOpen ? t('campaignPlay.map.hide') : t('campaignPlay.map.show')}
          </Button>
        </>
      )}

      <div className={isMapOpen ? 'play-layout is-map-open' : 'play-layout'}>
        <PlayChatPanel
          chapter={playState.chapter}
          turnActivity={turnActivity}
          currencyName={playState.currencyName}
          messages={messages}
          actions={actions}
          hasOlderMessages={hasOlderMessages}
          isLoadingOlder={isLoadingOlder}
          isTurnRunning={isTurnRunning}
          pendingCheck={pendingCheck}
          isRolling={isRolling}
          onRollCheck={handleRollCheck}
          onDiceSettled={handleDiceSettled}
          pendingGrantIds={pendingGrantIds}
          offeredQuestIds={offeredQuestIds}
          onSend={handleSendMessage}
          onLoadOlder={handleLoadOlder}
          onReviewGrant={handleReviewGrant}
          onReviewQuest={handleReviewQuest}
        />

        {scene && (
          <aside className={isMapOpen ? 'play-side is-open' : 'play-side'}>
            <PlaySceneMap scene={scene} character={playState.character} onSelectTokens={handleSelectTokens} />
            <PlaySceneOccupants scene={scene} onSelectTokens={handleSelectTokens} />
            <PlaySurroundings surroundings={scene.surroundings} />
          </aside>
        )}
      </div>

      <ItemGrantModal
        grant={openGrant}
        isAnswering={isAnswering}
        onAnswer={handleAnswerGrant}
        onDismiss={handleDismissGrant}
      />
      <CharacterDrawer
        campaignId={campaignId}
        isOpen={isCharacterOpen}
        isLocked={isTurnRunning || isRolling}
        currencyName={playState.currencyName}
        onClose={handleToggleCharacter}
        onChanged={handleCharacterChanged}
      />
      <QuestLogDrawer
        campaignId={campaignId}
        isOpen={isQuestLogOpen}
        onClose={handleToggleQuestLog}
        onReviewQuest={handleReviewQuestFromLog}
      />
      <ChapterJournalDrawer campaignId={campaignId} isOpen={isJournalOpen} onClose={handleToggleJournal} />
      <SceneTokenDrawer
        isOpen={isTokenPanelOpen}
        tokens={selectedTokens}
        currencyName={playState.currencyName}
        isLocked={isTurnRunning || isRolling || Boolean(combat)}
        isStartingCombat={isStartingCombat}
        onClose={handleCloseTokenPanel}
        onAttack={handleAttackToken}
      />
      {combat && scene && (
        <CombatScreen
          campaignId={campaignId}
          combat={combat}
          scene={scene}
          onChange={handleCombatChange}
          onFinished={handleCombatFinished}
        />
      )}
      <QuestOfferModal
        quest={openQuest}
        isAnswering={isAnswering}
        onAnswer={handleAnswerQuest}
        onDismiss={handleDismissQuest}
      />
    </div>
  );
}
