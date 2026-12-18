import { getNewVehicles, markNewVehicle } from '~/utils/api'
import type { MarkNewVehicle, NewVehicle } from '~/types'

export type NewVehicleTab = 'pending' | 'accepted' | 'excluded'

/** 除外を先に見る (受付完了の後に除外した車両も「除外」に出す)。 */
export function newVehicleTab(vehicle: NewVehicle): NewVehicleTab {
  if (vehicle.excluded_at) return 'excluded'
  return vehicle.accepted_at ? 'accepted' : 'pending'
}

/** 新しく登録された車両の受付状況 (new-vehicles.vue)。 */
export function useNewVehicles() {
  const vehicles = ref<NewVehicle[]>([])
  const loaded = ref(false)
  const errorMessage = ref<string | null>(null)
  const savingId = ref<string | null>(null)

  const byTab = computed(() => {
    const groups: Record<NewVehicleTab, NewVehicle[]> = { pending: [], accepted: [], excluded: [] }
    for (const v of vehicles.value) groups[newVehicleTab(v)].push(v)
    return groups
  })

  async function fetchVehicles() {
    errorMessage.value = null
    try {
      vehicles.value = await getNewVehicles()
      loaded.value = true
    } catch (e) {
      errorMessage.value = `一覧を読み込めませんでした: ${e instanceof Error ? e.message : String(e)}`
    }
  }

  /** 印を付ける・外す。日時と人は backend が入れるので、書けたら一覧を取り直す。 */
  async function mark(carId: string, data: MarkNewVehicle) {
    savingId.value = carId
    errorMessage.value = null
    try {
      await markNewVehicle(carId, data)
      await fetchVehicles()
    } catch (e) {
      errorMessage.value = `保存できませんでした: ${e instanceof Error ? e.message : String(e)}`
    } finally {
      savingId.value = null
    }
  }

  return { byTab, loaded, errorMessage, savingId, fetchVehicles, mark }
}
