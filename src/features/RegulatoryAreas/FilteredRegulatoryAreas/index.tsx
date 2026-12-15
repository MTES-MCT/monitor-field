import BottomSheet, { BottomSheetFlatList } from '@gorhom/bottom-sheet'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useSharedValue } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTheme } from '@hooks/use-theme'
import { useAppContext, type ModalType } from '@contexts/AppContext'
import { StyleSheet, TextInput, View } from 'react-native'
import { PanelShadow, Spacing } from '@constants/theme'
import { useRouter } from 'expo-router'
import { EnvFilters } from './EnvFilters'
import { ThemedText } from '@components/Elements/Text'
import { useRegulatoryAreasList } from '../hooks/useRegulatoryAreasList'
import { useGlobalStyle } from '@globalStyle'
import { animationConfigs } from '../RegulatoryAreaDetails'
import { useBackHandler } from '@hooks/useBackHandler'
import { SearchInput } from '@components/SearchInput'
import { useRegulatoryAreaSearchQuery } from '@features/RegulatoryAreas/hooks/useRegulatoryAreaSearchQuery'

type FilteredRegulatoryAreasProps = {
  openRegulatoryAreaDetails: (origin: ModalType | undefined) => void
}

const ORIGIN = 'REGULATORY_AREAS_LIST_MODAL'
const OPENING_INDEX = 1

export const FilteredRegulatoryAreas = ({ openRegulatoryAreaDetails }: FilteredRegulatoryAreasProps) => {
  const inputRef = useRef<TextInput | null>(null)
  const theme = useTheme()
  const globalStyle = useGlobalStyle()
  const router = useRouter()
  const { activeModal, config, setActiveModal } = useAppContext()

  const insets = useSafeAreaInsets()
  const snapPoints = useMemo(() => ['25%', '66%', '99%'], [])
  const modalRef = useRef<BottomSheet>(null)
  // To reopen the list at the height it had when a REG was opened from it
  const animatedIndex = useSharedValue(-1)
  const lastOpenIndexRef = useRef(OPENING_INDEX)
  const previousActiveModalRef = useRef(activeModal)

  const { searchQuery, setSearchQuery } = useRegulatoryAreaSearchQuery()

  const closeModal = useCallback(() => {
    setActiveModal(undefined)
  }, [setActiveModal])

  useBackHandler(closeModal, activeModal === ORIGIN)

  const { flattenedRows, expandedGroup, renderRow, renderHeader, areResultsVisible } = useRegulatoryAreasList({
    onSelectRegulatoryArea: () => openRegulatoryAreaDetails(ORIGIN),
    origin: ORIGIN,
    shouldShowResults: true
  })

  const clearText = useCallback(() => setSearchQuery(undefined), [setSearchQuery])

  const focusSearchInput = useCallback(() => {
    if (activeModal === ORIGIN) {
      router.push(`/search?origin=${ORIGIN}`)
      setActiveModal(undefined)
    }
  }, [setActiveModal, router, activeModal])

  const modalStyle = useMemo(
    () => ({
      backgroundColor: theme.white,
      borderRadius: 0
    }),
    [theme.white]
  )

  const indicatorStyle = useMemo(
    () => ({
      backgroundColor: theme.lightGray
    }),
    [theme.lightGray]
  )

  useEffect(() => {
    const previousActiveModal = previousActiveModalRef.current
    previousActiveModalRef.current = activeModal

    if (previousActiveModal === ORIGIN) {
      lastOpenIndexRef.current = Math.max(0, Math.round(animatedIndex.get()))
    }

    if (activeModal === ORIGIN) {
      const isBackFromDetails = previousActiveModal === 'REGULATORY_AREA_DETAILS_MODAL'
      modalRef.current?.snapToIndex(isBackFromDetails ? lastOpenIndexRef.current : OPENING_INDEX)
    } else {
      modalRef.current?.close()
    }
  }, [activeModal, animatedIndex])

  return (
    <BottomSheet
      ref={modalRef}
      animatedIndex={animatedIndex}
      style={PanelShadow}
      snapPoints={snapPoints}
      index={-1}
      animationConfigs={animationConfigs}
      enableDynamicSizing={false}
      enablePanDownToClose={false}
      topInset={insets.top}
      handleStyle={modalStyle}
      handleIndicatorStyle={indicatorStyle}
    >
      <View style={styles.filtersWrapper}>
        <SearchInput
          ref={inputRef}
          searchText={searchQuery ?? ''}
          onClearText={clearText}
          onFocus={focusSearchInput}
          onClose={closeModal}
        />
        {config?.features?.hasRegulatoryAreasFilters && <EnvFilters />}
      </View>
      <View style={globalStyle.separator} />
      <BottomSheetFlatList
        style={{ marginBottom: Spacing.six }}
        data={areResultsVisible ? flattenedRows : []}
        extraData={expandedGroup}
        keyExtractor={item => (item.type === 'group' ? `group-${item.group}` : `area-${item.group}-${item.area.id}`)}
        renderItem={renderRow}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={
          searchQuery?.trim() ? (
            <ThemedText type="defaultItalic" themeColor="textSecondary" style={styles.emptyState}>
              Aucune réglementation ne correspond à cette recherche dans la zone affichée à l’écran.
            </ThemedText>
          ) : null
        }
      />
    </BottomSheet>
  )
}

const styles = StyleSheet.create({
  emptyState: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.four,
    textAlign: 'center'
  },
  filtersWrapper: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: Spacing.one,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.one // Added top padding for the filters dot
  },
  listContent: {
    paddingBottom: Spacing.four
  }
})
