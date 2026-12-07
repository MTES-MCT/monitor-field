import { Fonts, Spacing } from '@constants/theme'
import { useTheme } from '@hooks/use-theme'
import { useMemo } from 'react'
import { type StyleProp, View, type ViewStyle } from 'react-native'
import { type MarkedStyles, useMarkdown } from 'react-native-marked'
import { HighlightRenderer } from './HighlightRenderer'

const LINK_COLOR = '#295EDB'

// `<Markdown>` renders a FlatList, which cannot be nested in a ScrollView.
export function MarkdownText({
  matchedTerms,
  style,
  value
}: {
  matchedTerms?: string[]
  style?: StyleProp<ViewStyle>
  value: string
}) {
  const theme = useTheme()

  const options = useMemo(() => {
    const text = { color: theme.text, fontFamily: Fonts.sansMedium, fontSize: 16, lineHeight: 24 }
    const styles: MarkedStyles = {
      em: { ...text, fontFamily: Fonts.sansItalic, fontStyle: 'normal' },
      li: text,
      link: { ...text, color: LINK_COLOR, fontStyle: 'normal', textDecorationLine: 'underline' },
      paragraph: { paddingVertical: 0 },
      strong: { ...text, fontFamily: Fonts.sansBold, fontWeight: 'normal' },
      text
    }
    return {
      renderer: matchedTerms?.length ? new HighlightRenderer(matchedTerms, theme.goldenPoppyBorder) : undefined,
      styles,
      theme: { colors: { border: theme.lightGray, code: theme.cultured, link: LINK_COLOR, text: theme.text } }
    }
  }, [matchedTerms, theme])

  const elements = useMarkdown(value, options)

  return <View style={[{ gap: Spacing.two }, style]}>{elements}</View>
}
