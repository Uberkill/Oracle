export function createAiGuard({ maxPerHour, maxDaily, getFixture }) {
  const ipHits = new Map();
  let dailyCount = 0;
  let dayKey = new Date().toISOString().slice(0, 10);

  return function aiGuard(req, res, next) {
    const today = new Date().toISOString().slice(0, 10);
    if (today !== dayKey) {
      dayKey = today;
      dailyCount = 0;
    }

    if (req.query.demo === "1" || req.body?.demo === true) {
      return res.json({ mode: "demo", ...getFixture(req) });
    }

    const accessCode = process.env.DEMO_ACCESS_CODE;
    if (accessCode && req.headers["x-demo-access"] !== accessCode) {
      return res.json({
        mode: "demo",
        notice: "Demo access code not provided; serving cached fixture.",
        ...getFixture(req),
      });
    }

    if (dailyCount >= maxDaily) {
      return res.json({
        mode: "demo",
        notice: "Daily AI circuit breaker reached; serving cached fixture.",
        ...getFixture(req),
      });
    }

    const now = Date.now();
    const windowMs = 60 * 60 * 1000;
    const ip = req.ip || "unknown";
    const recent = (ipHits.get(ip) || []).filter((ts) => now - ts < windowMs);
    if (recent.length >= maxPerHour) {
      return res.status(429).json({
        error: "Rate limit exceeded for this IP. Use Demo Mode (?demo=1) or try again later.",
      });
    }

    recent.push(now);
    ipHits.set(ip, recent);
    dailyCount += 1;
    next();
  };
}
