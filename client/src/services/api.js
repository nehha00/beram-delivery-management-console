import axios from "axios";

const baseURL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const API = axios.create({
  baseURL,
  timeout: 15000,
});

API.interceptors.request.use((config) => {
  const token = localStorage.getItem("beram_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

API.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !error.config?.url?.includes("/auth/login")) {
      localStorage.removeItem("beram_token");
      localStorage.removeItem("beram_user");
      if (typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
        window.dispatchEvent(new Event("beram:unauthorized"));
      }
    }
    return Promise.reject(error);
  }
);

export const authApi = {
  login: (email, password) => API.post("/auth/login", { email, password }),
  me: () => API.get("/auth/me"),
};

export const ordersApi = {
  stats: () => API.get("/orders/stats"),
  list: (params) => API.get("/orders", { params }),
  myOrders: () => API.get("/orders/my-orders"),
  getOne: (id) => API.get(`/orders/${id}`),
  create: (payload) => API.post("/orders", payload),
  accept: (id) => API.put(`/orders/${id}/accept`),
  cancel: (id) => API.put(`/orders/${id}/cancel`),
  updateStatus: (id, status) => API.put(`/orders/${id}/status`, { status }),
};

export const ridersApi = {
  list: (params) => API.get("/riders", { params }),
  me: () => API.get("/riders/me"),
  getOne: (id) => API.get(`/riders/${id}`),
  create: (payload) => API.post("/riders", payload),
  update: (id, payload) => API.put(`/riders/${id}`, payload),
  toggleAvailability: (id, isAvailable) =>
    API.patch(`/riders/${id}/availability`, isAvailable === undefined ? {} : { isAvailable }),
  toggleMyAvailability: (isAvailable) =>
    API.patch("/riders/me/availability", isAvailable === undefined ? {} : { isAvailable }),
};

export const storesApi = {
  list: () => API.get("/stores"),
  create: (payload) => API.post("/stores", payload),
  update: (id, payload) => API.put(`/stores/${id}`, payload),
};

export const trackingApi = {
  snapshot: () => API.get("/tracking"),
};

export function getApiError(error, fallback = "Something went wrong") {
  return error?.response?.data?.message || error?.message || fallback;
}

export default API;
