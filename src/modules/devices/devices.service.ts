import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { DevicesStore } from "./devices.store";
import * as path from 'path';
import * as fs from 'fs';
import { CONFIG_DIRECTORY_NAME, DEVICES_CONFIG_FILE_NAME, FILE_ENCODING_UTF8, DEVICES_LOG_MESSAGES, DEVICES_ERROR_MESSAGES, DEVICES_STREAM_LOG_MESSAGES, GENERATE_STREAM_NAME } from "../../common/constants/devices.constants";
import { ChannelConfig, DeviceConfig } from "./dto/device-config.dto";
import { findDeviceConfigError } from "./dto/device-config.validator";
import { DeviceRo } from "./ro/device.ro";
import { ChannelType } from "../../common/enums/channel-type.enum";
import { MediaServerService } from "../media-server/media-server.service";
import { WebhooksService } from "../webhooks/webhooks.service";

@Injectable()
export class DevicesService implements OnModuleInit, OnModuleDestroy {

    public constructor(
        private readonly devicesStore: DevicesStore,
        private readonly logger: Logger,
        private readonly mediaServerService: MediaServerService,
        private readonly webhooksService: WebhooksService,
    ) { }

    public async onModuleInit(): Promise<void> {
        this.loadDevicesConfiguration();
        await this.initializeMultimediaStreams();
    }

    public async onModuleDestroy(): Promise<void> {
        await this.cleanupMultimediaIncomingStreams();
    }

    //============for endpoints==========================
    public getAll(): DeviceRo[] {
        return this.devicesStore.getAll();
    }

    public getById(deviceId: string): DeviceRo | undefined {
        const device = this.devicesStore.getById(deviceId);
        if (!device) {
            throw new NotFoundException(DEVICES_ERROR_MESSAGES.NOT_FOUND(deviceId));
        }
        return device;
    }

    public async addDevice(deviceConfig: DeviceConfig): Promise<DeviceRo> {
        const configError = findDeviceConfigError(deviceConfig);
        if (configError) {
            throw new BadRequestException(configError);
        }
        if (this.devicesStore.getById(deviceConfig.id)) {
            throw new ConflictException(DEVICES_ERROR_MESSAGES.ALREADY_EXISTS(deviceConfig.id));
        }

        // saved before the await, so a second add of the same id gets a conflict
        const device = this.mapDevice(deviceConfig);
        this.devicesStore.save(device);
        await this.startDeviceStreams(device);
        // after the streams, so subscribers already see the playbackUrl
        this.webhooksService.notifyDevicesChanged();

        this.logger.log(DEVICES_LOG_MESSAGES.DEVICE_ADDED(device.id), DevicesService.name);
        return device;
    }

    public async removeDevice(deviceId: string): Promise<void> {
        const device = this.getById(deviceId);
        this.devicesStore.delete(deviceId);
        // only after the delete - subscribers ask for the list right away
        this.webhooksService.notifyDevicesChanged();

        // the device is gone even if Wowza is down
        try {
            await this.stopDeviceStreams(device);
        } catch (error) {
            this.logger.error(
                DEVICES_STREAM_LOG_MESSAGES.STREAM_STOP_FAILED(deviceId),
                error instanceof Error ? error.stack : String(error),
                DevicesService.name,
            );
        }

        this.logger.log(DEVICES_LOG_MESSAGES.DEVICE_REMOVED(deviceId), DevicesService.name);
    }
    //====================================================

    private mapDevice(rawDevice: DeviceConfig): DeviceRo {
        return {
            id: rawDevice.id,
            name: rawDevice.name,
            state: rawDevice.state,
            channels: rawDevice.channels.map((rawChannel) =>
                this.mapChannel(rawChannel)
            ),
        };
    }

