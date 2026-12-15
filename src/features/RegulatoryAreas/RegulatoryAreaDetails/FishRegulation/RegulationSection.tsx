import { MarkdownText } from '@components/Elements/MarkdownText'
import type { ReactNode } from 'react'
import { styles } from '../style'
import { Section } from './Section'
import { useMatchedTerms } from '../useMatchedTerms'

export function RegulationSection({
  children,
  otherInfo
}: {
  children: ReactNode
  otherInfo: string | null | undefined
}) {
  const matchedTerms = useMatchedTerms()

  return (
    <Section>
      {children}
      {!!otherInfo && <MarkdownText style={styles.horizontalPadding} value={otherInfo} matchedTerms={matchedTerms} />}
    </Section>
  )
}
