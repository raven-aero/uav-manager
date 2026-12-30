export const WEBHOOKS_ROUTE = 'webhooks';
export const WEBHOOK_TIMEOUT_MS = 5000;
export const WEBHOOK_ALLOWED_PROTOCOLS = ['http:', 'https:'];

export const WEBHOOK_EVENTS = {
    DEVICES_CHANGED: 'devices-changed',
} as const;

export const WEBHOOK_HTTP = {
    METHOD: 'POST',
    HEADERS: { 'Content-Type': 'application/json' },
} as const;

export const WEBHOOKS_ERROR_MESSAGES = {
    URL_INVALID: 'url must be a full http or https address.',
    NOT_REGISTERED: (url: string) => `Webhook '${url}' is not registered.`,
} as const;

export const WEBHOOKS_LOG_MESSAGES = {
    REGISTERED: (url: string, count: number) => `Webhook registered: ${url} (${count} registered)`,
    UNREGISTERED: (url: string, count: number) => `Webhook removed: ${url} (${count} registered)`,
    NOTIFYING: (event: string, count: number) => `Sending '${event}' to ${count} webhooks`,
    BAD_STATUS: (url: string, status: number) => `Webhook ${url} answered with status ${status}`,
    SEND_FAILED: (url: string, reason: string) => `Webhook ${url} could not be reached: ${reason}`,
} as const;
