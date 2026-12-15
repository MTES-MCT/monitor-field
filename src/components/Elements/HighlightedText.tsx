import { useMemo } from 'react'
import { Text } from 'react-native'

import { useTheme } from '@hooks/use-theme'
import { getHighlightSegments } from '@domain/entities/regulatoryAreas/search/getHighlightSegments'
import { ThemedText, type ThemedTextProps } from './Text'

type HighlightedTextProps = Omit<ThemedTextProps, 'children'> & {
  children: string | null | undefined
  matchedTerms: string[] | undefined
}

export function HighlightedText({ children, matchedTerms, ...rest }: HighlightedTextProps) {
  const theme = useTheme()
  const segments = useMemo(() => getHighlightSegments(children ?? '', matchedTerms), [children, matchedTerms])

  return (
    // oxlint-disable-next-line react/jsx-props-no-spreading
    <ThemedText {...rest}>
      {segments.map((segment, index) =>
        segment.isHighlighted ? (
          // oxlint-disable-next-line react/no-array-index-key
          <Text key={index} style={{ backgroundColor: theme.goldenPoppyBorder }}>
            {segment.text}
          </Text>
        ) : (
          segment.text
        )
      )}
    </ThemedText>
  )
}
