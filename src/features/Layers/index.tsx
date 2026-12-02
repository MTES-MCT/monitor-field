import { CloseButton } from '@components/Buttons/CloseButton'
import { ThemedText } from '@components/Elements/Text'
import { Spacing } from '@constants/theme'
import { useGlobalStyle } from '@globalStyle'
import { useTheme } from '@hooks/use-theme'
import { useThemedStyles } from '@hooks/use-themed-styles'
import useMatomo from '@matomo/useMatomo'
import { Image } from 'expo-image'
import { useCallback, useState } from 'react'
import { useAppContext } from '@contexts/AppContext'
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { BASE_MAP_STORAGE_KEY, BaseMap, type BaseMapKey } from '@features/Layers/constants'
import { useMMKVString } from 'react-native-mmkv'
import { storage } from '@storage'

const BASE_MAP_OPTIONS: { image: number; key: BaseMapKey; label: string }[] = [
  { image: require('@assets/images/base_maps/light.png'), key: BaseMap.LIGHT, label: 'Clair' },
  { image: require('@assets/images/base_maps/osm.png'), key: BaseMap.OSM, label: 'Open Street Map' },
  { image: require('@assets/images/base_maps/marine.png'), key: BaseMap.SHOM, label: 'SHOM' },
  { image: require('@assets/images/base_maps/sat.png'), key: BaseMap.SATELLITE, label: 'Satellite' }
]

export function Layers() {
  const theme = useTheme()
  const styles = useThemedStyles(createStyles)
  const globalStyle = useGlobalStyle()
  const { trackEvent } = useMatomo()
  const { setWithOverlay } = useAppContext()

  const [isLayerModalOpen, setIsLayerModalOpen] = useState(false)

  const close = useCallback(() => {
    setIsLayerModalOpen(false)
    setWithOverlay(false)
  }, [setWithOverlay])

  const openLayers = () => {
    setIsLayerModalOpen(true)
    setWithOverlay(true)
  }

  const [selectedBaseMap = BaseMap.LIGHT, setSelectedBaseMap] = useMMKVString(BASE_MAP_STORAGE_KEY, storage)
  const onBasemapClick = (map: BaseMapKey) => {
    trackEvent({
      action: "Sélection d'un fond de carte",
      category: 'Fond de carte',
      name: map
    })
    setSelectedBaseMap(map)
  }

  return (
    <>
      <Pressable
        onPress={openLayers}
        accessibilityRole="button"
        accessibilityState={{ disabled: isLayerModalOpen }}
        style={StyleSheet.flatten([globalStyle.squareButton, { backgroundColor: theme.white, marginTop: Spacing.two }])}
      >
        <Image source={require('@assets/icons/ViewOnMap.svg')} style={globalStyle.iconNormal} />
      </Pressable>
      <Modal visible={isLayerModalOpen} animationType="slide" transparent onRequestClose={close}>
        <SafeAreaView style={styles.overlay}>
          <KeyboardAvoidingView behavior="padding">
            <ScrollView style={styles.modalScroll} contentContainerStyle={styles.modalWrapper}>
              <View style={styles.titleWrapper}>
                <View style={{ flex: 1 }}>
                  <ThemedText type="large">Carte</ThemedText>
                </View>
                <CloseButton onClose={close} />
              </View>
              <View style={styles.section}>
                <ThemedText type="small">Fond de carte</ThemedText>
                <View style={styles.baseMaps}>
                  {BASE_MAP_OPTIONS.map(({ key, label, image }) => {
                    const isSelected = selectedBaseMap === key

                    return (
                      <Pressable
                        key={key}
                        onPress={() => onBasemapClick(key)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: isSelected }}
                        style={styles.baseMapButton}
                      >
                        <Image
                          source={image}
                          style={[styles.baseMapImage, isSelected && styles.baseMapButtonSelected]}
                        />
                        <ThemedText style={styles.baseMapText}>{label}</ThemedText>
                      </Pressable>
                    )
                  })}
                </View>
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </>
  )
}

const createStyles = theme =>
  StyleSheet.create({
    baseMapButton: {
      overflow: 'hidden'
    },
    baseMapButtonSelected: {
      borderColor: theme.blueGray,
      borderWidth: 3
    },
    baseMapImage: {
      height: 64,
      width: 64
    },
    baseMapText: {
      color: theme.gunMetal,
      fontSize: 11,
      fontWeight: 500,
      lineHeight: 18,
      marginTop: Spacing.two,
      maxWidth: 64,
      textAlign: 'center'
    },
    baseMaps: {
      display: 'flex',
      flexDirection: 'row',
      gap: Spacing.six,
      marginBottom: Spacing.five,
      marginTop: Spacing.five,
      paddingHorizontal: Spacing.four
    },
    modalScroll: {
      backgroundColor: theme.white,
      flexGrow: 0
    },
    modalWrapper: {
      gap: Spacing.four,
      paddingBottom: Spacing.three,
      paddingTop: Spacing.three
    },
    overlay: {
      flex: 1,
      justifyContent: 'flex-end'
    },
    section: {
      paddingHorizontal: Spacing.four
    },
    separator: {
      backgroundColor: theme.lightGray,
      height: 1,
      marginTop: 48
    },
    titleWrapper: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: Spacing.two,
      marginTop: Spacing.two,
      paddingHorizontal: Spacing.four
    }
  })
