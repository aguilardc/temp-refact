export interface ApiKeyValidationResult {
  isValid: boolean;
  apiKey?: any;
  error?: string;
  isInactive?: boolean;
  isIpBlocked?: boolean;
}

export interface CreateApiKeyData {
  key: string;
  clientName: string;
  email?: string;
  phone?: string;
  allowedIps?: string[]; // Ahora soporta tanto IPs como dominios
  allowAllIps?: boolean;
  isActive?: boolean;
}

export interface UpdateApiKeyData {
  clientName?: string;
  email?: string;
  phone?: string;
  allowedIps?: string[]; // Ahora soporta tanto IPs como dominios
  allowAllIps?: boolean;
  isActive?: boolean;
} 