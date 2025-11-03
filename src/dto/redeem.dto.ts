import { IsArray, IsNotEmpty, IsString, ArrayMinSize } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RedeemRequestDto {
  @ApiProperty({
    description: 'Lista de CIDs de facturas para procesar redeem',
    example: [
      '4b3a1125-c23f-4b02-9243-604fdbe780b8',
      '4b3a1125-c23f-4b02-9243-604fdbe780b2'
    ],
    type: [String]
  })
  @IsArray()
  @ArrayMinSize(1, { message: 'invoices debe contener al menos 1 elemento' })
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  invoices: string[];
}

export class CavaliRedeemInvoiceDto {
  @ApiProperty({
    description: 'RUC del proveedor',
    example: 20215276024
  })
  providerRuc: number;

  @ApiProperty({
    description: 'Serie de la factura',
    example: 'FANE'
  })
  series: string;

  @ApiProperty({
    description: 'Numeración de la factura',
    example: 23
  })
  numeration: number;

  @ApiProperty({
    description: 'Tipo de factura',
    example: '01'
  })
  invoiceType: string;

  paymentDetail: {
    payment: {
      number: number;
      effectiveDatePayment: string;
    }[];
  };
}

export class CavaliRedeemDto {
  @ApiProperty({
    description: 'Lista de facturas para redeem',
    type: [CavaliRedeemInvoiceDto]
  })
  invoice: CavaliRedeemInvoiceDto[];
}

export class RedeemResponseDto {
  @ApiProperty({
    description: 'Indica si la operación fue exitosa',
    example: true
  })
  success: boolean;

  @ApiProperty({
    description: 'Mensaje descriptivo del resultado',
    example: 'Redeem de facturas procesado exitosamente'
  })
  message: string;

  @ApiProperty({
    description: 'Código de estado HTTP',
    example: 200
  })
  status: number;

  @ApiProperty({
    description: 'Datos de respuesta del procesamiento',
    type: 'object'
  })
  data: {
    auditLogId: string;
    invoiceCount: number;
    failedInvoices: number;
    internalSuccess: boolean;
    idProceso: number;
    errors: Array<{
      cid: string;
      message: string;
    }>;
  };
}
