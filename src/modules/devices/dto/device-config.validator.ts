import { ChannelType } from '../../../common/enums/channel-type.enum';
import { DeviceState } from '../../../common/enums/device-state.enum';
import { DEVICES_VALIDATION_MESSAGES } from '../../../common/constants/devices.constants';
import { ChannelConfig, DeviceConfig } from './device-config.dto';

const isFilledString = (value: unknown): boolean => typeof value === 'string' && value.trim().length > 0;
const isDeviceState = (value: unknown): boolean => Object.values(DeviceState).includes(value as DeviceState);

// returns what is wrong with the device, or undefined when it is valid
export function findDeviceConfigError(device: DeviceConfig): string | undefined {
    if (!isFilledString(device?.id)) { return DEVICES_VALIDATION_MESSAGES.ID_MISSING; }
    if (!isFilledString(device.name)) { return DEVICES_VALIDATION_MESSAGES.NAME_MISSING; }
    if (!isDeviceState(device.state)) { return DEVICES_VALIDATION_MESSAGES.STATE_INVALID; }
    if (!Array.isArray(device.channels)) { return DEVICES_VALIDATION_MESSAGES.CHANNELS_MISSING; }

    for (const channel of device.channels) {
        const channelError = findChannelConfigError(channel);
        if (channelError) { return channelError; }
    }
    return undefined;
}

function findChannelConfigError(channel: ChannelConfig): string | undefined {
    if (!isFilledString(channel?.id)) { return DEVICES_VALIDATION_MESSAGES.CHANNEL_ID_MISSING; }
    if (!isDeviceState(channel.state)) { return DEVICES_VALIDATION_MESSAGES.CHANNEL_STATE_INVALID(channel.id); }

    switch (channel.type) {
        case ChannelType.MULTIMEDIA:
            return isFilledString(channel.sourceUrl)
                ? undefined
                : DEVICES_VALIDATION_MESSAGES.SOURCE_URL_MISSING(channel.id);
        case ChannelType.TELEMETRY:
            return isFilledString(channel.kafkaTopic) && Number.isInteger(channel.kafkaPartition) && channel.kafkaPartition >= 0
                ? undefined
                : DEVICES_VALIDATION_MESSAGES.KAFKA_INVALID(channel.id);
        default:
            return DEVICES_VALIDATION_MESSAGES.CHANNEL_TYPE_INVALID;
    }
}
