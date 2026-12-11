import { api } from "./client";

export async function getMonitors() {
  const { data } = await api.get("/monitors");
  return data.monitors;
}

export async function createMonitor(values) {
  const { data } = await api.post("/monitors", values);
  return data.monitor;
}

export async function getMonitor(id) {
  const { data } = await api.get(`/monitors/${id}`);
  return data.monitor;
}

export async function updateMonitor(id, values) {
  const { data } = await api.patch(`/monitors/${id}`, values);
  return data.monitor;
}

export async function deleteMonitor(id) {
  await api.delete(`/monitors/${id}`);
}

export async function getMonitorChecks(id, params = {}) {
  const { data } = await api.get(`/monitors/${id}/checks`, { params });
  return data;
}

export async function getMonitorIncidents(id, params = {}) {
  const { data } = await api.get(`/monitors/${id}/incidents`, { params });
  return data;
}
