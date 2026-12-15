import { Image } from 'expo-image'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useCallback, useEffect, useMemo, useState } from 'react'
import * as Linking from 'expo-linking'

import { LoaderIcon } from '@components/LoaderIcon'
import { parseSeaFronts } from '@utils/parseSeaFronts'
import { useMMKVString } from 'react-native-mmkv'
import { storage } from '@storage'
import { syncRegulatoryAreas } from '@features/RegulatoryAreas/useCases/syncRegulatoryAreas'

import { ThemedText } from '@components/Elements/Text'
import { Spacing } from '@constants/theme'
import { Link, useCurrentRouteInfo, useRouter } from 'expo-router'
import { useThemedStyles } from '@hooks/use-themed-styles'
import { CloseButton } from '@components/Buttons/CloseButton'
import { useGlobalStyle } from '@globalStyle'
import daysjs from 'dayjs'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useAppContext } from '@contexts/AppContext'
import useMatomo from '@matomo/useMatomo'
import { logToSentry } from '@utils/sentryLogger'
import { getModel, getSystemVersion, getVersion } from 'react-native-device-info'
import { useBackHandler } from '@hooks/useBackHandler'
import { useProConnectAuth } from '@features/Authentication/hooks/useProConnectAuth'

const MONITOR_EMAIL = process.env.EXPO_PUBLIC_EMAIL
const VERSION = getVersion()
const TEL_MODEL = getModel()
const OS_VERSION = getSystemVersion()

