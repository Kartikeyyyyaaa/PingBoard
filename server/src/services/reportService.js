import CheckResult from "../models/CheckResult.js";
import Incident from "../models/Incident.js";
import Monitor from "../models/Monitor.js";
import User from "../models/User.js";

function notFound() {
  return Object.assign(new Error("Monitor not found"), {
    status: 404,
    code: "NOT_FOUND",
  });
}

function pageArgs({ page, limit }) {
  return { skip: (page - 1) * limit, limit };
}

function safeMonitor(monitor) {
  return {
    id: String(monitor._id),
    name: monitor.name,
    status: monitor.lastStatus,
    lastCheckedAt: monitor.lastCheckedAt ?? null,
    showOnStatusPage: monitor.showOnStatusPage,
  };
}

export function createReportService({
  MonitorModel = Monitor,
  CheckResultModel = CheckResult,
  IncidentModel = Incident,
  UserModel = User,
  clock = () => new Date(),
} = {}) {
  async function getOwnedMonitor(userId, monitorId) {
    let monitor;
    try {
      monitor = await MonitorModel.findOne({
        _id: monitorId,
        userId,
        deletedAt: null,
      });
    } catch (error) {
      if (error?.name === "CastError") throw notFound();
      throw error;
    }
    if (!monitor) throw notFound();
    return monitor;
  }

  return {
    async checks(userId, monitorId, pagination) {
      const monitor = await getOwnedMonitor(userId, monitorId);
      const { skip, limit } = pageArgs(pagination);
      const [checks, total] = await Promise.all([
        CheckResultModel.find({ monitorId: monitor._id })
          .sort({ checkedAt: -1 })
          .skip(skip)
          .limit(limit),
        CheckResultModel.countDocuments({ monitorId: monitor._id }),
      ]);
      return { checks, page: pagination.page, limit, total };
    },

    async monitorIncidents(userId, monitorId, pagination) {
      const monitor = await getOwnedMonitor(userId, monitorId);
      const { skip, limit } = pageArgs(pagination);
      const filter = { monitorId: monitor._id, userId };
      const [incidents, total] = await Promise.all([
        IncidentModel.find(filter)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit),
        IncidentModel.countDocuments(filter),
      ]);
      return { incidents, page: pagination.page, limit, total };
    },

    async incidents(userId, pagination) {
      const { skip, limit } = pageArgs(pagination);
      const filter = { userId };
      const [incidents, total] = await Promise.all([
        IncidentModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
        IncidentModel.countDocuments(filter),
      ]);
      return { incidents, page: pagination.page, limit, total };
    },

    async dashboard(userId) {
      const monitors = await MonitorModel.find({ userId, deletedAt: null })
        .sort({ createdAt: -1 });
      const since = new Date(clock().getTime() - 24 * 60 * 60 * 1000);
      const monitorIds = monitors.map(({ _id }) => _id);
      const checks = monitorIds.length
        ? await CheckResultModel.find({ monitorId: { $in: monitorIds }, checkedAt: { $gte: since } })
        : [];
      const grouped = new Map();
      for (const check of checks) {
        const key = String(check.monitorId);
        const stats = grouped.get(key) ?? { success: 0, total: 0 };
        stats.total += 1;
        if (check.success) stats.success += 1;
        grouped.set(key, stats);
      }
      const dashboardMonitors = monitors.map((monitor) => {
        const stats = grouped.get(String(monitor._id)) ?? { success: 0, total: 0 };
        return {
          ...safeMonitor(monitor),
          uptimePercent: stats.total ? (stats.success / stats.total) * 100 : null,
          checksInWindow: stats.total,
        };
      });
      const all = [...grouped.values()].reduce(
        (total, stats) => ({ total: total.total + stats.total, success: total.success + stats.success }),
        { total: 0, success: 0 },
      );
      return {
        stats: {
          monitorCount: monitors.length,
          upCount: monitors.filter((monitor) => monitor.lastStatus === "up").length,
          downCount: monitors.filter((monitor) => monitor.lastStatus === "down").length,
          sampledUptimePercent: all.total ? (all.success / all.total) * 100 : null,
        },
        monitors: dashboardMonitors,
      };
    },

    async publicSettings(userId) {
      const user = await UserModel.findById(userId);
      if (!user) throw notFound();
      return {
        enabled: user.publicStatusEnabled,
        slug: user.publicStatusSlug ?? null,
      };
    },

    async updatePublicSettings(userId, { enabled, slug }) {
      const updates = { publicStatusEnabled: enabled };
      if (slug !== undefined) updates.publicStatusSlug = slug;
      const user = await UserModel.findOneAndUpdate(
        { _id: userId },
        { $set: updates },
        { new: true, runValidators: true },
      );
      if (!user) throw notFound();
      return {
        enabled: user.publicStatusEnabled,
        slug: user.publicStatusSlug ?? null,
      };
    },

    async publicStatus(slug) {
      const user = await UserModel.findOne({
        publicStatusSlug: slug,
        publicStatusEnabled: true,
      });
      if (!user) throw notFound();
      const monitors = await MonitorModel.find({
        userId: user._id,
        deletedAt: null,
        showOnStatusPage: true,
      });
      const monitorIds = monitors.map(({ _id }) => _id);
      const incidents = monitorIds.length
        ? await IncidentModel.find({
          monitorId: { $in: monitorIds },
          userId: user._id,
        }).sort({ createdAt: -1 }).limit(20)
        : [];
      const publicMonitors = monitors.map((monitor) => ({
        id: String(monitor._id),
        name: monitor.name,
        status: monitor.lastStatus,
        lastCheckedAt: monitor.lastCheckedAt ?? null,
      }));
      const publicMonitorIdSet = new Set(monitorIds.map(String));
      const publicIncidents = incidents
        .filter((incident) => publicMonitorIdSet.has(String(incident.monitorId)))
        .map((incident) => ({
          id: String(incident._id),
          monitorId: String(incident.monitorId),
          state: incident.state,
          startedAt: incident.startedAt,
          openedAt: incident.openedAt,
          resolvedAt: incident.resolvedAt,
          downtimeMs: incident.downtimeMs,
        }));
      return { slug, monitors: publicMonitors, incidents: publicIncidents };
    },
  };
}

export default createReportService();
