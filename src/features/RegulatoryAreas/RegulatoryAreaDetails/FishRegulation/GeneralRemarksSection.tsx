import { MarkdownText } from '@components/Elements/MarkdownText'
import { styles } from '../style'
import { Section } from './Section'
import { useMatchedTerms } from '../useMatchedTerms'

export function GeneralRemarksSection({ generalRemarks }: { generalRemarks: string | undefined }) {
  const matchedTerms = useMatchedTerms()

  if (!generalRemarks) {
    return null
  }

  return (
    <Section>
      <MarkdownText style={styles.horizontalPadding} value={generalRemarks} matchedTerms={matchedTerms} />
    </Section>
  )
}
