import { CloseButton } from '@components/Buttons/CloseButton'
import { ThemedText } from '@components/Elements/Text'
import { PanelShadow, Spacing } from '@constants/theme'
import { useTheme } from '@hooks/use-theme'
import type { ReactNode } from 'react'
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'

type BottomPanelProps = {
  children: ReactNode
  onClose: () => void
  title: string
  visible: boolean
}

export function BottomPanel({ children, onClose, title, visible }: BottomPanelProps) {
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
            <View style={styles.header}>
              <ThemedText type="large" style={styles.title}>
                {title}
              </ThemedText>
              <CloseButton onClose={onClose} />
            </View>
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
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    paddingHorizontal: Spacing.four
  },
  scroll: {
    flexGrow: 0
  },
  title: {
    flex: 1
  }
})
