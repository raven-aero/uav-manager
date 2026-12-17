import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { DevicesService } from './devices.service';
import { DeviceRo } from './ro/device.ro';
import { DeviceConfig } from './dto/device-config.dto';
import {
    DEVICE_ID_PARAM,
    DEVICE_ID_ROUTE_PARAM,
} from '../../common/constants/devices.constants';

@Controller('devices')
export class DevicesController {
    public constructor(private readonly devicesService: DevicesService) { }

    @Get()
    public getAllDevices(): DeviceRo[] {
        return this.devicesService.getAll();
    }

    @Get(DEVICE_ID_ROUTE_PARAM)
    public getDeviceById(@Param(DEVICE_ID_PARAM) deviceId: string): DeviceRo {
        return this.devicesService.getById(deviceId);
    }

    @Post()
    public addDevice(@Body() deviceConfig: DeviceConfig): Promise<DeviceRo> {
        return this.devicesService.addDevice(deviceConfig);
    }

    @Delete(DEVICE_ID_ROUTE_PARAM)
    @HttpCode(HttpStatus.NO_CONTENT)
    public removeDevice(@Param(DEVICE_ID_PARAM) deviceId: string): Promise<void> {
        return this.devicesService.removeDevice(deviceId);
    }
}