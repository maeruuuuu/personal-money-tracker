export interface Setlist {
  id: number
  name: string
  status: 'active' | 'inactive'
  createdAt: string
  visitCount: number
  lastVisitDate: string | null
}

export interface TheaterVisit {
  id: number
  setlistId: number
  setlistName: string
  date: string
  seatNumber: string
}

export interface TheaterDashboard {
  year: number | null
  years: number[]
  total: number
  uniqueSetlists: number
  uniqueSeats: number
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
    dashboard: null as TheaterDashboard | null,
    dashboardYear: null as number | null,
    pageItems: [] as TheaterVisit[],
    pageNumber: 1,
    pageSize: 20,
    pageTotal: 0,
    pageTotalPages: 1,
    paginationActive: false
  }),
  getters: {
    activeSetlists: (state) => state.setlists.filter((s) => s.status === 'active')
  },
  actions: {
    async fetchSetlists() {
      this.setlists = await useApi()<Setlist[]>('/api/theater/setlists')
    },
    async fetchDashboard(year: number | null = this.dashboardYear) {
      this.dashboardYear = year
      this.dashboard = await useApi()<TheaterDashboard>('/api/theater/dashboard', {
        query: year ? { year } : {}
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
      const tasks: Promise<unknown>[] = [this.fetchSetlists(), this.fetchDashboard()]
      if (this.paginationActive) tasks.push(this.fetchPage())
      await Promise.all(tasks)
    },
    async createSetlist(payload: { name: string; status: 'active' | 'inactive' }) {
      await useApi()('/api/theater/setlists', { method: 'POST', body: payload })
      await this.refresh()
    },
    async updateSetlist(id: number, payload: Partial<{ name: string; status: 'active' | 'inactive' }>) {
      await useApi()(`/api/theater/setlists/${id}`, { method: 'PATCH', body: payload })
      await this.refresh()
    },
    async removeSetlist(id: number) {
      await useApi()(`/api/theater/setlists/${id}`, { method: 'DELETE' })
      await this.refresh()
    },
    async createVisit(payload: { setlistId: number; date: string; seatNumber: string }) {
      await useApi()('/api/theater/visits', { method: 'POST', body: payload })
      await this.refresh()
    },
    async updateVisit(id: number, payload: Partial<{ setlistId: number; date: string; seatNumber: string }>) {
      await useApi()(`/api/theater/visits/${id}`, { method: 'PATCH', body: payload })
      await this.refresh()
    },
    async removeVisit(id: number) {
      await useApi()(`/api/theater/visits/${id}`, { method: 'DELETE' })
      await this.refresh()
    }
  }
})