    private mapChannel(rawChannel: ChannelConfig) {
        switch (rawChannel.type) {
            case ChannelType.MULTIMEDIA:
                return {
                    id: rawChannel.id,
                    type: rawChannel.type,
                    state: rawChannel.state,
                    sourceUrl: rawChannel.sourceUrl,
                    playbackUrl: undefined,
                }
            case ChannelType.TELEMETRY:
                return {
                    id: rawChannel.id,
                    type: rawChannel.type,
                    state: rawChannel.state,
                    kafkaTopic: rawChannel.kafkaTopic,
                    kafkaPartition: rawChannel.kafkaPartition,
                }
            default:
                this.logger.log("Undefind channel type", DevicesService.name);
        }
    }

    private loadDevicesConfiguration(): void {
        const configPath = path.resolve(process.cwd(), CONFIG_DIRECTORY_NAME, DEVICES_CONFIG_FILE_NAME);

        try {
            const filedata = fs.readFileSync(configPath, FILE_ENCODING_UTF8);

            const rawDevices: DeviceConfig[] = JSON.parse(filedata);

            const devices = rawDevices.map((rawDevice) => this.mapDevice(rawDevice));

            this.devicesStore.saveAll(devices);
            this.logger.log(DEVICES_LOG_MESSAGES.LOAD_SUCCESS(devices.length, configPath), DevicesService.name);
        }
        catch (error) {
            this.logger.error(
                DEVICES_LOG_MESSAGES.LOAD_FAILED(configPath),
                error instanceof Error ? error.stack : String(error),
                DevicesService.name,
            );
        }
    }

    //Iterates over all loaded devices and starts ingestion for multimedia channels.
    private async initializeMultimediaStreams(): Promise<void> {
        const devices = this.devicesStore.getAll();

        for (const device of devices) {
            await this.startDeviceStreams(device);
        }

        // Persist updated playback URLs back to the store
        this.devicesStore.saveAll(devices);
    }

    private async startDeviceStreams(device: DeviceRo): Promise<void> {
        if (!device.channels || !Array.isArray(device.channels)) {
            return;
        }

        for (const channel of device.channels) {
            if (channel.type === ChannelType.MULTIMEDIA && channel.sourceUrl) {
                const streamName = GENERATE_STREAM_NAME(device.id, channel.id);

                try {
                    const playbackUrl = await this.mediaServerService.startStream({
                        streamName,
                        sourceUrl: channel.sourceUrl,
                    });

                    // Assign generated playback URL to the channel instance
                    channel.playbackUrl = playbackUrl;

                    this.logger.log(
                        DEVICES_STREAM_LOG_MESSAGES.STREAM_INIT_SUCCESS(
                            device.id,
                            channel.id,
                            playbackUrl,
                        ),
                    );
                } catch (error) {
                    this.logger.error(
                        DEVICES_STREAM_LOG_MESSAGES.STREAM_INIT_FAILED(device.id, channel.id),
                        error,
                    );
                }
            }
        }
    }

    private async stopDeviceStreams(device: DeviceRo): Promise<void> {
        if (!device.channels || !Array.isArray(device.channels)) {
            return;
        }

        for (const channel of device.channels) {
            if (channel.type === ChannelType.MULTIMEDIA && channel.sourceUrl) {
                await this.mediaServerService.stopStream(GENERATE_STREAM_NAME(device.id, channel.id));
            }
        }
    }

    private async cleanupMultimediaIncomingStreams(): Promise<void> {
        this.logger.log(DEVICES_LOG_MESSAGES.CLEANUP_START, DevicesService.name);

        const devices = this.devicesStore.getAll();
        try {
            for (const device of devices) {
                await this.stopDeviceStreams(device);
            }
            this.logger.log(DEVICES_LOG_MESSAGES.CLEANUP_SUCCESS, DevicesService.name);
        }
        catch (error) {
            this.logger.error(
                DEVICES_LOG_MESSAGES.CLEANUP_FAILED(error instanceof Error ? error.stack : String(error)),
                DevicesService.name,
            );
        }
    }
}