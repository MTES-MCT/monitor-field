import { Spacing } from '@constants/theme'
import { useAppContext } from '@contexts/AppContext'
import { useTheme } from '@hooks/use-theme'
import { useGlobalStyle } from '@globalStyle'
import { useLocationStatus } from '@hooks/useLocationStatus'
import { locateUser } from '@utils/userPosition'
import { Image } from 'expo-image'
import { useCallback, useEffect, useRef } from 'react'
import { Pressable, StyleSheet, ToastAndroid, View } from 'react-native'
import { logSentryError } from '@utils/sentryLogger'

type LocationButtonProps = {
  onLocate: (coordinates: { longitude: number; latitude: number }) => void
}

export function LocationButton({ onLocate }: LocationButtonProps) {
  const { isLocationEnabled, isLocationGranted } = useLocationStatus()
  const { hasAutoLocatedRef } = useAppContext()
  const theme = useTheme()
  const globalStyle = useGlobalStyle()

  const isButtonDisabled = !isLocationEnabled || !isLocationGranted
  const iconTintColor = isButtonDisabled ? theme.slateGray : theme.blueGray

  const isLocatingRef = useRef(false)

  const getLocation = useCallback(async () => {
    if (!isLocationEnabled || isLocatingRef.current) return
    isLocatingRef.current = true

    try {
      onLocate(await locateUser())
    } catch (error) {
      ToastAndroid.show('Signal GPS indisponible', ToastAndroid.SHORT)
      logSentryError(error, 'Unable to retrieve current location')
    } finally {
      isLocatingRef.current = false
    }
  }, [isLocationEnabled, onLocate])

  useEffect(() => {
    if (isLocationGranted && !hasAutoLocatedRef.current) {
      hasAutoLocatedRef.current = true
      getLocation()
    }
  }, [isLocationGranted, getLocation, hasAutoLocatedRef])

  return (
    <View style={styles.wrapper}>
      <Pressable
        onPress={getLocation}
        accessibilityRole="button"
        accessibilityState={{
          disabled: isButtonDisabled
        }}
        style={[globalStyle.squareButton, { backgroundColor: theme.white }]}
      >
        <Image
          key={`${isLocationGranted}-${isLocationEnabled}`}
          source={
            !isLocationEnabled || !isLocationGranted
              ? require('@assets/icons/location-disabled.svg')
              : require('@assets/icons/location.svg')
          }
          cachePolicy="none"
          transition={0}
          style={[
            globalStyle.iconNormal,
            {
              tintColor: iconTintColor
            }
          ]}
        />
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'flex-end',
    paddingTop: Spacing.two
  }
})