export default function Settings() {
  const router = useRouter()
  const currentRouteInfo = useCurrentRouteInfo()
  const styles = useThemedStyles(createStyles)
  const globalStyle = useGlobalStyle()
  const { isRefreshingSettingsData, setIsRefreshingSettingsData } = useAppContext()
  const { trackScreenView, trackEvent, trackDownload } = useMatomo()
  const { signOut } = useProConnectAuth()

  const [isRefreshingDataLocal, setIsRefreshingDataLocal] = useState(false)
  const [selectedSeaFronts] = useMMKVString('selectedSeaFronts', storage)
  const [fishLastUpdate] = useMMKVString('fish-regulatory-areas-last-update', storage)
  const [envLastUpdate] = useMMKVString('env-regulatory-areas-last-update', storage)

  const seaFronts = useMemo(() => parseSeaFronts(selectedSeaFronts), [selectedSeaFronts])

  // Each dataset syncs on its own schedule, so the honest "last updated" is the older one.
  const oldestLastUpdate = [fishLastUpdate, envLastUpdate]
    .filter((value): value is string => !!value)
    .map(value => daysjs(value))
    .filter(date => date.isValid())
    .sort((a, b) => a.valueOf() - b.valueOf())[0]

  const formattedLastUpdateDate = oldestLastUpdate?.format('DD/MM/YYYY à HH[h]mm')

  const isRefreshing = isRefreshingDataLocal || isRefreshingSettingsData

  const refreshDataFromSettings = () => {
    setIsRefreshingDataLocal(true)
    setIsRefreshingSettingsData(true)
    refreshData().finally(() => {
      setIsRefreshingDataLocal(false)
      trackDownload({
        download: seaFronts.join(',')
      })
    })
  }

  const refreshData = async () => {
    if (isRefreshingSettingsData) {
      return
    }
    setIsRefreshingSettingsData(true)
    try {
      await syncRegulatoryAreas(seaFronts, { forceRefresh: true })
    } finally {
      setIsRefreshingSettingsData(false)
    }
  }

  const closeSettings = () => {
    router.back()
  }

  const callMonitorEmail = useCallback(async () => {
    const url = `mailto:${MONITOR_EMAIL}`
    try {
      await Linking.openURL(url)
      trackEvent({
        action: 'Mail au support',
        category: 'Support',
        name: 'Mail au support depuis la page paramètre'
      })
    } catch (error) {
      logToSentry(`Failed to open URL: ${url}`, 'error', {
        extra: {
          error,
          label: 'Settings Write Monitor Email'
        }
      })
    }
  }, [trackEvent])

  useEffect(() => {
    trackScreenView({ name: 'Page Paramètres' })
  }, [trackScreenView])

  useBackHandler(closeSettings, currentRouteInfo?.pathname.includes('/settings'))

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <View style={globalStyle.pageHeader}>
        <ThemedText type="large">Paramètres</ThemedText>
        <CloseButton onClose={closeSettings} />
      </View>
      <ScrollView>
        <View style={styles.section}>
          <ThemedText type="small">Mise à jour des données</ThemedText>
          <ThemedText type="default">Les données sont mises à jour automatiquement chaque semaine</ThemedText>
          <Pressable
            onPress={refreshDataFromSettings}
            accessibilityRole="button"
            accessibilityState={{ disabled: isRefreshing }}
            style={styles.refreshButton}
            disabled={isRefreshing}
          >
            {isRefreshing ? (
              <LoaderIcon />
            ) : (
              <Image
                source={require('@assets/icons/recurring.svg')}
                style={[globalStyle.iconNormal, styles.recurringIcon]}
              />
            )}
            <ThemedText type="defaultSans">
              {isRefreshing ? 'Mise à jour en cours...' : 'Mettre à jour maintenant'}
            </ThemedText>
          </Pressable>
          <ThemedText themeColor="slateGray" type="small" style={styles.refreshDate}>
            {formattedLastUpdateDate ? `Dernière mise à jour le ${formattedLastUpdateDate}` : 'Jamais mis à jour'}
          </ThemedText>
          <View style={globalStyle.separator} />
          <View style={styles.subSection}>
            <ThemedText type="small">Secteur de téléchargement des zones</ThemedText>
            <ThemedText type="default">
              Les réglementations ne pourront être chargées sur la carte que dans le(s) secteur(s) choisi
            </ThemedText>
            <Link href="/settings/sea-fronts" asChild>
              <Pressable
                accessibilityRole="link"
                accessibilityState={{ disabled: false }}
                style={styles.seaFrontsSelector}
              >
                <View style={{ flex: 1 }}>
                  <ThemedText type="default">Façades</ThemedText>
                  <ThemedText type="small" themeColor="slateGray" style={{ flexWrap: 'wrap' }}>
                    {selectedSeaFronts}
                  </ThemedText>
                </View>
                <Image
                  source={require('@assets/icons/chevron.svg')}
                  style={[styles.chevronIcon, globalStyle.iconSmall]}
                />
              </Pressable>
            </Link>
          </View>
          <View style={globalStyle.separator} />
        </View>
        <View style={styles.section}>
          <ThemedText type="small">Retours de bugs et suggestions</ThemedText>
          <ThemedText type="default">
            Cette application est en phase de test. N’hésitez pas à nous faire des retours avec le bouton dédié.
          </ThemedText>
          <ThemedText type="default">
            Vous pouvez également nous contacter à l’adresse suivante : {'\n'}
            <ThemedText style={globalStyle.textUnderline} type="default" onPress={callMonitorEmail}>
              {MONITOR_EMAIL}
            </ThemedText>
          </ThemedText>
        </View>
        <View style={globalStyle.separator} />
        <View style={styles.section}>
          <ThemedText type="small">Informations sur le téléphone</ThemedText>
          <ThemedText type="default">Version de l&apos;application</ThemedText>
          <ThemedText type="small">v{VERSION}</ThemedText>
          <ThemedText type="default">Version Android</ThemedText>
          <ThemedText type="small">{OS_VERSION}</ThemedText>
          <ThemedText type="default">Modèle du téléphone</ThemedText>
          <ThemedText type="small">{TEL_MODEL}</ThemedText>
        </View>
        <View style={globalStyle.separator} />
        <View style={styles.section}>
          <ThemedText type="small">Compte</ThemedText>
          <ThemedText style={globalStyle.textUnderline} type="default" onPress={signOut}>
            Se déconnecter
          </ThemedText>
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

const createStyles = theme =>
  StyleSheet.create({
    chevronIcon: {
      tintColor: theme.slateGray,
      transform: [{ rotate: '180deg' }]
    },
    header: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between',
      padding: Spacing.four
    },
    recurringIcon: {
      tintColor: theme.gunMetal
    },
    refreshButton: {
      alignItems: 'center',
      borderColor: theme.lightGray,
      borderWidth: 1,
      flexDirection: 'row',
      gap: Spacing.two,
      justifyContent: 'center',
      marginTop: Spacing.two,
      paddingVertical: Spacing.two
    },
    refreshDate: {
      fontStyle: 'italic'
    },
    seaFrontsSelector: {
      alignItems: 'center',
      borderBottomWidth: 1,
      borderColor: theme.lightGray,
      borderTopWidth: 1,
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingVertical: Spacing.four
    },
    seaFrontsSelectorText: {
      alignItems: 'center',
      flexDirection: 'column',
      gap: Spacing.two,
      justifyContent: 'space-between',
      marginLeft: Spacing.two
    },
    section: {
      gap: Spacing.two,
      paddingHorizontal: Spacing.four
    },
    subSection: {
      gap: Spacing.two
    }
  })
