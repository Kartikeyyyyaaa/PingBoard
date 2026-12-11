process.env.PORT ??= "5000";
process.env.NODE_ENV ??= "test";
process.env.MONGO_URI ??= "mongodb://127.0.0.1:27017/pingboard-test";
process.env.JWT_SECRET ??= "test-secret-with-more-than-thirty-two-characters";
process.env.CLIENT_ORIGIN ??= "http://localhost:5173";
process.env.MONITOR_CAP_PER_USER ??= "20";
