import { api } from "./client";

export async function getDashboard() {
  const { data } = await api.get("/dashboard");
  return data;
}

export async function getIncidents(params = {}) {
  const { data } = await api.get("/incidents", { params });
  return data;
}

export async function getPublicStatusSettings() {
  const { data } = await api.get("/settings/public-status");
  return data.settings;
}

export async function updatePublicStatusSettings(settings) {
  const { data } = await api.patch("/settings/public-status", settings);
  return data.settings;
}

export async function getPublicStatus(slug) {
  const { data } = await api.get(`/public/status/${encodeURIComponent(slug)}`);
  return data;
}
