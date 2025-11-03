export interface User {
  id: string;
  username: string;
  email?: string;
  roles?: string[];
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface AuthResponse {
  success: boolean;
  data?: any;
  status: number;
  message: string;
}

export interface AuthTokenData {
  accessToken: string;
  tokenType: string;
  expiresIn: string;
  user?: User;
}

export interface HmacSignatureData {
  timestamp: number;
  nonce: string;
  method: string;
  path: string;
  body: string;
}

export interface HmacSignatureResult {
  signature: string;
  timestamp: number;
  nonce: string;
}

export interface BasicAuthResponse {
  success: boolean;
  data?: BasicAuthTokenData;
  status: number;
  message: string;
}

export interface BasicAuthTokenData {
  accessToken: string;
  tokenType: string;
}

export interface BasicAuthVerifyResponse {
  success: boolean;
  data?: BasicAuthVerifyData;
  status: number;
  message: string;
}

export interface BasicAuthVerifyData {
  accessToken: string;
  tokenType: string;
  user: User;
}
