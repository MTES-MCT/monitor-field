import { parseEnvThemes } from '../envThemes'

describe('parseEnvThemes', () => {
  it('reads the themes and their sub-themes', () => {
    expect(parseEnvThemes('{"Mouillage": ["ZMEL", "Bouée"], "Pêche": []}')).toEqual({
      Mouillage: ['ZMEL', 'Bouée'],
      Pêche: []
    })
  })

  it('is empty when missing or malformed', () => {
    expect(parseEnvThemes(undefined)).toEqual({})
    expect(parseEnvThemes('')).toEqual({})
    expect(parseEnvThemes('Thème')).toEqual({})
    expect(parseEnvThemes('["Thème"]')).toEqual({})
  })

  it('ignores sub-themes that are not texts', () => {
    expect(parseEnvThemes('{"Mouillage": "ZMEL", "Pêche": ["Loisir", 3]}')).toEqual({
      Mouillage: [],
      Pêche: ['Loisir']
    })
  })
})
