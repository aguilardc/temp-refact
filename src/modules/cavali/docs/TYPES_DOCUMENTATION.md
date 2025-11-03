# Cavali Module Types Documentation

## Overview

This document describes the TypeScript types and interfaces used in the Cavali integration module for type safety and consistency.

## Core Interfaces

### CavaliInvoiceXMLRequest
Main request interface for sending XML invoices to Cavali API.

```typescript
interface CavaliInvoiceXMLRequest {
  processDetail?: CavaliProcessDetail;      // Optional process details
  invoiceXMLDetail: CavaliInvoiceXMLDetail; // Required XML details
}
```

### CavaliProcessDetail
Defines process information for invoice processing.

```typescript
interface CavaliProcessDetail {
  processNumber?: number; // Optional process number (1-9999999999)
}
```

### CavaliInvoiceXMLDetail
Contains the XML invoice data.

```typescript
interface CavaliInvoiceXMLDetail {
  invoiceXML: CavaliInvoiceXMLItem[]; // Array of XML items
}
```

### CavaliInvoiceXMLItem
Individual XML invoice item structure.

```typescript
interface CavaliInvoiceXMLItem {
  name: string;      // File name
  fileXml: string;   // Base64 encoded XML content
  idowner1?: string; // Optional additional field 1
  idowner2?: string; // Optional additional field 2
}
```

## Response Interfaces

### CavaliInvoiceXMLResponse
Response from XML invoice processing.

```typescript
interface CavaliInvoiceXMLResponse {
  success: boolean;
  data: any;
  status: number;
  message: string;
}
```

### CavaliInvoiceXMLGenericResponse
Generic response for XML operations.

```typescript
interface CavaliInvoiceXMLGenericResponse {
  success: boolean;
  data: any;
  status: number;
  message: string;
}
```

## Header Interfaces

### CavaliHeaders
Headers with authentication for API requests.

```typescript
interface CavaliHeaders extends Record<string, string> {
  [HTTP_HEADERS.X_API_KEY]: string;     // API Key
  [HTTP_HEADERS.AUTHORIZATION]: string;  // Bearer token
  [HTTP_HEADERS.CONTENT_TYPE]: string;   // Content type
}
```

### CavaliBasicHeaders
Basic headers without authentication.

```typescript
interface CavaliBasicHeaders extends Record<string, string> {
  [HTTP_HEADERS.X_API_KEY]: string;   // API Key
  [HTTP_HEADERS.CONTENT_TYPE]: string; // Content type
}
```

### CavaliMaskedHeaders
Headers with sensitive data masked for logging.

```typescript
interface CavaliMaskedHeaders extends Record<string, string> {
  [HTTP_HEADERS.X_API_KEY]: string;     // "***masked***"
  [HTTP_HEADERS.AUTHORIZATION]: string;  // "Bearer ***"
  [HTTP_HEADERS.CONTENT_TYPE]: string;   // Actual content type
}
```

## DTOs (Data Transfer Objects)

### AddInvoiceXMLDto
DTO for receiving XML invoice data from API requests.

```typescript
class AddInvoiceXMLDto {
  processDetail?: ProcessDetailDto;      // Optional process details
  invoiceXMLDetail: InvoiceXMLDetailDto; // Required XML details
}
```

### ProcessDetailDto
DTO for process details with validation.

```typescript
class ProcessDetailDto {
  @IsOptional()
  @IsNumber()
  processNumber?: number; // 1-9999999999
}
```

### InvoiceXMLDetailDto
DTO for XML details with validation.

```typescript
class InvoiceXMLDetailDto {
  @IsArray()
  @ValidateNested({ each: true })
  invoiceXML: InvoiceXMLDto[]; // Array of validated XML items
}
```

### InvoiceXMLDto
DTO for individual XML items with validation.

```typescript
class InvoiceXMLDto {
  @IsString()
  name: string;           // File name
  
  @IsString()
  @IsBase64()
  fileXml: string;        // Base64 encoded XML
}
```

## Type Compatibility

### DTO to Interface Mapping

The DTOs are designed to be compatible with the service interfaces:

- `AddInvoiceXMLDto` → `CavaliInvoiceXMLRequest`
- `ProcessDetailDto` → `CavaliProcessDetail`
- `InvoiceXMLDetailDto` → `CavaliInvoiceXMLDetail`
- `InvoiceXMLDto` → `CavaliInvoiceXMLItem`

### Optional Properties

All optional properties in DTOs are reflected in the corresponding interfaces:

- `processDetail` is optional in both DTO and interface
- `processNumber` is optional in both DTO and interface
- `idowner1` and `idowner2` are optional in the interface

## Usage Examples

### Service Method Signature

```typescript
async addInvoiceXML(
  requestData: CavaliInvoiceXMLRequest
): Promise<CavaliInvoiceXMLResponse>
```

### Controller Usage

```typescript
@Post('add-invoice-xml')
async addInvoiceXML(
  @Body() invoiceData: AddInvoiceXMLDto
) {
  return this.cavaliService.addInvoiceXML(invoiceData);
}
```

### Header Creation

```typescript
const headers: CavaliHeaders = {
  [HTTP_HEADERS.X_API_KEY]: this.defaultApiKey,
  [HTTP_HEADERS.AUTHORIZATION]: `Bearer ${accessToken}`,
  [HTTP_HEADERS.CONTENT_TYPE]: CAVALI_HEADERS.DEFAULT[HTTP_HEADERS.CONTENT_TYPE],
};
```

## Security Considerations

- All sensitive data in headers is masked when logging
- API keys are never exposed in debug logs
- Types ensure proper data validation at compile time
- DTOs provide runtime validation through class-validator

## Best Practices

1. **Always use typed interfaces** instead of `any`
2. **Use DTOs for API input validation**
3. **Use interfaces for internal service communication**
4. **Mask sensitive data in logs**
5. **Keep types consistent across the module** 