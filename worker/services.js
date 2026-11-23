// Thin wrappers around the Durable Object bindings.

export async function rateLimit(env, key, limit, windowSeconds) {
  const stub = env.RATE_LIMITER.get(env.RATE_LIMITER.idFromName(key));
  return stub.hit(limit, windowSeconds);
}

function hub(env) {
  return env.LEAD_HUB.get(env.LEAD_HUB.idFromName("global"));
}

export async function broadcast(env, event) {
  try {
    await hub(env).broadcast(event);
  } catch (err) {
    console.error("LeadHub broadcast failed", err);
  }
}

export function connectLive(env, request) {
  return hub(env).fetch(request);
}
