export interface CavaliLoginResponse {
  success: boolean;
  data?: any;
  status: number;
  message: string;
}

export interface CavaliApiResponse {
  success: boolean;
  data?: any;
  status: number;
  message: string;
}

export interface CavaliRequestOptions {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  endpoint: string;
  data?: any;
  apiKey?: string;
}
