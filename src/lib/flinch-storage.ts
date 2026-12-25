import { createMMKV, type MMKV } from 'react-native-mmkv'

export type FlinchStorage = Pick<MMKV, 'getString' | 'set' | 'remove'>

export const flinchStorage: FlinchStorage = createMMKV({ id: 'flinch' })
