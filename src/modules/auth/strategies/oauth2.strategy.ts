import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-oauth2';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class OAuth2Strategy extends PassportStrategy(Strategy, 'oauth2') {
  constructor(private readonly configService: ConfigService) {
    super({
      authorizationURL: 'http://localhost:3000/auth/oauth2/authorize', // Simulated
      tokenURL: 'http://localhost:3000/auth/oauth2/token', // Simulated
      clientID: configService.get<string>('OAUTH2_CLIENT_ID'),
      clientSecret: configService.get<string>('OAUTH2_CLIENT_SECRET'),
      callbackURL: configService.get<string>('OAUTH2_CALLBACK_URL'),
    });
  }

  async validate(accessToken: string, refreshToken: string, profile: any) {
    // In a real implementation, you would validate the tokens and fetch user profile
    // For simulation, we return a mock user
    return {
      id: profile.id || 'oauth_user',
      username: profile.username || 'oauth_user',
      email: profile.email || 'oauth@example.com',
      accessToken,
    };
  }
}
