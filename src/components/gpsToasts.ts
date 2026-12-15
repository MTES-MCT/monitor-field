import { ToastAndroid } from 'react-native'

export const showSearchingGpsToast = () => ToastAndroid.show('Recherche du signal GPS…', ToastAndroid.SHORT)

export const showGpsUnavailableToast = () => ToastAndroid.show('Signal GPS indisponible', ToastAndroid.SHORT)
