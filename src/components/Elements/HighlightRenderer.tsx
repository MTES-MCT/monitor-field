import { getHighlightSegments } from '@domain/entities/regulatoryAreas/search/getHighlightSegments'
import type { ReactNode } from 'react'
import { Text, type TextStyle } from 'react-native'
import { Renderer } from 'react-native-marked'

// Markdown renderer highlighting the words found by the search (`matchedTerms`)
export class HighlightRenderer extends Renderer {
  private highlightStyle: TextStyle
  private matchedTerms: string[]

  constructor(matchedTerms: string[], highlightColor: string) {
    super()
    this.matchedTerms = matchedTerms
    this.highlightStyle = { backgroundColor: highlightColor }
  }

  override text(text: string | ReactNode[], styles?: TextStyle): ReactNode {
    return super.text(this.highlight(text), styles)
  }

  override escape(text: string, styles?: TextStyle): ReactNode {
    return super.text(this.highlight(text), styles)
  }

  override strong(children: string | ReactNode[], styles?: TextStyle): ReactNode {
    return super.strong(this.highlight(children), styles)
  }

  override em(children: string | ReactNode[], styles?: TextStyle): ReactNode {
    return super.em(this.highlight(children), styles)
  }

  override del(children: string | ReactNode[], styles?: TextStyle): ReactNode {
    return super.del(this.highlight(children), styles)
  }

  override link(children: string | ReactNode[], href: string, styles?: TextStyle, title?: string): ReactNode {
    return super.link(this.highlight(children), href, styles, title)
  }

  private highlight<T extends string | ReactNode[]>(children: T): T | ReactNode[] {
    if (typeof children !== 'string') {
      return children
    }

    return getHighlightSegments(children, this.matchedTerms).map((segment, index) =>
      segment.isHighlighted ? (
        // oxlint-disable-next-line react/no-array-index-key
        <Text key={index} style={this.highlightStyle}>
          {segment.text}
        </Text>
      ) : (
        segment.text
      )
    )
  }
}
