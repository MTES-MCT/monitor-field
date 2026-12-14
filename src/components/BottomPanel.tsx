import { PanelShadow, Spacing } from '@constants/theme'
import { useTheme } from '@hooks/use-theme'
import type { ReactNode } from 'react'
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet } from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'

type BottomPanelProps = {
  children: ReactNode
  onClose: () => void
  visible: boolean
}

/**
 * Panel sliding from the bottom of the screen.
 * - Closes on a tap outside the panel or on the Android back button
 * - Its white background extends under the bottom safe area (navigation bar)
 */
export function BottomPanel({ children, onClose, visible }: BottomPanelProps) {
  const theme = useTheme()
  const insets = useSafeAreaInsets()

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <SafeAreaView edges={['top']} style={styles.container}>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Fermer"
          style={StyleSheet.absoluteFill}
        />
        <KeyboardAvoidingView behavior="padding">
          <ScrollView
            style={[styles.scroll, PanelShadow, { backgroundColor: theme.white }]}
            contentContainerStyle={[styles.content, { paddingBottom: Spacing.three + insets.bottom }]}
          >
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'flex-end'
  },
  content: {
    gap: Spacing.four,
    paddingTop: Spacing.three
  },
  scroll: {
    flexGrow: 0
  }
})
