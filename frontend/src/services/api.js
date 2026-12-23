import axios from 'axios'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api'

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
})

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('socrep_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !error.config?.url?.includes('/auth/login')) {
      localStorage.removeItem('socrep_token')
      localStorage.removeItem('socrep_user')
      if (window.location.pathname !== '/login') {
        window.dispatchEvent(new Event('socrep:unauthorized'))
      }
    }
    return Promise.reject(error)
  }
)

export const getErrorMessage = (error, fallback = 'Something went wrong. Please try again.') => {
  if (error?.response?.data?.detail) {
    const detail = error.response.data.detail
    if (typeof detail === 'string') return detail
    if (Array.isArray(detail) && detail[0]?.msg) return detail[0].msg
  }
  return error?.message || fallback
}

// --- API Modules ---
export const authApi = {
  login: (data) => apiClient.post('/auth/login', data).then((r) => r.data),
  register: (data) => apiClient.post('/auth/register', data).then((r) => r.data),
  me: () => apiClient.get('/auth/me').then((r) => r.data),
}

export const dashboardApi = {
  summary: (params) => apiClient.get('/dashboard/summary', { params }).then((r) => r.data),
  trends: (params) => apiClient.get('/dashboard/trends', { params }).then((r) => r.data),
  platforms: (params) => apiClient.get('/dashboard/platforms', { params }).then((r) => r.data),
}

export const mentionsApi = {
  list: (params) => apiClient.get('/mentions', { params }).then((r) => r.data),
  get: (id) => apiClient.get(`/mentions/${id}`).then((r) => r.data),
  create: (data) => apiClient.post('/mentions', data).then((r) => r.data),
  remove: (id) => apiClient.delete(`/mentions/${id}`).then((r) => r.data),
  importCsv: (file, brandId) => {
    const formData = new FormData()
    formData.append('file', file)
    if (brandId) formData.append('brand_id', String(brandId))
    return apiClient
      .post('/mentions/import', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data)
  },
}

export const sentimentApi = {
  summary: (params) => apiClient.get('/sentiment/summary', { params }).then((r) => r.data),
  trends: (params) => apiClient.get('/sentiment/trends', { params }).then((r) => r.data),
  analyze: (text) => apiClient.post('/sentiment/analyze', { text }).then((r) => r.data),
}

export const competitorsApi = {
  list: (params) => apiClient.get('/competitors', { params }).then((r) => r.data),
  create: (data) => apiClient.post('/competitors', data).then((r) => r.data),
  remove: (id) => apiClient.delete(`/competitors/${id}`).then((r) => r.data),
  compare: (params) => apiClient.get('/competitors/compare', { params }).then((r) => r.data),
}

export const alertsApi = {
  list: (params) => apiClient.get('/alerts', { params }).then((r) => r.data),
  updateStatus: (id, status) => apiClient.patch(`/alerts/${id}`, { status }).then((r) => r.data),
  check: (params) => apiClient.post('/alerts/check', null, { params }).then((r) => r.data),
}

export const reportsApi = {
  list: (params) => apiClient.get('/reports', { params }).then((r) => r.data),
  generate: (data) => apiClient.post('/reports/generate', data).then((r) => r.data),
  remove: (id) => apiClient.delete(`/reports/${id}`).then((r) => r.data),
  download: async (id, filename) => {
    const res = await apiClient.get(`/reports/${id}/download`, { responseType: 'blob' })
    const url = window.URL.createObjectURL(new Blob([res.data]))
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', filename)
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.URL.revokeObjectURL(url)
  },
}

export const settingsApi = {
  get: (params) => apiClient.get('/settings', { params }).then((r) => r.data),
  update: (data) => apiClient.patch('/settings', data).then((r) => r.data),
  brands: () => apiClient.get('/brands').then((r) => r.data),
  createBrand: (data) => apiClient.post('/brands', data).then((r) => r.data),
  updateIntegration: (platform, data, brandId) =>
    apiClient.patch(`/integrations/${encodeURIComponent(platform)}`, data, {
      params: brandId ? { brand_id: brandId } : undefined,
    }).then((r) => r.data),
  syncIntegration: (platform, brandId) =>
    apiClient.post(`/integrations/${encodeURIComponent(platform)}/sync`, null, {
      params: brandId ? { brand_id: brandId } : undefined,
    }).then((r) => r.data),
  notifications: () => apiClient.get('/notifications').then((r) => r.data),
  markRead: (id) => apiClient.patch(`/notifications/${id}/read`).then((r) => r.data),
  markAllRead: () => apiClient.post('/notifications/read-all').then((r) => r.data),
  resetDemo: () => apiClient.post('/demo/reset').then((r) => r.data),
}
