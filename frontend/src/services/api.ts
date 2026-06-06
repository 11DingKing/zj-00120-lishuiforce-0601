import axios from "axios";
import { useAuthStore } from "../store/authStore";

const api = axios.create({
  baseURL: "/api",
  timeout: 10000,
});

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      useAuthStore.getState().logout();
      window.location.href = "/login";
    }
    return Promise.reject(error);
  },
);

export const authAPI = {
  login: (data: { username: string; password: string }) =>
    api.post("/auth/login", data).then((res) => res.data),
  register: (data: {
    username: string;
    password: string;
    name: string;
    phone: string;
    role: string;
  }) => api.post("/auth/register", data).then((res) => res.data),
  me: () => api.get("/auth/me").then((res) => res.data),
  logout: () => api.post("/auth/logout").then((res) => res.data),
};

export const enterpriseAPI = {
  createProfile: (data: any) =>
    api.post("/enterprise/profile", data).then((res) => res.data),
  getProfile: () => api.get("/enterprise/profile").then((res) => res.data),
  updateProfile: (data: any) =>
    api.put("/enterprise/profile", data).then((res) => res.data),
  list: (params?: any) =>
    api.get("/enterprise", { params }).then((res) => res.data),
};

export const serviceItemAPI = {
  list: (params?: any) =>
    api.get("/service-items", { params }).then((res) => res.data),
  get: (id: number) => api.get(`/service-items/${id}`).then((res) => res.data),
  create: (data: any) =>
    api.post("/service-items", data).then((res) => res.data),
  update: (id: number, data: any) =>
    api.put(`/service-items/${id}`, data).then((res) => res.data),
  delete: (id: number) =>
    api.delete(`/service-items/${id}`).then((res) => res.data),
};

export const applicationAPI = {
  create: (data: { serviceItemId: number; submittedMaterials: any[] }) =>
    api.post("/applications", data).then((res) => res.data),
  list: (params?: any) =>
    api.get("/applications", { params }).then((res) => res.data),
  get: (id: number) => api.get(`/applications/${id}`).then((res) => res.data),
  accept: (id: number, data?: any) =>
    api.post(`/applications/${id}/accept`, data).then((res) => res.data),
  rejectMaterial: (id: number, data: any) =>
    api
      .post(`/applications/${id}/reject-material`, data)
      .then((res) => res.data),
  resubmitMaterial: (id: number, data: any) =>
    api
      .post(`/applications/${id}/resubmit-material`, data)
      .then((res) => res.data),
  supplementLackMaterial: (id: number, data: any) =>
    api
      .post(`/applications/${id}/supplement-lack-material`, data)
      .then((res) => res.data),
  startParallelCountersign: (id: number, data: any) =>
    api
      .post(`/applications/${id}/start-parallel-countersign`, data)
      .then((res) => res.data),
  approveParallelCountersign: (id: number, recordId: number, data: any) =>
    api
      .post(
        `/applications/${id}/approve-parallel-countersign/${recordId}`,
        data,
      )
      .then((res) => res.data),
  transfer: (id: number, data: any) =>
    api.post(`/applications/${id}/transfer`, data).then((res) => res.data),
  approveStep: (id: number, data?: any) =>
    api.post(`/applications/${id}/approve-step`, data).then((res) => res.data),
  complete: (id: number, data?: any) =>
    api.post(`/applications/${id}/complete`, data).then((res) => res.data),
  reject: (id: number, data: any) =>
    api.post(`/applications/${id}/reject`, data).then((res) => res.data),
  evaluate: (id: number, data: any) =>
    api.post(`/applications/${id}/evaluate`, data).then((res) => res.data),
  getEvaluation: (id: number) =>
    api.get(`/applications/${id}/evaluation`).then((res) => res.data),
};

export const statsAPI = {
  dashboard: () => api.get("/stats/dashboard").then((res) => res.data),
  trend: (params?: any) =>
    api.get("/stats/trend", { params }).then((res) => res.data),
};

export default api;
