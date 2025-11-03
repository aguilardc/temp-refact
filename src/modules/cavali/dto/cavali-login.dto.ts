import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class CavaliLoginDto {
  @ApiPropertyOptional({
    description: 'API Key for Cavali authentication',
    example: 'your-api-key-here',
    required: false
  })
  @IsOptional()
  @IsString()
  apiKey?: string;

  @ApiPropertyOptional({
    description: 'Client ID for OAuth2 authentication',
    example: 'your-client-id',
    required: false
  })
  @IsOptional()
  @IsString()
  client_id?: string;

  @ApiPropertyOptional({
    description: 'Client Secret for OAuth2 authentication',
    example: 'your-client-secret',
    required: false
  })
  @IsOptional()
  @IsString()
  client_secret?: string;

  @ApiPropertyOptional({
    description: 'Grant type for OAuth2',
    example: 'client_credentials',
    default: 'client_credentials',
    required: false
  })
  @IsOptional()
  @IsString()
  grant_type?: string;
}

export class CavaliLoginResponseDto {
  @ApiProperty({
    description: 'Indica si el login fue exitoso',
    example: true
  })
  success: boolean;

  @ApiProperty({
    description: 'Datos de la respuesta de autenticación',
    type: 'object',
    properties: {
      access_token: { type: 'string', example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' },
      token_type: { type: 'string', example: 'Bearer' },
      expires_in: { type: 'number', example: 3600 }
    }
  })
  data?: {
    access_token: string;
    token_type: string;
    expires_in?: number;
  };

  @ApiProperty({
    description: 'Código de estado HTTP',
    example: 200
  })
  status: number;

  @ApiProperty({
    description: 'Mensaje descriptivo del resultado',
    example: 'Login successful with preconfigured credentials'
  })
  message: string;
}
