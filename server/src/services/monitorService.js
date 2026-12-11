import mongoose from "mongoose";
import { env } from "../config/env.js";
import Monitor from "../models/Monitor.js";
import User from "../models/User.js";
import { validateUrl, UrlValidationError } from "../security/urlValidator.js";

function serviceError(status, code, message) {
  return Object.assign(new Error(message), { status, code });
}

function isDuplicateKey(error) {
  return error?.code === 11000;
}

function isCastError(error) {
  return error?.name === "CastError";
}

export function createMonitorService({
  MonitorModel = Monitor,
  UserModel = User,
  cap = env.MONITOR_CAP_PER_USER,
  urlValidator = validateUrl,
  mongo = mongoose,
} = {}) {
  const ownedMonitorFilter = (id, userId) => ({
    _id: id,
    userId,
    deletedAt: null,
  });

  return {
    async list(userId) {
      return MonitorModel.find({ userId, deletedAt: null }).sort({ createdAt: -1 });
    },

    async create(userId, input) {
      let validated;
      try {
        validated = await urlValidator(input.url);
      } catch (error) {
        if (error instanceof UrlValidationError || error?.code === "URL_NOT_ALLOWED"
          || error?.code === "DNS_RESOLUTION_FAILED") {
          throw serviceError(422, "VALIDATION_ERROR", error.message);
        }
        throw error;
      }

      const session = await mongo.startSession();
      let created;
      try {
        await session.withTransaction(async () => {
          const user = await UserModel.findOneAndUpdate(
            { _id: userId, monitorCount: { $lt: cap } },
            { $inc: { monitorCount: 1 } },
            { new: true, session },
          );
          if (!user) {
            const exists = await UserModel.exists({ _id: userId }).session(session);
            if (!exists) throw serviceError(404, "NOT_FOUND", "User not found");
            throw serviceError(409, "CONFLICT", "Monitor limit reached");
          }
          [created] = await MonitorModel.create([{
            userId,
            name: input.name,
            normalizedUrl: validated.normalizedUrl,
            intervalSeconds: input.intervalSeconds ?? 60,
            showOnStatusPage: input.showOnStatusPage ?? false,
          }], { session });
        });
      } catch (error) {
        if (isDuplicateKey(error)) {
          throw serviceError(409, "CONFLICT", "A monitor for this URL already exists");
        }
        throw error;
      } finally {
        await session.endSession();
      }
      return created;
    },

    async get(userId, id) {
      let monitor;
      try {
        monitor = await MonitorModel.findOne(ownedMonitorFilter(id, userId));
      } catch (error) {
        if (isCastError(error)) throw serviceError(404, "NOT_FOUND", "Monitor not found");
        throw error;
      }
      if (!monitor) throw serviceError(404, "NOT_FOUND", "Monitor not found");
      return monitor;
    },

    async update(userId, id, updates) {
      let monitor;
      try {
        monitor = await MonitorModel.findOneAndUpdate(
          ownedMonitorFilter(id, userId),
          { $set: updates },
          { new: true, runValidators: true },
        );
      } catch (error) {
        if (isCastError(error)) throw serviceError(404, "NOT_FOUND", "Monitor not found");
        throw error;
      }
      if (!monitor) throw serviceError(404, "NOT_FOUND", "Monitor not found");
      return monitor;
    },

    async remove(userId, id) {
      const session = await mongo.startSession();
      let removed;
      try {
        await session.withTransaction(async () => {
          removed = await MonitorModel.findOneAndUpdate(
            ownedMonitorFilter(id, userId),
            { $set: { deletedAt: new Date(), active: false } },
            { new: true, session },
          );
          if (!removed) throw serviceError(404, "NOT_FOUND", "Monitor not found");
          await UserModel.updateOne(
            { _id: userId, monitorCount: { $gt: 0 } },
            { $inc: { monitorCount: -1 } },
            { session },
          );
        });
      } catch (error) {
        if (isCastError(error)) throw serviceError(404, "NOT_FOUND", "Monitor not found");
        throw error;
      } finally {
        await session.endSession();
      }
      return removed;
    },
  };
}
