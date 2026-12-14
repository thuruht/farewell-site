/*
  Minimal Slack Web API client for read-only flyer history scans.
  Uses the bot token from env; never logs or writes the token.
*/

const API_BASE = "https://slack.com/api";

export class SlackError extends Error {
  constructor(method, error, extra = {}) {
    super(`Slack ${method} failed: ${error}`);
    this.name = "SlackError";
    this.method = method;
    this.error = error;
    this.extra = extra;
  }
}

export function createSlackClient({
  token,
  fetchImpl = globalThis.fetch,
  base = API_BASE,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
} = {}) {
  if (!token) throw new Error("SLACK_BOT_TOKEN is required");
  if (typeof fetchImpl !== "function") throw new Error("fetch is not available");

  async function api(method, params = {}, { retries = 3 } = {}) {
    const url = new URL(`${base}/${method}`);
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, String(value));
    }

    for (let attempt = 0; attempt <= retries; attempt++) {
      const response = await fetchImpl(url, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.status === 429) {
        const retryAfter = Number(response.headers.get("retry-after") || 1);
        await sleep(Math.min(retryAfter, 30) * 1000);
        continue;
      }

      if (!response.ok) {
        throw new SlackError(method, `HTTP ${response.status}`, { status: response.status });
      }

      const data = await response.json();
      if (!data.ok) throw new SlackError(method, data.error || "unknown_error", data);
      return data;
    }

    throw new SlackError(method, "rate_limited");
  }

  async function history({ channel, oldest, latest, limit = 200, cursor } = {}) {
    return api("conversations.history", { channel, oldest, latest, limit, cursor });
  }

  async function replies({ channel, ts, limit = 200, cursor } = {}) {
    return api("conversations.replies", { channel, ts, limit, cursor });
  }

  async function historyAll({ channel, oldest, latest, limit = 200, maxPages = 50 } = {}) {
    const messages = [];
    let cursor = "";
    for (let page = 0; page < maxPages; page++) {
      const data = await history({ channel, oldest, latest, limit, cursor });
      messages.push(...(data.messages || []));
      cursor = data.response_metadata?.next_cursor || "";
      if (!cursor) break;
    }
    return messages;
  }

  async function repliesAll({ channel, ts, limit = 200, maxPages = 20 } = {}) {
    const messages = [];
    let cursor = "";
    for (let page = 0; page < maxPages; page++) {
      const data = await replies({ channel, ts, limit, cursor });
      messages.push(...(data.messages || []));
      cursor = data.response_metadata?.next_cursor || "";
      if (!cursor) break;
    }
    return messages.filter((message) => message.ts !== ts);
  }

  async function downloadFile(file) {
    const url = file.url_private_download || file.url_private;
    if (!url) throw new Error(`file ${file.id || file.name} has no private URL`);
    const response = await fetchImpl(url, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!response.ok) throw new Error(`file download failed: HTTP ${response.status}`);
    return new Uint8Array(await response.arrayBuffer());
  }

  return { api, history, historyAll, replies, repliesAll, downloadFile };
}

export function isImageFile(file) {
  return Boolean(file && typeof file.mimetype === "string" && file.mimetype.startsWith("image/"));
}

export function imageFiles(message) {
  return (message?.files || []).filter(isImageFile);
}

export function permalinkFor(message, channel, domain) {
  if (!message?.ts || !channel) return null;
  const host = domain ? `https://${domain}.slack.com` : null;
  if (!host) return null;
  return `${host}/archives/${channel}/p${String(message.ts).replace(".", "")}`;
}
