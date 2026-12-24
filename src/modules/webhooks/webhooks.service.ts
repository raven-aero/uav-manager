import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import {
    WEBHOOK_ALLOWED_PROTOCOLS,
    WEBHOOK_EVENTS,
    WEBHOOK_HTTP,
    WEBHOOK_TIMEOUT_MS,
    WEBHOOKS_ERROR_MESSAGES,
    WEBHOOKS_LOG_MESSAGES,
} from '../../common/constants/webhooks.constants';

@Injectable()
export class WebhooksService {
    private readonly logger = new Logger(WebhooksService.name);
    private readonly registeredUrls = new Set<string>();

    public register(url: string): void {
        const webhookUrl = this.parseUrl(url);
        this.registeredUrls.add(webhookUrl);
        this.logger.log(WEBHOOKS_LOG_MESSAGES.REGISTERED(webhookUrl, this.registeredUrls.size));
    }

    public unregister(url: string): void {
        const webhookUrl = this.parseUrl(url);
        if (!this.registeredUrls.delete(webhookUrl)) {
            throw new NotFoundException(WEBHOOKS_ERROR_MESSAGES.NOT_REGISTERED(webhookUrl));
        }
        this.logger.log(WEBHOOKS_LOG_MESSAGES.UNREGISTERED(webhookUrl, this.registeredUrls.size));
    }

    public notifyDevicesChanged(): void {
        this.logger.log(WEBHOOKS_LOG_MESSAGES.NOTIFYING(WEBHOOK_EVENTS.DEVICES_CHANGED, this.registeredUrls.size));
        for (const url of this.registeredUrls) {
            void this.send(url, WEBHOOK_EVENTS.DEVICES_CHANGED);
        }
    }

    private async send(url: string, event: string): Promise<void> {
        try {
            const response = await fetch(url, {
                method: WEBHOOK_HTTP.METHOD,
                headers: WEBHOOK_HTTP.HEADERS,
                body: JSON.stringify({ event }),
                signal: AbortSignal.timeout(WEBHOOK_TIMEOUT_MS),
            });

            if (!response.ok) {
                this.logger.error(WEBHOOKS_LOG_MESSAGES.BAD_STATUS(url, response.status));
            }
        } catch (error) {
            this.logger.error(
                WEBHOOKS_LOG_MESSAGES.SEND_FAILED(url, error instanceof Error ? error.message : String(error)),
            );
        }
    }

    private parseUrl(url: string): string {
        if (!URL.canParse(url)) {
            throw new BadRequestException(WEBHOOKS_ERROR_MESSAGES.URL_INVALID);
        }

        const parsedUrl = new URL(url);
        if (!WEBHOOK_ALLOWED_PROTOCOLS.includes(parsedUrl.protocol)) {
            throw new BadRequestException(WEBHOOKS_ERROR_MESSAGES.URL_INVALID);
        }
        return parsedUrl.href;
    }
}
