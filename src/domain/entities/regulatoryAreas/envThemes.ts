export type EnvThemes = Record<string, string[]>

/**
 * Reads the `themes` column of an Env area, stored as JSON `{ "theme": ["sub-theme", …] }`.
 * Empty when missing or malformed, so that one bad area never breaks a list or a search.
 */
export function parseEnvThemes(themes: string | null | undefined): EnvThemes {
  if (!themes) {
    return {}
  }

  try {
    const parsed: unknown = JSON.parse(themes)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {}
    }

    return Object.fromEntries(
      Object.entries(parsed).map(([theme, subThemes]) => [
        theme,
        Array.isArray(subThemes) ? subThemes.filter((subTheme): subTheme is string => typeof subTheme === 'string') : []
      ])
    )
  } catch {
    return {}
  }
}
