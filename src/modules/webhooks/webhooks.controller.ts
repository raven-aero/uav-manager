import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { WEBHOOKS_ROUTE } from '../../common/constants/webhooks.constants';
import { WebhookRegistration } from './dto/webhook-registration.dto';
import { WebhooksService } from './webhooks.service';

@Controller(WEBHOOKS_ROUTE)
export class WebhooksController {
    public constructor(private readonly webhooksService: WebhooksService) { }

    @Post()
    @HttpCode(HttpStatus.NO_CONTENT)
    public register(@Body() registration: WebhookRegistration): void {
        this.webhooksService.register(registration?.url);
    }
}
