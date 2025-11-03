import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuditLog, AuditLogSchema } from '../schemas/audit-log.schema';
import { AuditLogService } from '../services/audit-log.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: AuditLog.name, schema: AuditLogSchema }
    ]),
  ],
  controllers: [],
  providers: [AuditLogService],
  exports: [AuditLogService, MongooseModule],
})
export class AuditLogModule {}
