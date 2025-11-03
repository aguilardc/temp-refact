import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { CavaliLoginDto } from './dto/cavali-login.dto';
import { AddInvoiceInformationDto } from './dto/add-invoice-information.dto';
import { AddInvoiceXMLDto } from './dto/add-invoice-xml.dto';
import { CavaliTransferAccountantDto } from './dto/transfer-accountant.dto';
import { CavaliAddInvoiceConformityDto } from './dto/add-invoice-conformity.dto';
import { CavaliRedeemDto } from '../../dto/redeem.dto';
import { GetSunatInvoiceDto } from './dto/get-sunat-invoice.dto';
import { InvoiceInformationValidatorService } from './services/invoice-information-validator.service';
import { StartACVValidatorService } from './services/start-acv-validator.service';
import { GetProcessValidatorService } from './services/get-process-validator.service';
import { CavaliHttpService } from './services/cavali-http.service';
import { CavaliAuthService } from './services/cavali-auth.service';
import { CavaliError, ValidationError } from '../../common/errors';
import { HttpStatusCode } from '../../common/http-status-codes';
import { CavaliLoginResponse } from '../../interfaces/cavali.interface';
import { CavaliAddInvoiceInformationResponse } from './interfaces/add-invoice-information.interface';
import { CavaliAddInvoiceXMLResponse } from './interfaces/add-invoice-xml.interface';
import { CavaliTransferAccountantResponse } from './interfaces/transfer-accountant-response.interface';
import { CavaliStartACVResponse } from './interfaces/start-acv.interface';
import { GetProcessRequestDto } from './dto/get-process.dto';
import { CavaliGetProcessResponse } from './interfaces/get-process.interface';
import { CavaliRequestConfig } from './interfaces/cavali-request.interface';
import { 
  CAVALI_ENDPOINTS, 
  CAVALI_HEADERS, 
  CAVALI_OAUTH, 
  CAVALI_ENV_VARS, 
  CAVALI_DEFAULT_URLS 
} from './constants';
import { HTTP_HEADERS, maskApiKey } from '../../common/constants/http.constants';

