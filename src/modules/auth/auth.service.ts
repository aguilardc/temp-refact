import { Injectable, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { ValidationError, AuthError } from '../../common/errors';
import { HttpStatusCode } from '../../common/http-status-codes';
import { 
  User, 
  LoginRequest, 
  AuthResponse, 
  AuthTokenData 
} from '../../interfaces/auth.interface';
import { JwtConfigService } from '../../common/services/jwt-config.service';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly adminUser: User;
  private readonly adminPassword: string;

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly jwtConfigService: JwtConfigService,
  ) {
    // Cargar credenciales de administrador desde variables de entorno
    const username = this.configService.get<string>('AUTH_USERNAME');
    const password = this.configService.get<string>('AUTH_PASSWORD');

    if (!username || !password) {
      throw new Error('AUTH_USERNAME y AUTH_PASSWORD deben estar configurados en las variables de entorno');
    }

    this.adminUser = {
      id: 'cavali-guest',
      username,
      email: 'cavali.guest@mgi.pe',
      roles: ['api_user'],
    };

    this.adminPassword = password;
    
    this.logger.log(`Usuario administrador configurado: ${username} (ID: cavali-guest)`);
  }

  private async validateUser(username: string, password: string): Promise<User | null> {
    if (username === this.adminUser.username && password === this.adminPassword) {
      return this.adminUser;
    }
    return null;
  }

  async validateUserForBasicAuth(username: string, password: string): Promise<User | null> {
    return this.validateUser(username, password);
  }

  generateBasicAuthToken(username: string, password: string): string {
    const credentials = `${username}:${password}`;
    return Buffer.from(credentials).toString('base64');
  }

  async validateBasicAuthToken(token: string): Promise<User | null> {
    try {
      const credentials = Buffer.from(token, 'base64').toString('utf-8');
      const [username, password] = credentials.split(':');
      
      if (!username || !password) {
        return null;
      }
      
      return this.validateUser(username, password);
    } catch (error) {
      this.logger.error(`Error validating Basic Auth token: ${error.message}`);
      return null;
    }
  }

  async login(loginRequest: LoginRequest): Promise<AuthResponse> {
    this.logger.log(`Intento de inicio de sesión para usuario: ${loginRequest.username}`);
    
    if (!loginRequest.username || !loginRequest.password) {
      throw new ValidationError('Usuario y contraseña son requeridos');
    }
    
    const user = await this.validateUser(loginRequest.username, loginRequest.password);
    
    if (!user) {
      this.logger.warn(`Inicio de sesión fallido para usuario: ${loginRequest.username}`);
      throw new AuthError('Credenciales inválidas', HttpStatusCode.UNAUTHORIZED);
    }

    // Crear payload JWT con estructura consistente
    const now = Math.floor(Date.now() / 1000);
    const payload = {
      sub: user.id,
      username: user.username,
      email: user.email,
      roles: user.roles,
      iat: now,
    };

    // Generar JWT usando la configuración centralizada
    const accessToken = this.jwtService.sign(payload, {
      privateKey: this.jwtConfigService.privateKey,
      algorithm: this.jwtConfigService.algorithm,
      issuer: this.jwtConfigService.issuer,
      audience: this.jwtConfigService.audience,
      expiresIn: this.jwtConfigService.expiresIn,
    } as any);

    const tokenData: AuthTokenData = {
      accessToken: accessToken,
      tokenType: 'Bearer',
      expiresIn: this.jwtConfigService.expiresIn,
    };

    this.logger.log(`Inicio de sesión exitoso para usuario: ${loginRequest.username}. Token expira en: ${this.jwtConfigService.expiresIn}`);
    
    return {
      success: true,
      data: tokenData,
      status: HttpStatusCode.OK,
      message: `Inicio de sesión exitoso - Token JWT generado (expira en ${this.jwtConfigService.expiresIn})`,
    };
  }
}
