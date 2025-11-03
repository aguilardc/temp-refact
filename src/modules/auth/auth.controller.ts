import { Controller, Post, Body, Get, UseGuards, Request, Headers } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiHeader, ApiSecurity } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { LoginRequest, BasicAuthResponse, BasicAuthVerifyResponse } from '../../interfaces/auth.interface';
import { Public } from '../../common/guards/global-jwt.guard';
import { BasicAuthGuard } from './guards/basic-auth.guard';
import { HttpStatusCode } from '../../common/http-status-codes';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('login')
  @ApiOperation({ 
    summary: 'Login with username and password',
    description: 'Authenticate using username and password to receive long-lived JWT token'
  })
  @ApiResponse({ 
    status: 200, 
    description: 'Login successful',
    schema: {
      example: {
        success: true,
        status: 200,
        message: 'Login successful - Long-lived JWT token generated',
        data: {
          access_token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
          token_type: 'Bearer',
          expires_in: '1000y',
          user: {
            id: 'admin-001',
            username: 'admin',
            email: 'admin@valux.com',
            roles: ['admin', 'api_user']
          }
        }
      }
    }
  })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  async login(@Body() loginRequest: LoginRequest) {
    return this.authService.login(loginRequest);
  }

  @Public()
  @Post('basic-login')
  @ApiOperation({ 
    summary: 'Login with Basic Auth Header',
    description: 'Authenticate using Authorization: Basic header and return the base64 token'
  })
  @ApiHeader({
    name: 'Authorization',
    description: 'Basic Auth credentials',
    required: true,
    example: 'Basic dXNlcm5hbWU6cGFzc3dvcmQ='
  })
  @ApiResponse({ 
    status: 200, 
    description: 'Login successful',
    schema: {
      example: {
        success: true,
        status: 200,
        message: 'Basic Auth login successful',
        data: {
          accessToken: 'dXNlcm5hbWU6cGFzc3dvcmQ=',
          tokenType: 'Basic'
        }
      }
    }
  })
  @ApiResponse({ status: 401, description: 'Invalid credentials or missing Authorization header' })
  async basicLogin(@Headers('authorization') authHeader: string): Promise<BasicAuthResponse> {
    if (!authHeader || !authHeader.startsWith('Basic ')) {
      return {
        success: false,
        status: HttpStatusCode.UNAUTHORIZED,
        message: 'Missing or invalid Authorization header'
      };
    }

    const token = authHeader.split(' ')[1];
    const user = await this.authService.validateBasicAuthToken(token);

    if (!user) {
      return {
        success: false,
        status: HttpStatusCode.UNAUTHORIZED,
        message: 'Invalid credentials'
      };
    }

    return {
      success: true,
      data: {
        accessToken: token,
        tokenType: 'Basic'
      },
      status: HttpStatusCode.OK,
      message: 'Basic Auth login successful'
    };
  }

  @Public()
  @UseGuards(BasicAuthGuard)
  @Get('verify-basic')
  @ApiOperation({ 
    summary: 'Verify Basic Auth token',
    description: 'Verify Basic Auth token and return user information'
  })
  @ApiHeader({
    name: 'Authorization',
    description: 'Basic Auth token',
    required: true,
    example: 'Basic dXNlcm5hbWU6cGFzc3dvcmQ='
  })
  @ApiSecurity('basic')
  @ApiResponse({ 
    status: 200, 
    description: 'Token valid',
    schema: {
      example: {
        success: true,
        status: 200,
        message: 'Basic Auth token is valid',
        data: {
          user: {
            id: 'cavali-guest',
            username: 'admin',
            email: 'cavali.guest@mgi.pe',
            roles: ['api_user']
          }
        }
      }
    }
  })
  @ApiResponse({ status: 401, description: 'Invalid or missing token' })
  async verifyBasicAuth(@Request() req): Promise<BasicAuthVerifyResponse> {
    return {
      success: true,
      data: {
        accessToken: req.headers.authorization?.split(' ')[1] || '',
        tokenType: 'Basic',
        user: req.user
      },
      status: HttpStatusCode.OK,
      message: 'Basic Auth token is valid'
    };
  }

  @Public()
  @Get('verify-basic-token')
  @ApiOperation({ 
    summary: 'Verify Basic Auth token from header',
    description: 'Verify Basic Auth token passed in Authorization header'
  })
  @ApiHeader({
    name: 'Authorization',
    description: 'Basic Auth token',
    required: true,
    example: 'Basic dXNlcm5hbWU6cGFzc3dvcmQ='
  })
  @ApiResponse({ 
    status: 200, 
    description: 'Token valid',
    schema: {
      example: {
        success: true,
        status: 200,
        message: 'Basic Auth token is valid',
        data: {
          user: {
            id: 'cavali-guest',
            username: 'admin',
            email: 'cavali.guest@mgi.pe',
            roles: ['api_user']
          }
        }
      }
    }
  })
  @ApiResponse({ status: 401, description: 'Invalid or missing token' })
  async verifyBasicToken(@Headers('authorization') authHeader: string): Promise<BasicAuthVerifyResponse> {
    if (!authHeader || !authHeader.startsWith('Basic ')) {
      return {
        success: false,
        status: HttpStatusCode.UNAUTHORIZED,
        message: 'Missing or invalid Authorization header'
      };
    }

    const token = authHeader.split(' ')[1];
    const user = await this.authService.validateBasicAuthToken(token);

    if (!user) {
      return {
        success: false,
        status: HttpStatusCode.UNAUTHORIZED,
        message: 'Invalid Basic Auth token'
      };
    }

    return {
      success: true,
      data: {
        accessToken: token,
        tokenType: 'Basic',
        user
      },
      status: HttpStatusCode.OK,
      message: 'Basic Auth token is valid'
    };
  }
}