@Injectable()
export class CavaliService {
  private readonly logger = new Logger(CavaliService.name);
  private readonly tokenUrl: string;
  private readonly baseUrl: string;
  private readonly defaultApiKey: string;

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
    private readonly invoiceValidator: InvoiceInformationValidatorService,
    private readonly startACVValidator: StartACVValidatorService,
    private readonly getProcessValidator: GetProcessValidatorService,
    private readonly cavaliHttpService: CavaliHttpService,
    private readonly authService: CavaliAuthService,
  ) {
    this.tokenUrl = this.configService.get<string>(CAVALI_ENV_VARS.TOKEN_URL, CAVALI_DEFAULT_URLS.QAE);
    this.baseUrl = this.configService.get<string>(CAVALI_ENV_VARS.BASE_URL, CAVALI_DEFAULT_URLS.QAE);
    this.defaultApiKey = this.configService.get<string>(CAVALI_ENV_VARS.API_KEY);
  }

  private isSuccessStatusCode(statusCode: number): boolean {
    return statusCode >= 200 && statusCode < 300;
  }

  private validateCavaliResultCode(responseData: any): void {
    if (!responseData) {
      return;
    }

    const resultCode = responseData.resultCode ?? responseData.addInvoiceInformationResponse?.resultCode;
    
    if (resultCode !== undefined && resultCode !== '0' && resultCode !== 0) {
      this.logger.error(`Cavali returned error resultCode: ${resultCode}`, responseData);
      throw new CavaliError(
        'Información o datos incorrectos',
        HttpStatusCode.BAD_REQUEST,
        responseData
      );
    }
  }

  async login(loginData?: CavaliLoginDto): Promise<CavaliLoginResponse> {
    this.logger.log('Attempting Cavali login with preconfigured credentials...');
    
    // Use environment variables for credentials, allow override from loginData
    const apiKey = loginData?.apiKey ?? this.defaultApiKey;
    const clientId = loginData?.client_id ?? this.configService.get<string>(CAVALI_ENV_VARS.CLIENT_ID);
    const clientSecret = loginData?.client_secret ?? this.configService.get<string>(CAVALI_ENV_VARS.CLIENT_SECRET);
    const grantType = loginData?.grant_type ?? this.configService.get<string>(CAVALI_ENV_VARS.GRANT_TYPE) ?? CAVALI_OAUTH.GRANT_TYPE;

    this.logger.log(`CAVALI LOGIN PARAMS: { apiKey: ${maskApiKey(apiKey)}, client_id: ${clientId}, client_secret: ${clientSecret ? '***' : ''}, grant_type: ${grantType} }`);

    if (!apiKey) {
      throw new ValidationError('API Key is required for Cavali authentication');
    }

    if (!clientId || !clientSecret) {
      throw new ValidationError('Client ID and Client Secret are required for Cavali authentication. Please configure CAVALI_CLIENT_ID and CAVALI_CLIENT_SECRET in environment variables.');
    }

    try {
      const headers = {
        [HTTP_HEADERS.X_API_KEY]: apiKey,
        ...CAVALI_HEADERS.AUTH_TOKEN,
      };

      // Prepare form data with preconfigured credentials
      const formData = new URLSearchParams();
      formData.append('client_id', clientId);
      formData.append('client_secret', clientSecret);
      formData.append('grant_type', grantType);

      this.logger.log(`Sending POST login request to Cavali with client_id: ${clientId}`);

      const response = await firstValueFrom(
        this.httpService.post(
          `${this.tokenUrl}${CAVALI_ENDPOINTS.AUTH.TOKEN}`,
          formData.toString(),
          { headers }
        )
      );

      this.logger.debug(`Cavali login response status code: ${response.status}`);
      
      if (!this.isSuccessStatusCode(response.status)) {
        this.logger.error(`Cavali login failed with status ${response.status}:`, response.data);
        throw new CavaliError(
          response.data?.message ?? `Authentication failed with status ${response.status}`,
          response.status,
          response.data
        );
      }

      this.logger.log('Cavali POST login successful');
      return {
        success: true,
        data: response.data,
        status: response.status,
        message: 'Login successful with preconfigured credentials',
      };
    } catch (error) {
      this.logger.error('Cavali POST login failed', error.message);
      if (error.response) {
        this.logger.error('Response status:', error.response.status);
        this.logger.error('Response data:', JSON.stringify(error.response.data, null, 2));
        this.logger.error('Response headers:', JSON.stringify(error.response.headers, null, 2));
      }
      throw new CavaliError(
        error.response?.data?.message ?? error.message ?? 'Failed to authenticate with Cavali',
        error.response?.status ?? HttpStatusCode.INTERNAL_SERVER_ERROR,
        error.response?.data ?? error
      );
    }
  }

  async addInvoiceInformation(
    invoiceData: AddInvoiceInformationDto, 
    accessToken?: string
  ): Promise<CavaliAddInvoiceInformationResponse> {
    const config: CavaliRequestConfig = {
      endpoint: CAVALI_ENDPOINTS.FACTRACK.ADD_INVOICE_INFORMATION,
      method: 'PUT',
      data: invoiceData,
      accessToken,
      validator: (data) => this.invoiceValidator.validateInvoiceInformation(data),
      logMessage: 'Información adicional de facturas enviada exitosamente a Cavali',
    };

    return this.cavaliHttpService.makeRequest(config);
  }

  async addInvoiceXML(
    invoiceData: AddInvoiceXMLDto, 
    accessToken?: string
  ): Promise<CavaliAddInvoiceXMLResponse> {
    const config: CavaliRequestConfig = {
      endpoint: CAVALI_ENDPOINTS.FACTRACK.ADD_INVOICE_XML,
      method: 'POST',
      data: invoiceData,
      accessToken,
      logMessage: 'Archivos XML enviados exitosamente a Cavali',
    };

    return this.cavaliHttpService.makeRequest(config);
  }

  async getSunatInvoice(
    invoiceData: GetSunatInvoiceDto, 
    accessToken?: string
  ): Promise<any> {
    const config: CavaliRequestConfig = {
      endpoint: CAVALI_ENDPOINTS.FACTRACK.GET_SUNAT_INVOICE,
      method: 'POST',
      data: invoiceData,
      accessToken,
      logMessage: 'Consulta de facturas SUNAT enviada exitosamente a Cavali',
    };

    return this.cavaliHttpService.makeRequest(config);
  }

  async transferAccountant(
    transferData: CavaliTransferAccountantDto, 
    accessToken: string
  ): Promise<CavaliTransferAccountantResponse> {
    const config: CavaliRequestConfig = {
      endpoint: CAVALI_ENDPOINTS.FACTRACK.TRANSFER_ACCOUNTANT,
      method: 'PUT',
      data: transferData,
      accessToken,
      logMessage: 'Transferencias contables procesadas exitosamente',
    };

    return this.cavaliHttpService.makeRequest(config);
  }

  async addInvoiceConformity(
    conformityData: CavaliAddInvoiceConformityDto,
    accessToken: string
  ): Promise<any> {
    const config: CavaliRequestConfig = {
      endpoint: CAVALI_ENDPOINTS.FACTRACK.ADD_INVOICE_CONFORMITY,
      method: 'PUT',
      data: conformityData,
      accessToken,
      logMessage: 'Conformidad de facturas procesada exitosamente',
    };

    return this.cavaliHttpService.makeRequest(config);
  }

  async redeem(
    redeemData: CavaliRedeemDto,
    accessToken: string
  ): Promise<any> {
    const config: CavaliRequestConfig = {
      endpoint: CAVALI_ENDPOINTS.FACTRACK.REDEEM,
      method: 'PUT',
      data: redeemData,
      accessToken,
      logMessage: 'Redeem de facturas procesado exitosamente',
    };

    return this.cavaliHttpService.makeRequest(config);
  }

  async startACV(
    acvData: any, 
    accessToken?: string
  ): Promise<CavaliStartACVResponse> {
    const config: CavaliRequestConfig = {
      endpoint: CAVALI_ENDPOINTS.FACTRACK.START_ACV,
      method: 'PUT',
      data: acvData,
      accessToken,
      validator: (data) => this.startACVValidator.validateTransformedACVData(data),
      logMessage: 'Proceso de anotación de cuenta iniciado exitosamente en Cavali',
    };

    return this.cavaliHttpService.makeRequest(config);
  }

  async getProcess(
    processData: GetProcessRequestDto, 
    accessToken?: string
  ): Promise<CavaliGetProcessResponse> {
    const config: CavaliRequestConfig = {
      endpoint: CAVALI_ENDPOINTS.FACTRACK.GET_PROCESS,
      method: 'POST',
      data: processData,
      accessToken,
      validator: (data) => this.getProcessValidator.validateGetProcessRequest(data),
      logMessage: 'Proceso consultado exitosamente en Cavali',
    };

    return this.cavaliHttpService.makeRequest(config);
  }

  async startACVMock(
    acvData: any, 
    accessToken?: string
  ): Promise<CavaliStartACVResponse> {
    this.logger.log('Iniciando proceso de anotación de cuenta (ACV) MOCK en Cavali...');
    
    try {
      this.logger.debug('Validating ACV data...');
      const validatedData = this.startACVValidator.validateTransformedACVData(acvData);
      this.logger.debug('ACV validation passed');
      
      this.logger.debug('MOCK - Payload que se enviaría a Cavali:', JSON.stringify(validatedData, null, 2));
      this.logger.debug('MOCK - Invoice count:', validatedData.invoiceDetail?.invoice?.length || 0);

      const mockResponse = {
        status: 200,
        response: {
          idProceso: 4376215,
          resultCode: 0,
          message: "El proceso se inicio correctamente"
        }
      };

      this.logger.log('MOCK - Proceso de anotación de cuenta iniciado exitosamente en Cavali');
      this.logger.debug('MOCK - Respuesta simulada:', JSON.stringify(mockResponse, null, 2));
      
      return {
        success: true,
        data: mockResponse,
        status: mockResponse.status,
        message: 'Proceso de anotación de cuenta iniciado exitosamente en Cavali (MOCK)',
        rawResponse: mockResponse,
      };
    } catch (error) {
      this.logger.error('MOCK - Error al iniciar proceso de anotación de cuenta en Cavali:', error.message);
      
      if (error.name === 'ValidationError' || error.constructor.name === 'ValidationError') {
        throw error;
      }
      
      throw new CavaliError(
        error.message ?? 'Error al iniciar proceso de anotación de cuenta en Cavali (MOCK)',
        HttpStatusCode.INTERNAL_SERVER_ERROR,
        error
      );
    }
  }

  async addInvoiceConformityMock(
    conformityData: CavaliAddInvoiceConformityDto,
    accessToken?: string
  ): Promise<any> {
    this.logger.log('Iniciando proceso de conformidad de facturas MOCK en Cavali...');
    
    try {
      this.logger.debug('MOCK - Payload que se enviaría a Cavali:', JSON.stringify(conformityData, null, 2));
      this.logger.debug('MOCK - Invoice count:', conformityData.invoiceDetail?.invoice?.length || 0);

      const mockResponse = {
        status: 200,
        response: {
          idProceso: 4376167,
          resultCode: 0,
          message: "El proceso se inicio correctamente"
        }
      };

      this.logger.log('MOCK - Proceso de conformidad de facturas iniciado exitosamente en Cavali');
      this.logger.debug('MOCK - Respuesta simulada:', JSON.stringify(mockResponse, null, 2));
      
      return {
        success: true,
        data: mockResponse,
        status: mockResponse.status,
        message: 'Proceso de conformidad de facturas iniciado exitosamente en Cavali (MOCK)',
        rawResponse: mockResponse,
      };
    } catch (error) {
      this.logger.error('MOCK - Error al iniciar proceso de conformidad de facturas en Cavali:', error.message);
      
      if (error.name === 'ValidationError' || error.constructor.name === 'ValidationError') {
        throw error;
      }
      
      throw new CavaliError(
        error.message ?? 'Error al iniciar proceso de conformidad de facturas en Cavali (MOCK)',
        HttpStatusCode.INTERNAL_SERVER_ERROR,
        error
      );
    }
  }

  async redeemMock(
    redeemData: CavaliRedeemDto,
    accessToken?: string
  ): Promise<any> {
    this.logger.log('Iniciando proceso de redeem de facturas MOCK en Cavali...');
    
    try {
      this.logger.debug('MOCK - Payload que se enviaría a Cavali:', JSON.stringify(redeemData, null, 2));
      this.logger.debug('MOCK - Invoice count:', redeemData.invoice?.length || 0);

      const mockResponse = {
        status: 200,
        response: {
          idProceso: 4376167,
          resultCode: 0,
          message: "El proceso se inicio correctamente"
        }
      };

      this.logger.log('MOCK - Proceso de redeem de facturas iniciado exitosamente en Cavali');
      this.logger.debug('MOCK - Respuesta simulada:', JSON.stringify(mockResponse, null, 2));
      
      return {
        success: true,
        data: mockResponse,
        status: mockResponse.status,
        message: 'Proceso de redeem de facturas iniciado exitosamente en Cavali (MOCK)',
        rawResponse: mockResponse,
      };
    } catch (error) {
      this.logger.error('MOCK - Error al iniciar proceso de redeem de facturas en Cavali:', error.message);
      
      if (error.name === 'ValidationError' || error.constructor.name === 'ValidationError') {
        throw error;
      }
      
      throw new CavaliError(
        error.message ?? 'Error al iniciar proceso de redeem de facturas en Cavali (MOCK)',
        HttpStatusCode.INTERNAL_SERVER_ERROR,
        error
      );
    }
  }

  // Método genérico mantenido por compatibilidad con código existente
  async makeGenericRequest(
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    endpoint: string,
    data?: any,
    apiKey?: string,
  ): Promise<any> {
    const config: CavaliRequestConfig = {
      endpoint,
      method,
      data,
      requiresAuth: false,
      logMessage: `${method} request exitoso`,
    };

    return this.cavaliHttpService.makeRequest(config);
  }
}
