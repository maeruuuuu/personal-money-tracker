export type SetlistKind = 'theater' | 'event'

export interface Setlist {
  id: number
  name: string
  kind: SetlistKind
  status: 'active' | 'inactive'
  createdAt: string
  visitCount: number
  lastVisitDate: string | null
  lastTeamId?: number | null
}

export type Team = Omit<Setlist, 'kind' | 'lastTeamId'>

export interface TheaterVisit {
  id: number
  setlistId: number
  setlistName: string
  setlistKind: SetlistKind
  teamId: number | null
  teamName: string | null
  showType: string
  showTime: string | null
  date: string
  seatNumber: string
}

export interface TheaterVisitPayload {
  setlistId: number
  teamId: number | null
  showType: string
  showTime: string | null
  date: string
  seatNumber: string
  confirmDuplicate?: boolean
}

export interface TheaterRecap {
  year: number
  years: number[]
  total: number
  kindCounts: KindCounts
  previousTotal: number
  firstShow: TheaterVisit | null
  lastShow: TheaterVisit | null
  perSetlist: { setlistId: number; name: string; count: number }[]
  newSetlists: { name: string; date: string }[]
  teams: { name: string; count: number }[]
  unknownTeamCount: number
  showTypes: { value: string; label: string; count: number }[]
  specialShows: TheaterVisit[]
  times: { name: string; count: number }[]
  seatCounts: Record<string, number>
  topSeats: { seat: string; count: number }[]
  uniqueSeats: number
  newSeats: number
  seenSeats: string[]
  unseenSeats: number
  zoneCounts: number[]
  blockCounts: number[]
  averageRow: number | null
  monthCounts: number[]
  busiestMonth: number | null
  weekdayCounts: number[]
  favoriteWeekday: number | null
  longestMonthStreak: number
  longestGap: { days: number; from: string; to: string } | null
  milestones: { number: number; date: string; setlistName: string }[]
}

export interface KindCounts {
  theater: number
  event: number
}

export interface TheaterDashboard {
  year: number | null
  kind: SetlistKind | null
  kindCounts: KindCounts
  years: number[]
  total: number
  uniqueSetlists: number
  uniqueSeats: number
  seenSeats: string[]
  lastVisitDate: string | null
  perSetlist: { setlistId: number; name: string; count: number }[]
  seatCounts: Record<string, number>
  topSeats: { seat: string; count: number }[]
  rowCounts: { row: string; count: number }[]
  weekdayCounts: number[]
  timeline: { labels: string[]; counts: number[] }
  recent: TheaterVisit[]
}

interface PaginatedResponse<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export const useTheaterStore = defineStore('theater', {
  state: () => ({
    setlists: [] as Setlist[],
    teams: [] as Team[],
    recap: null as TheaterRecap | null,
    dashboard: null as TheaterDashboard | null,
    dashboardYear: null as number | null,
    dashboardKind: null as SetlistKind | null,
    pageItems: [] as TheaterVisit[],
    pageNumber: 1,
    pageSize: 20,
    pageTotal: 0,
    pageTotalPages: 1,
    paginationActive: false
  }),
  getters: {
    activeSetlists: (state) => state.setlists.filter((s) => s.status === 'active'),
    activeTeams: (state) => state.teams.filter((t) => t.status === 'active')
  },
  actions: {
    async fetchSetlists() {
      this.setlists = await useApi()<Setlist[]>('/api/theater/setlists')
    },
    async fetchTeams() {
      this.teams = await useApi()<Team[]>('/api/theater/teams')
    },
    async fetchRecap(year: number) {
      this.recap = await useApi()<TheaterRecap>('/api/theater/recap', { query: { year } })
    },
    async fetchDashboard(year: number | null = this.dashboardYear, kind: SetlistKind | null = this.dashboardKind) {
      this.dashboardYear = year
      this.dashboardKind = kind
      this.dashboard = await useApi()<TheaterDashboard>('/api/theater/dashboard', {
        query: { ...(year ? { year } : {}), ...(kind ? { kind } : {}) }
      })
    },
    async fetchPage(page = this.pageNumber, pageSize = this.pageSize) {
      this.paginationActive = true
      const res = await useApi()<PaginatedResponse<TheaterVisit>>('/api/theater/visits', {
        query: { page, pageSize }
      })
      this.pageItems = res.items
      this.pageNumber = res.page
      this.pageSize = res.pageSize
      this.pageTotal = res.total
      this.pageTotalPages = res.totalPages
    },
    async refresh() {
      const tasks: Promise<unknown>[] = [this.fetchSetlists(), this.fetchTeams(), this.fetchDashboard()]
      if (this.paginationActive) tasks.push(this.fetchPage())
      await Promise.all(tasks)
    },
    async createSetlist(payload: { name: string; kind: SetlistKind; status: 'active' | 'inactive' }) {
      await useApi()('/api/theater/setlists', { method: 'POST', body: payload })
      await this.refresh()
    },
    async updateSetlist(id: number, payload: Partial<{ name: string; kind: SetlistKind; status: 'active' | 'inactive' }>) {
      await useApi()(`/api/theater/setlists/${id}`, { method: 'PATCH', body: payload })
      await this.refresh()
    },
    async removeSetlist(id: number) {
      await useApi()(`/api/theater/setlists/${id}`, { method: 'DELETE' })
      await this.refresh()
    },
    async createTeam(payload: { name: string; status: 'active' | 'inactive' }) {
      await useApi()('/api/theater/teams', { method: 'POST', body: payload })
      await this.refresh()
    },
    async updateTeam(id: number, payload: Partial<{ name: string; status: 'active' | 'inactive' }>) {
      await useApi()(`/api/theater/teams/${id}`, { method: 'PATCH', body: payload })
      await this.refresh()
    },
    async removeTeam(id: number) {
      await useApi()(`/api/theater/teams/${id}`, { method: 'DELETE' })
      await this.refresh()
    },
    async createVisit(payload: TheaterVisitPayload) {
      await useApi()('/api/theater/visits', { method: 'POST', body: payload })
      await this.refresh()
    },
    async createVisitsBulk(items: Omit<TheaterVisitPayload, 'confirmDuplicate'>[], confirmDuplicate = false) {
      const res = await useApi()<{ inserted: number }>('/api/theater/visits/bulk', {
        method: 'POST',
        body: { items, confirmDuplicate }
      })
      await this.refresh()
      return res.inserted
    },
    async updateVisit(id: number, payload: Partial<TheaterVisitPayload>) {
      await useApi()(`/api/theater/visits/${id}`, { method: 'PATCH', body: payload })
      await this.refresh()
    },
    async removeVisit(id: number) {
      await useApi()(`/api/theater/visits/${id}`, { method: 'DELETE' })
      await this.refresh()
    }
  }
})
