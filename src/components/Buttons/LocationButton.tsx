import { Spacing } from '@constants/theme'
import { useAppContext } from '@contexts/AppContext'
import { useTheme } from '@hooks/use-theme'
import { useGlobalStyle } from '@globalStyle'
import { useLocationStatus } from '@hooks/useLocationStatus'
import { showGpsUnavailableToast, showSearchingGpsToast } from '@components/gpsToasts'
import { locateUserToCenterMap, NoGpsFixError, type UserCoordinates } from '@utils/userPosition'
import { Image } from 'expo-image'
import { useCallback, useEffect, useRef } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { logSentryError } from '@utils/sentryLogger'

type LocationButtonProps = {
  onLocate: (coordinates: UserCoordinates) => void
}

function reportLocateError(error: unknown) {
  if (error instanceof NoGpsFixError) {
    showGpsUnavailableToast()
    logSentryError(error, 'Unable to retrieve current location', { diagnostics: error.diagnostics })
    return
  }
  logSentryError(error, 'Unable to center the map on the user')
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
    if (!isLocationEnabled) return
    // A search is already running and will center the map: acknowledge the tap
    if (isLocatingRef.current) {
      showSearchingGpsToast()
      return
    }
    isLocatingRef.current = true

    try {
      onLocate(await locateUserToCenterMap({ onSearching: showSearchingGpsToast }))
    } catch (error) {
      reportLocateError(error)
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
