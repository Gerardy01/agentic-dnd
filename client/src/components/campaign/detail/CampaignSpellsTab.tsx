import { Row, Col, Card, Typography, Tag, Input, Empty, Modal, Space, Divider, Select } from 'antd';
import {
  ThunderboltOutlined,
  SearchOutlined,
  SafetyOutlined,
  RightOutlined,
  FireOutlined,
  AimOutlined,
} from '@ant-design/icons';

// hooks
import { useTranslation } from 'react-i18next';
import useCampaignSpellsTab from '@/hooks/campaign/detail/useCampaignSpellsTab';

// constants
import { getSchoolColor } from '@/constants/spells';

// interfaces
import type { SpellDataReturn } from '@/models/spellInterfaces';

const { Title, Text, Paragraph } = Typography;

interface CampaignSpellsTabProps {
  spells: SpellDataReturn[];
}

export default function CampaignSpellsTab({ spells }: CampaignSpellsTabProps): React.JSX.Element {

  const {
    searchQuery,
    levelFilter,
    schoolFilter,
    attackFilter,
    levelOptions,
    schoolOptions,
    attackOptions,
    filteredSpells,
    selectedSpell,
    setSearchQuery,
    setLevelFilter,
    setSchoolFilter,
    setAttackFilter,
    getLevelLabel,
    handleSelectSpell,
    handleCloseSpell,
  } = useCampaignSpellsTab(spells);

  const { t } = useTranslation();

  return (
    <div style={styles.container}>
      {/* Header Row */}
      <div className="tab-toolbar" style={styles.header}>
        <div style={styles.headerText}>
          <Title level={3} style={styles.title}>
            <ThunderboltOutlined style={{ marginRight: 8, color: 'var(--color-crimson)' }} />
            {t('campaignDetail.spells.title')}
          </Title>
          <Paragraph style={styles.subtitle}>
            {t('campaignDetail.spells.subtitle')}
          </Paragraph>
        </div>

        <div className="tab-filters" style={styles.filterGroup}>
          <Select value={levelFilter} onChange={setLevelFilter} style={styles.filterSelect} options={levelOptions} />
          <Select value={schoolFilter} onChange={setSchoolFilter} style={styles.filterSelect} options={schoolOptions} />
          <Select value={attackFilter} onChange={setAttackFilter} style={styles.attackFilterSelect} options={attackOptions} />
          <Input
            prefix={<SearchOutlined style={{ color: 'var(--color-ink-subtle)' }} />}
            placeholder={t('campaignDetail.spells.searchPlaceholder')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            allowClear
            style={styles.searchInput}
          />
        </div>
      </div>

      {/* Spells Cards Grid */}
      {filteredSpells.length > 0 ? (
        <Row gutter={[16, 16]}>
          {filteredSpells.map((spell) => {
            const schoolColor = getSchoolColor(spell.school);
            return (
              <Col xs={24} sm={12} lg={8} key={spell.id}>
                <Card
                  style={{ ...styles.spellCard, borderTop: `3px solid ${schoolColor}` }}
                  hoverable
                  onClick={() => handleSelectSpell(spell)}
                >
                  <div style={styles.cardHeader}>
                    <div
                      style={{
                        ...styles.iconWrap,
                        borderColor: schoolColor,
                        boxShadow: `0 0 12px color-mix(in srgb, ${schoolColor} 20%, transparent)`,
                      }}
                    >
                      <ThunderboltOutlined style={{ fontSize: '20px', color: schoolColor }} />
                    </div>
                    <div style={styles.headerInfo}>
                      <Title level={4} style={styles.spellName} ellipsis={{ rows: 1 }}>
                        {spell.name}
                      </Title>
                      <div style={styles.badgeRow}>
                        <Tag style={{ ...styles.levelTag, borderColor: schoolColor, color: schoolColor }}>
                          {getLevelLabel(spell.level).toUpperCase()}
                        </Tag>
                        {spell.school && (
                          <Tag color="default" style={styles.schoolTag}>
                            {spell.school.toUpperCase()}
                          </Tag>
                        )}
                        {spell.range && <Tag style={styles.rangeTag}>{spell.range}</Tag>}
                      </div>
                    </div>
                  </div>

                  {/* Attack Mechanics */}
                  {spell.attackProperties && (
                    <div style={styles.propsRow}>
                      <FireOutlined style={{ color: 'var(--color-crimson)', marginRight: 4 }} />
                      <Text style={styles.propValue}>
                        {spell.attackProperties.damages.join(' + ') || t('campaignDetail.spells.noDamage')}
                      </Text>
                      <Tag style={styles.microTag}>
                        {spell.attackProperties.requiresRangedAttackRoll
                          ? t('campaignDetail.spells.rangedAttack')
                          : t('campaignDetail.spells.meleeAttack')}
                      </Tag>
                    </div>
                  )}

                  {/* Saving Throw Mechanics */}
                  {spell.spellSaveProperties && (
                    <div style={styles.propsRow}>
                      <SafetyOutlined style={{ color: 'var(--color-info)', marginRight: 4 }} />
                      <Text style={styles.propValue}>
                        {t('campaignDetail.spells.saveShort', {
                          stat: spell.spellSaveProperties.savingThrowStat.toUpperCase(),
                        })}
                      </Text>
                    </div>
                  )}

                  <Paragraph style={styles.description} ellipsis={{ rows: 2 }}>
                    {spell.description || t('campaignDetail.spells.noDescription')}
                  </Paragraph>

                  <div style={styles.cardFooter}>
                    <Text style={styles.inspectText}>{t('campaignDetail.spells.inspectCodex')}</Text>
                    <RightOutlined style={styles.inspectArrow} />
                  </div>
                </Card>
              </Col>
            );
          })}
        </Row>
      ) : (
        <div style={styles.emptyContainer}>
          <Empty
            description={
              <div>
                <Text style={styles.emptyTitle}>{t('campaignDetail.spells.emptyTitle')}</Text>
                <Paragraph style={styles.emptySubtitle}>
                  {t('campaignDetail.spells.emptySubtitle')}
                </Paragraph>
              </div>
            }
          />
        </div>
      )}

      {/* Spell Detail Modal */}
      {selectedSpell && (
        <Modal
          open={!!selectedSpell}
          onCancel={handleCloseSpell}
          footer={null}
          centered
          width={680}
          styles={{
            mask: {
              backdropFilter: 'blur(8px)',
              backgroundColor: 'rgba(var(--color-scrim-rgb), 0.85)',
            },
            body: styles.modalBody,
          }}
        >
          <div style={styles.modalContent}>
            <div style={styles.modalHeader}>
              <div style={{ ...styles.modalIconWrap, borderColor: getSchoolColor(selectedSpell.school) }}>
                <ThunderboltOutlined style={{ fontSize: '26px', color: getSchoolColor(selectedSpell.school) }} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={styles.modalBadgeRow}>
                  <Tag
                    style={{
                      ...styles.modalLevelTag,
                      borderColor: getSchoolColor(selectedSpell.school),
                      color: getSchoolColor(selectedSpell.school),
                    }}
                  >
                    {getLevelLabel(selectedSpell.level).toUpperCase()}
                  </Tag>
                  {selectedSpell.school && (
                    <Tag color="orange" style={styles.modalTag}>
                      {selectedSpell.school.toUpperCase()}
                    </Tag>
                  )}
                </div>
                <Title level={2} style={styles.modalTitle}>
                  {selectedSpell.name}
                </Title>
              </div>
            </div>

            <Divider style={styles.modalDivider} />

            {/* Mechanics Bar */}
            <div style={styles.mechanicsBar}>
              <div style={styles.mechItem}>
                <Text style={styles.mechLabel}>{t('campaignDetail.spells.modal.level')}</Text>
                <Text style={styles.mechVal}>{getLevelLabel(selectedSpell.level)}</Text>
              </div>
              <div style={styles.mechItem}>
                <Text style={styles.mechLabel}>{t('campaignDetail.spells.modal.range')}</Text>
                <Text style={styles.mechVal}>{selectedSpell.range || '-'}</Text>
              </div>
              {selectedSpell.attackProperties && (
                <div style={styles.mechItem}>
                  <Text style={styles.mechLabel}>{t('campaignDetail.spells.modal.damage')}</Text>
                  <Text style={{ ...styles.mechVal, color: 'var(--color-crimson)' }}>
                    {selectedSpell.attackProperties.damages.join(' + ') || '-'}
                  </Text>
                </div>
              )}
              {selectedSpell.spellSaveProperties && (
                <div style={styles.mechItem}>
                  <Text style={styles.mechLabel}>{t('campaignDetail.spells.modal.savingThrow')}</Text>
                  <Text style={{ ...styles.mechVal, color: 'var(--color-info)' }}>
                    {selectedSpell.spellSaveProperties.savingThrowStat.toUpperCase()}
                  </Text>
                </div>
              )}
            </div>

            {selectedSpell.description && (
              <div style={styles.modalSection}>
                <Text style={styles.modalSectionTitle}>{t('campaignDetail.spells.modal.descriptionTitle')}</Text>
                <Paragraph style={styles.modalText}>{selectedSpell.description}</Paragraph>
              </div>
            )}

            {selectedSpell.attackProperties && (
              <div style={styles.modalSection}>
                <Text style={styles.modalSectionTitle}>
                  <AimOutlined style={{ marginRight: 6, color: 'var(--color-crimson)' }} />
                  {t('campaignDetail.spells.modal.attackTitle')}
                </Text>
                <Paragraph style={styles.modalText}>
                  {selectedSpell.attackProperties.requiresRangedAttackRoll
                    ? t('campaignDetail.spells.modal.rangedAttackDesc')
                    : t('campaignDetail.spells.modal.meleeAttackDesc')}
                </Paragraph>
                <Space size={[6, 6]} wrap>
                  {selectedSpell.attackProperties.damages.map((damage, index) => (
                    <Tag key={index} color="orange" style={styles.modalPropTag}>
                      {damage}
                    </Tag>
                  ))}
                </Space>
              </div>
            )}

            {selectedSpell.spellSaveProperties && (
              <div style={styles.modalSection}>
                <Text style={styles.modalSectionTitle}>
                  <SafetyOutlined style={{ marginRight: 6, color: 'var(--color-info)' }} />
                  {t('campaignDetail.spells.modal.saveTitle')}
                </Text>
                <Space size={[6, 6]} wrap>
                  <Tag color="blue" style={styles.modalPropTag}>
                    {t('campaignDetail.spells.modal.saveStat', {
                      stat: selectedSpell.spellSaveProperties.savingThrowStat.toUpperCase(),
                    })}
                  </Tag>
                  <Tag color="green" style={styles.modalPropTag}>
                    {t('campaignDetail.spells.modal.onSuccess', {
                      percentage: selectedSpell.spellSaveProperties.onSuccessDamagePercentage,
                    })}
                  </Tag>
                  <Tag color="red" style={styles.modalPropTag}>
                    {t('campaignDetail.spells.modal.onFail', {
                      percentage: selectedSpell.spellSaveProperties.onFailDamagePercentage,
                    })}
                  </Tag>
                </Space>
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  container: {
    padding: '4px 0 24px',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    flexWrap: 'wrap',
    gap: '16px',
    marginBottom: '20px',
  },
  headerText: {
    flex: 1,
    minWidth: '280px',
  },
  title: {
    margin: 0,
    color: 'var(--color-ink)',
    fontFamily: 'var(--font-heading)',
    fontWeight: 700,
    fontSize: '28px',
  },
  subtitle: {
    margin: '4px 0 0',
    color: 'var(--color-ink-muted)',
    fontSize: '14px',
    lineHeight: 1.5,
  },
  filterGroup: {
    display: 'flex',
    gap: '10px',
    flexWrap: 'wrap',
  },
  filterSelect: {
    width: '130px',
  },
  attackFilterSelect: {
    width: '170px',
  },
  searchInput: {
    width: '240px',
    borderRadius: '8px',
    background: 'var(--color-surface-alt)',
    borderColor: 'var(--color-border)',
    color: 'var(--color-ink)',
    height: '38px',
  },
  spellCard: {
    background: 'linear-gradient(135deg, rgba(var(--color-surface-rgb), 0.95) 0%, rgba(var(--color-surface-rgb), 0.98) 100%)',
    border: '1px solid var(--color-border)',
    borderRadius: '12px',
    padding: '4px',
    transition: 'all 0.25s ease',
    cursor: 'pointer',
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    boxShadow: '0 4px 16px rgba(var(--color-shadow-rgb), 0.11)',
  },
  cardHeader: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '12px',
    marginBottom: '10px',
  },
  iconWrap: {
    width: '42px',
    height: '42px',
    borderRadius: '10px',
    background: 'rgba(var(--color-surface-rgb), 0.9)',
    border: '1px solid var(--color-border-strong)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  headerInfo: {
    flex: 1,
    minWidth: 0,
  },
  spellName: {
    margin: '0 0 6px',
    color: 'var(--color-ink)',
    fontFamily: 'var(--font-heading)',
    fontWeight: 700,
    fontSize: '22px',
  },
  badgeRow: {
    display: 'flex',
    gap: '4px',
    flexWrap: 'wrap',
  },
  levelTag: {
    borderRadius: '4px',
    fontSize: '11px',
    fontFamily: 'var(--font-body)',
    fontWeight: 700,
    background: 'rgba(var(--color-surface-rgb), 0.8)',
    margin: 0,
  },
  schoolTag: {
    borderRadius: '4px',
    fontSize: '10.5px',
    fontFamily: 'var(--font-body)',
    margin: 0,
  },
  rangeTag: {
    background: 'rgba(var(--color-surface-rgb), 0.6)',
    border: '1px solid var(--color-border)',
    color: 'var(--color-ink-muted)',
    borderRadius: '4px',
    fontSize: '10.5px',
    margin: 0,
  },
  propsRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    marginBottom: '8px',
    flexWrap: 'wrap',
  },
  propValue: {
    fontSize: '14px',
    color: 'var(--color-ink)',
    fontWeight: 700,
    fontFamily: 'var(--font-body)',
  },
  microTag: {
    fontSize: '11px',
    padding: '0 4px',
    margin: 0,
    background: 'var(--color-surface)',
    border: '1px solid var(--color-border)',
    color: 'var(--color-bronze)',
  },
  description: {
    color: 'var(--color-ink-soft)',
    fontSize: '12.5px',
    lineHeight: 1.5,
    marginBottom: '10px',
  },
  cardFooter: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: '10px',
    borderTop: '1px solid var(--color-border)',
    marginTop: 'auto',
  },
  inspectText: {
    fontSize: '13px',
    color: 'var(--color-crimson)',
    fontFamily: 'var(--font-body)',
    letterSpacing: '0.3px',
    fontWeight: 600,
  },
  inspectArrow: {
    fontSize: '12px',
    color: 'var(--color-crimson)',
  },
  emptyContainer: {
    padding: '60px 0',
    textAlign: 'center',
  },
  emptyTitle: {
    color: 'var(--color-ink)',
    fontFamily: 'var(--font-heading)',
    fontWeight: 700,
    fontSize: '22px',
    display: 'block',
    marginBottom: '6px',
  },
  emptySubtitle: {
    color: 'var(--color-ink-muted)',
    fontSize: '14px',
    maxWidth: '400px',
    margin: '0 auto',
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
    background: 'rgba(var(--color-surface-rgb), 0.9)',
    border: '1px solid var(--color-border-strong)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  modalBadgeRow: {
    display: 'flex',
    gap: '6px',
    marginBottom: '4px',
    flexWrap: 'wrap',
  },
  modalLevelTag: {
    fontFamily: 'var(--font-body)',
    fontSize: '12px',
    fontWeight: 700,
    background: 'rgba(var(--color-surface-rgb), 0.8)',
  },
  modalTag: {
    fontFamily: 'var(--font-body)',
    fontSize: '12px',
  },
  modalTitle: {
    margin: 0,
    color: 'var(--color-ink)',
    fontFamily: 'var(--font-heading)',
    fontWeight: 700,
    fontSize: '31px',
  },
  modalDivider: {
    borderColor: 'var(--color-border)',
    margin: '4px 0',
  },
  mechanicsBar: {
    display: 'flex',
    justifyContent: 'space-around',
    background: 'rgba(var(--color-surface-rgb), 0.85)',
    border: '1px solid var(--color-border)',
    borderRadius: '8px',
    padding: '12px',
  },
  mechItem: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
  },
  mechLabel: {
    fontSize: '12px',
    color: 'var(--color-ink-muted)',
    fontFamily: 'var(--font-body)',
    textTransform: 'uppercase',
  },
  mechVal: {
    fontSize: '16px',
    color: 'var(--color-ink)',
    fontFamily: 'var(--font-body)',
    fontWeight: 700,
  },
  modalSection: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  modalSectionTitle: {
    fontFamily: 'var(--font-body)',
    fontSize: '14px',
    color: 'var(--color-ink)',
    letterSpacing: '0.5px',
    fontWeight: 700,
  },
  modalText: {
    color: 'var(--color-ink-soft)',
    fontSize: '14px',
    lineHeight: 1.6,
    margin: 0,
  },
  modalPropTag: {
    fontFamily: 'var(--font-body)',
    fontSize: '12px',
    padding: '2px 8px',
  },
};
