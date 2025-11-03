import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './strategies/jwt.strategy';
import { ApiKeyGuard } from './guards/api-key.guard';
import { BasicAuthGuard } from './guards/basic-auth.guard';
import { HybridAuthGuard } from './guards/hybrid-auth.guard';
import { JwtConfigService } from '../../common/services/jwt-config.service';
import { ApiKeyModule } from '../api-key.module';

@Module({
  imports: [
    ConfigModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    ApiKeyModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const jwtConfigService = new JwtConfigService(configService);
        
        jwtConfigService.validateConfiguration();
        jwtConfigService.logConfiguration();
        
        return {
          privateKey: jwtConfigService.privateKey,
          publicKey: jwtConfigService.publicKey,
          signOptions: jwtConfigService.getSignOptions(),
          verifyOptions: jwtConfigService.getVerifyOptions(),
        };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService, 
    JwtStrategy,
    ApiKeyGuard,
    BasicAuthGuard,
    HybridAuthGuard,
    JwtConfigService
  ],
  exports: [
    AuthService, 
    JwtModule, 
    ApiKeyGuard,
    BasicAuthGuard,
    HybridAuthGuard,
    JwtConfigService
  ],
})
export class AuthModule {}
