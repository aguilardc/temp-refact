import { IsNotEmpty, IsArray, IsString, ArrayMinSize } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class AddInvoiceConformityRequestDto {
  @ApiProperty({ 
    description: 'Array de CIDs de facturas para agregar conformidad (mínimo 1)', 
    example: ['4b3a1125-c23f-4b02-9243-604fdbe780b7'],
    type: [String]
  })
  @IsNotEmpty()
  @IsArray()
  @ArrayMinSize(1, { message: 'invoices debe contener al menos 1 elemento' })
  @IsString({ each: true, message: 'Cada CID debe ser una cadena de texto' })
  invoices: string[];
}

export class CavaliInvoiceConformityItemDto {
  @ApiProperty({ 
    description: 'RUC del proveedor', 
    example: 10706348731 
  })
  providerRuc: number;

  @ApiProperty({ 
    description: 'Serie de la factura', 
    example: 'E001' 
  })
  series: string;

  @ApiProperty({ 
    description: 'Numeración de la factura', 
    example: 54 
  })
  numeration: number;

  @ApiProperty({ 
    description: 'Tipo de factura', 
    example: '01' 
  })
  invoiceType: string;

  @ApiProperty({ 
    description: 'Tipo de conformidad', 
    example: 0 
  })
  conformityType: number;
}

export class CavaliAddInvoiceConformityDto {
  @ApiProperty({ 
    description: 'Detalle de facturas para conformidad',
    type: 'object'
  })
  invoiceDetail: {
    invoice: CavaliInvoiceConformityItemDto[];
  };
}
