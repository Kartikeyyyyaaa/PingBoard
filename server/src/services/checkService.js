import http from "node:http";
import https from "node:https";
import mongoose from "mongoose";
import { performance } from "node:perf_hooks";
import CheckResult from "../models/CheckResult.js";
import Incident from "../models/Incident.js";
import Monitor from "../models/Monitor.js";
import { validateUrl } from "../security/urlValidator.js";
import { createIncidentService } from "./incidentService.js";

const MAX_RESPONSE_BYTES = 64 * 1024;

function boundedFailureReason(error) {
  if (error?.code === "ETIMEDOUT" || error?.code === "ESOCKETTIMEDOUT"
    || error?.name === "TimeoutError") return "timeout";
  if (["ENOTFOUND", "EAI_AGAIN", "ENODATA", "DNS_RESOLUTION_FAILED"].includes(error?.code)) {
    return "dns_error";
  }
  return "connection_error";
}

export function createHttpProbe({ requestHttp = http.request, requestHttps = https.request } = {}) {
  return function probe(url, { lookup, timeoutMs }) {
    const transport = url.protocol === "https:" ? requestHttps : requestHttp;
    return new Promise((resolve) => {
      const started = performance.now();
      let completed = false;
      let receivedBytes = 0;
      let timer;
      let statusCode = null;
      const finish = (result) => {
        if (completed) return;
        completed = true;
        clearTimeout(timer);
        resolve({
          statusCode,
          responseTimeMs: Math.max(0, Math.round(performance.now() - started)),
          ...result,
        });
      };

      let req;
      try {
        req = transport({
          protocol: url.protocol,
          hostname: url.hostname.replace(/^\[|\]$/g, ""),
          port: url.port || undefined,
          path: `${url.pathname}${url.search}`,
          method: "GET",
          lookup,
          headers: { "user-agent": "PingBoard-Monitor/1.0", accept: "*/*" },
        }, (res) => {
          statusCode = res.statusCode ?? null;
          res.on("data", (chunk) => {
            receivedBytes += chunk.length;
            if (receivedBytes > MAX_RESPONSE_BYTES) {
              finish({ success: statusCode >= 200 && statusCode < 300, failureReason: statusCode >= 200 && statusCode < 300 ? null : "http_error" });
              res.destroy();
            }
          });
          res.on("end", () => {
            const success = statusCode >= 200 && statusCode < 300;
            finish({ success, failureReason: success ? null : "http_error" });
          });
          res.on("error", (error) => finish({ success: false, failureReason: boundedFailureReason(error) }));
        });
      } catch (error) {
        finish({ success: false, failureReason: boundedFailureReason(error) });
        return;
      }

      req.on("error", (error) => finish({ success: false, failureReason: boundedFailureReason(error) }));
      timer = setTimeout(() => {
        const error = Object.assign(new Error("Probe timed out"), { code: "ETIMEDOUT" });
        finish({ success: false, failureReason: boundedFailureReason(error) });
        req.destroy(error);
      }, timeoutMs);
      req.end();
    });
  };
}

export function createCheckService({
  MonitorModel = Monitor,
  CheckResultModel = CheckResult,
  IncidentModel = Incident,
  urlValidator = validateUrl,
  probe = createHttpProbe(),
  mongo = mongoose,
} = {}) {
  const incidentService = createIncidentService({ MonitorModel, IncidentModel });

  return {
    async checkMonitor(monitor) {
      const checkedAt = new Date();
      let probeResult;
      try {
        const validated = await urlValidator(monitor.normalizedUrl);
        const url = new URL(validated.normalizedUrl);
        probeResult = await probe(url, { lookup: validated.lookup, timeoutMs: monitor.timeoutMs });
      } catch (error) {
        probeResult = {
          statusCode: null,
          responseTimeMs: 0,
          success: false,
          failureReason: error?.code === "DNS_RESOLUTION_FAILED" ? "dns_error" : "connection_error",
        };
      }
      const result = {
        monitorId: monitor._id,
        checkedAt,
        success: probeResult.success,
        statusCode: probeResult.statusCode ?? null,
        responseTimeMs: probeResult.responseTimeMs,
        failureReason: probeResult.failureReason ?? null,
      };

      const session = mongo ? await mongo.startSession() : null;
      try {
        if (session) {
          await session.withTransaction(async () => {
            await CheckResultModel.create([result], { session });
            await incidentService.recordOutcome(monitor, result, { session });
          });
        } else {
          await CheckResultModel.create(result);
          await incidentService.recordOutcome(monitor, result);
        }
      } finally {
        if (session) await session.endSession();
      }
      return result;
    },
  };
}

export default createCheckService();
