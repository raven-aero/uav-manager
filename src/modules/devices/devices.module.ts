import { Logger, Module } from '@nestjs/common';
import { DevicesController } from './devices.controller';
import { DevicesService } from './devices.service';
import { DevicesStore } from './devices.store';
import { MediaServerModule } from '../media-server/media-server.module';
import { WebhooksModule } from '../webhooks/webhooks.module';

@Module({
    imports: [MediaServerModule, WebhooksModule],
    controllers: [DevicesController],
    providers: [DevicesService, DevicesStore, Logger],
    exports: [DevicesStore],
})
export class DevicesModule { }