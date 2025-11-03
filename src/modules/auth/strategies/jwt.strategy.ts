import { Injectable, UnauthorizedException, Logger } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { JwtConfigService } from '../../../common/services/jwt-config.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  private readonly logger = new Logger(JwtStrategy.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly jwtConfigService: JwtConfigService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: jwtConfigService.publicKey,
      algorithms: [jwtConfigService.algorithm],
      issuer: jwtConfigService.issuer,
      audience: jwtConfigService.audience,
    });
  }

  async validate(payload: any) {
    this.logger.debug(`Validando payload JWT: ${JSON.stringify(payload)}`);
    
    if (!payload.sub || !payload.username) {
      throw new UnauthorizedException('Token con estructura inválida');
    }

    const user = {
      id: payload.sub,
      username: payload.username,
      email: payload.email,
      roles: payload.roles || ['user'],
    };

    this.logger.debug(`Usuario validado exitosamente: ${user.username}`);
    return user;
  }
}
