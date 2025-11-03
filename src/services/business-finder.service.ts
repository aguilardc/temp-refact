import { HttpService } from "@nestjs/axios";
import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { lastValueFrom } from "rxjs";

export interface ISunatBusiness {
    ruc:        string;
    name:       string;
    address:    string;
    department: string;
    province:   string;
    district:   string;
    ubigeo?:     string;
}

@Injectable()
export class BusinessFinderService {
  private logger = new Logger(BusinessFinderService.name);
  private readonly url = this.configService.get<string>(
    "MGI_CORE_DATA_URL"
  );
  private readonly apiKey = this.configService.get<string>(
    "MGI_CORE_DATA_API_KEY"
  );

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService
  ) {}

  private getHeaders(): Record<string, string> {
    return {
      "x-api-key": this.apiKey,
    };
  }

  async findBusinessByRuc(rucs: string[]): Promise<ISunatBusiness[]> {
    try {
      const { status, data } = await lastValueFrom(
        this.httpService.post<ISunatBusiness[]>(`${this.url}/sunat/ruc`, { rucs }, {
          headers: this.getHeaders(),
        })
      );

      if (status !== 201 && status !== 404) {
        throw new Error(
          `Ocurrio un problema al obtener los datos de la empresa con ruc: ${rucs}`
        );
      }

      if (status === 404) {
        throw new Error(`No se encontró una empresa con ruc: ${rucs}`);
      }

      return data;
    } catch (error) {
      this.logger.error(`[ERROR][${error.message}]`);
      return [];
    }
  }
}
