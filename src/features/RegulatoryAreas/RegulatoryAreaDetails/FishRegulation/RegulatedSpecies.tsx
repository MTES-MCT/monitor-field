import { MarkdownText } from '@components/Elements/MarkdownText'
import { HighlightedText } from '@components/Elements/HighlightedText'
import type { RegulatedSpecies as RegulatedSpeciesType } from '@domain/entities/regulatoryAreas/FishRegulation'
import { View } from 'react-native'
import { formatCodeAndName } from '../../utils/fishRegulation/regulationLabels'
import { styles } from '../style'
import { type RegulationStatus, SectionTitle } from './SectionTitle'
import { useMatchedTerms } from '../useMatchedTerms'

export function RegulatedSpecies({
  regulatedSpecies,
  status
}: {
  regulatedSpecies: RegulatedSpeciesType
  status: RegulationStatus
}) {
  const matchedTerms = useMatchedTerms()
  const { allSpecies, species, speciesGroups } = regulatedSpecies

  return (
    <View style={styles.regulationBlock}>
      <SectionTitle status={status}>
        {`Espèces ${status === 'authorized' ? 'réglementées' : 'interdites'}`}
      </SectionTitle>
      {allSpecies ? (
        <HighlightedText type="default" style={styles.horizontalPadding} matchedTerms={matchedTerms}>
          Toutes les espèces
        </HighlightedText>
      ) : (
        <View style={styles.regulationList}>
          {species.map(({ code, name, remarks }, index) => (
            <View key={`${index}-${code}`} style={styles.horizontalPadding}>
              <HighlightedText type="default" matchedTerms={matchedTerms}>
                {formatCodeAndName(code, name)}
              </HighlightedText>
              {!!remarks && <MarkdownText style={styles.indented} value={remarks} matchedTerms={matchedTerms} />}
            </View>
          ))}
          {speciesGroups.map((group, index) => (
            <HighlightedText
              key={`${index}-${group}`}
              type="default"
              style={styles.horizontalPadding}
              matchedTerms={matchedTerms}
            >
              {group}
            </HighlightedText>
          ))}
        </View>
      )}
    </View>
  )
}
