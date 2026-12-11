import Incident from "../models/Incident.js";
import Monitor from "../models/Monitor.js";

const INCIDENT_THRESHOLD = 3;

export function createIncidentService({
  MonitorModel = Monitor,
  IncidentModel = Incident,
} = {}) {
  return {
    async recordOutcome(monitor, { success, checkedAt }, { session } = {}) {
      const currentFailures = monitor.consecutiveFailures ?? 0;
      const update = {
        lastCheckedAt: checkedAt,
        lastStatus: success ? "up" : "down",
      };

      if (success) {
        if (monitor.currentIncidentId) {
          await IncidentModel.findOneAndUpdate(
            { _id: monitor.currentIncidentId, monitorId: monitor._id, state: "open" },
            {
              $set: {
                state: "resolved",
                resolvedAt: checkedAt,
                downtimeMs: Math.max(0, checkedAt.getTime() - monitor.consecutiveFailureStartedAt.getTime()),
              },
            },
            { new: true, session },
          );
        }
        update.consecutiveFailures = 0;
        update.consecutiveFailureStartedAt = null;
        update.currentIncidentId = null;
      } else {
        const failures = currentFailures + 1;
        update.consecutiveFailures = failures;
        update.consecutiveFailureStartedAt = monitor.consecutiveFailureStartedAt ?? checkedAt;

        if (failures === INCIDENT_THRESHOLD) {
          const [incident] = await IncidentModel.create([{
            userId: monitor.userId,
            monitorId: monitor._id,
            state: "open",
            startedAt: update.consecutiveFailureStartedAt,
            openedAt: checkedAt,
          }], { session });
          update.currentIncidentId = incident._id;
        }
      }

      await MonitorModel.updateOne({ _id: monitor._id }, { $set: update }, { session });
      return update;
    },
  };
}

export default createIncidentService();
