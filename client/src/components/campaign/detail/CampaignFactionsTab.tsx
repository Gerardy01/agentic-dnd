import { Row, Col, Card, Typography, Tag, Progress, Input, Empty, Modal, Divider } from 'antd';
import {
  TeamOutlined,
  SearchOutlined,
  ThunderboltOutlined,
  SafetyCertificateOutlined,
  RightOutlined,
} from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';
import useCampaignFactionsTab from '@/hooks/campaign/detail/useCampaignFactionsTab';

// interfaces
import type { FactionDataReturn } from '@/models/factionInterfaces';

const { Title, Text, Paragraph } = Typography;

interface CampaignFactionsTabProps {
  factions: FactionDataReturn[];
}

export default function CampaignFactionsTab({ factions }: CampaignFactionsTabProps): React.JSX.Element {

  const {
    searchQuery,
    filteredFactions,
    selectedFaction,
    setSearchQuery,
    getReputationColor,
    handleSelectFaction,
    handleCloseFaction,
  } = useCampaignFactionsTab(factions);

  const { t } = useTranslation();

  return (
    <div style={styles.container}>
      {/* Header Row */}
      <div style={styles.header}>
        <div style={styles.headerText}>
          <Title level={3} style={styles.title}>
            <TeamOutlined style={{ marginRight: 8, color: '#722B2B' }} />
            {t('campaignDetail.factions.title')}
          </Title>
          <Paragraph style={styles.subtitle}>
            {t('campaignDetail.factions.subtitle')}
          </Paragraph>
        </div>

        <Input
          prefix={<SearchOutlined style={{ color: '#8A7A66' }} />}
          placeholder={t('campaignDetail.factions.searchPlaceholder')}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          allowClear
          style={styles.searchInput}
        />
      </div>

      {/* Faction Cards Grid */}
      {filteredFactions.length > 0 ? (
        <Row gutter={[16, 16]}>
          {filteredFactions.map((faction) => (
            <Col xs={24} sm={12} lg={8} key={faction.id}>
              <Card style={styles.factionCard} hoverable onClick={() => handleSelectFaction(faction)}>
                {/* Top Name & Badge */}
                <div style={styles.cardHeader}>
                  <div style={styles.iconWrap}>
                    <SafetyCertificateOutlined style={styles.cardIcon} />
                  </div>
                  <div style={styles.headerInfo}>
                    <Title level={4} style={styles.factionName} ellipsis={{ rows: 1 }}>
                      {faction.name}
                    </Title>
                    <Tag
                      color={getReputationColor(faction.reputation)}
                      style={styles.reputationTag}
                    >
                      {faction.reputation.toUpperCase()}
                    </Tag>
                  </div>
                </div>

                {/* Influence Meter */}
                <div style={styles.influenceSection}>
                  <div style={styles.influenceLabelRow}>
                    <Text style={styles.influenceLabel}>
                      <ThunderboltOutlined style={{ marginRight: 4, color: '#8B5E2B' }} />
                      {t('campaignDetail.factions.influenceLabel')}
                    </Text>
                    <Text style={styles.influenceValue}>{faction.influence}%</Text>
                  </div>
                  <Progress
                    percent={faction.influence}
                    showInfo={false}
                    strokeColor={{
                      '0%': '#8B5E2B',
                      '100%': '#722B2B',
                    }}
                    trailColor="#DDD0AE"
                    size="small"
                  />
                </div>

                {/* Description */}
                <div style={styles.descSection}>
                  <Paragraph style={styles.descText} ellipsis={{ rows: 3 }}>
                    {faction.description || t('campaignDetail.factions.noDescription')}
                  </Paragraph>
                </div>

                <div style={styles.cardFooter}>
                  <Text style={styles.inspectText}>{t('campaignDetail.factions.inspectFaction')}</Text>
                  <RightOutlined style={styles.inspectArrow} />
                </div>
              </Card>
            </Col>
          ))}
        </Row>
      ) : (
        <Card style={styles.emptyCard}>
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={
              <div style={styles.emptyWrap}>
                <Title level={4} style={styles.emptyTitle}>
                  {t('campaignDetail.factions.emptyTitle')}
                </Title>
                <Text style={styles.emptySubtitle}>
                  {t('campaignDetail.factions.emptySubtitle')}
                </Text>
              </div>
            }
          />
        </Card>
      )}

      {/* Faction Detail Modal */}
      {selectedFaction && (
        <Modal
          open={!!selectedFaction}
          onCancel={handleCloseFaction}
          footer={null}
          centered
          width={640}
          styles={{
            mask: {
              backdropFilter: 'blur(8px)',
              backgroundColor: 'rgba(43, 31, 23, 0.85)',
            },
            body: styles.modalBody,
          }}
        >
          <div style={styles.modalContent}>
            <div style={styles.modalHeader}>
              <div style={styles.modalIconWrap}>
                <SafetyCertificateOutlined style={styles.modalIcon} />
              </div>
              <div style={styles.modalHeaderInfo}>
                <Tag
                  color={getReputationColor(selectedFaction.reputation)}
                  style={styles.reputationTag}
                >
                  {selectedFaction.reputation.toUpperCase()}
                </Tag>
                <Title level={2} style={styles.modalTitle}>
                  {selectedFaction.name}
                </Title>
              </div>
            </div>

            <Divider style={styles.modalDivider} />

            <div style={styles.influenceSection}>
              <div style={styles.influenceLabelRow}>
                <Text style={styles.influenceLabel}>
                  <ThunderboltOutlined style={{ marginRight: 4, color: '#8B5E2B' }} />
                  {t('campaignDetail.factions.influenceLabel')}
                </Text>
                <Text style={styles.influenceValue}>{selectedFaction.influence}%</Text>
              </div>
              <Progress
                percent={selectedFaction.influence}
                showInfo={false}
                strokeColor={{
                  '0%': '#8B5E2B',
                  '100%': '#722B2B',
                }}
                trailColor="#DDD0AE"
                size="small"
              />
            </div>

            <div style={styles.modalSection}>
              <Text style={styles.modalSectionTitle}>{t('campaignDetail.factions.modal.descriptionTitle')}</Text>
              <Paragraph style={styles.modalText}>
                {selectedFaction.description || t('campaignDetail.factions.noDescription')}
              </Paragraph>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  container: {
    padding: '4px 0',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: '16px',
    marginBottom: '20px',
  },
  headerText: {
    flex: 1,
    minWidth: '260px',
  },
  title: {
    margin: '0 0 4px',
    color: '#2B1F17',
    fontFamily: 'var(--font-heading)',
    fontWeight: 700,
    fontSize: '28px',
  },
  subtitle: {
    color: '#6B5A48',
    fontSize: '14px',
    margin: 0,
  },
  searchInput: {
    width: '260px',
    background: 'rgba(250, 243, 224, 0.8)',
    borderColor: '#CDBE96',
    borderRadius: '6px',
    color: '#2B1F17',
  },
  factionCard: {
    background: 'linear-gradient(135deg, #FAF3E0 0%, #F3EAD2 100%)',
    border: '1px solid #DDD0AE',
    borderRadius: '12px',
    boxShadow: '0 4px 16px rgba(70, 45, 20, 0.11)',
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    cursor: 'pointer',
  },
  cardHeader: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '12px',
    marginBottom: '14px',
  },
  iconWrap: {
    width: '40px',
    height: '40px',
    borderRadius: '10px',
    background: 'rgba(114, 43, 43, 0.12)',
    border: '1px solid rgba(114, 43, 43, 0.3)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  cardIcon: {
    fontSize: '20px',
    color: '#722B2B',
  },
  headerInfo: {
    flex: 1,
    minWidth: 0,
  },
  factionName: {
    margin: '0 0 4px',
    color: '#2B1F17',
    fontFamily: 'var(--font-heading)',
    fontWeight: 700,
    fontSize: '22px',
  },
  reputationTag: {
    fontFamily: 'var(--font-body)',
    fontSize: '11px',
    letterSpacing: '0.5px',
    borderRadius: '4px',
    padding: '1px 6px',
  },
  influenceSection: {
    background: 'rgba(250, 243, 224, 0.6)',
    border: '1px solid #DDD0AE',
    borderRadius: '8px',
    padding: '10px 12px',
    marginBottom: '14px',
  },
  influenceLabelRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: '6px',
  },
  influenceLabel: {
    color: '#6B5A48',
    fontSize: '12px',
    fontFamily: 'var(--font-body)',
    textTransform: 'uppercase',
  },
  influenceValue: {
    color: '#2B1F17',
    fontWeight: 700,
    fontSize: '13px',
  },
  descSection: {
    flex: 1,
  },
  descText: {
    color: '#5E4E3C',
    fontSize: '14px',
    lineHeight: 1.6,
    margin: 0,
  },
  cardFooter: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: '10px',
    borderTop: '1px solid #DDD0AE',
    marginTop: '12px',
  },
  inspectText: {
    fontSize: '13px',
    color: '#722B2B',
    fontFamily: 'var(--font-body)',
    letterSpacing: '0.3px',
    fontWeight: 600,
  },
  inspectArrow: {
    fontSize: '12px',
    color: '#722B2B',
  },
  modalBody: {
    padding: '20px 8px 8px',
  },
  modalContent: {
    display: 'flex',
    flexDirection: 'column',
    gap: '14px',
  },
  modalHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
  },
  modalIconWrap: {
    width: '56px',
    height: '56px',
    borderRadius: '14px',
    background: 'rgba(114, 43, 43, 0.12)',
    border: '1px solid rgba(114, 43, 43, 0.3)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  modalIcon: {
    fontSize: '26px',
    color: '#722B2B',
  },
  modalHeaderInfo: {
    flex: 1,
    minWidth: 0,
  },
  modalTitle: {
    margin: '4px 0 0',
    color: '#2B1F17',
    fontFamily: 'var(--font-heading)',
    fontWeight: 700,
    fontSize: '31px',
  },
  modalDivider: {
    borderColor: '#DDD0AE',
    margin: '4px 0',
  },
  modalSection: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  modalSectionTitle: {
    fontFamily: 'var(--font-body)',
    fontSize: '14px',
    color: '#2B1F17',
    letterSpacing: '0.5px',
    fontWeight: 700,
  },
  modalText: {
    color: '#5E4E3C',
    fontSize: '14px',
    lineHeight: 1.6,
    margin: 0,
    whiteSpace: 'pre-line',
  },
  emptyCard: {
    background: 'linear-gradient(135deg, #FAF3E0 0%, #F3EAD2 100%)',
    border: '1px solid #DDD0AE',
    borderRadius: '12px',
    padding: '40px 20px',
    textAlign: 'center',
  },
  emptyWrap: {
    marginTop: '12px',
  },
  emptyTitle: {
    margin: '0 0 6px',
    color: '#2B1F17',
    fontFamily: 'var(--font-body)',
  },
  emptySubtitle: {
    color: '#6B5A48',
    fontSize: '14px',
  },
};
