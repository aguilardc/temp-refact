export interface WebhookReceivePayload {
  MENSAJEREQ: IMessageReq;
}

export interface IMessageReq {
  INTEGREQ: Integreq;
}

export interface Integreq {
  CABECERA: IHeader;
  DETALLE: IDetail;
}

export interface IHeader {
  actionCode: string;
  actionDate: string;
  actionTime: string;
  applicationCode: string;
  applicationUser: string;
  processDetail: ProcessDetail;
}

export interface ProcessDetail {
  applicationSource: number;
  idProcess: string;
}

export interface IDetail {
  DATOS: IData;
}

export interface IData {
  invoiceTrackingRequest: InvoiceTrackingRequest;
}

export interface InvoiceTrackingRequest {
  invoice: Invoice[];
}

export interface Invoice {
  processNumber?: number;
  providerRuc: string;
  series: string;
  numeration: number;
  authorizationNumber?: string;
  invoiceType: string;
  resultCode: string;
  resultMessage: string;
  invoiceRetry?: number;
  invoiceState?: number;
  businessName?: string;
  providerUbigeoCode?: string;
  providerAddress?: string;
  acqRuc?: string;
  acqFullName?: string;
  acqUbigeoCode?: string;
  acqAddress?: string;
  acqPhoneNumber?: string;
  acqEmail?: string;
  acqContactName?: string;
  registerDate?: string;
  acqNotificationDate?: string;
  reliableNotification?: number;
  deliverDateInvoice?: string;
  sunatResponse?: number;
  acvDate?: string;
  transferAccountDate?: string;
  retireDate?: string | null;
  retireDetail?: {
    retireReason: {
      idReason: 1 | 2 | 3;
    };
  }[];
  redeemDate?: string | null;
  constancyEmissionDate?: string;
  acqConstancyNotificationDate?: string;
  reliableConstancyNotification?: number;
  constancyEmission?: number;
  acqResponse?: number;
  acqResponseDate?: string;
  disconformityDetail?: {
    disconformityReason: {
      idReason: number;
      observation: string;
    };
  }[];
  acqRegister?: number;
  currency?: number;
  netAmount?: number;
  typePayment?: number;
  netAmountPending?: number;
  paymentDate?: string;
  emissionDate?: string;
  expirationDate?: string;
  providerHolderRut?: number;
  currentHolderRut?: number;
  isinCodeinvoice?: string;
  specialClauses?: string;
  observations?: string;
  paymentDetail?: {
    payment: {
      number: number;
      netAmount: number;
      paymentDate: string;
      state: number;
    };
  }[];
  tcNotificationDate?: string;
  tcReliableNotification?: number;
  effectivePayDate?: string;
  availableSunatDate?: string;
  saleIndicator?: number;
  invoiceSunatState?: number;
  resultSunatDetail?: {
    resultSunat: {
      stateCpeSunat: string;
      eventSunat: string;
      condConformitySunat: string;
      lastEventSunatDate: string;
    };
  }[];
  assocDocumentDetail?: {
    assocDocument: {
      documentType: number;
      series: string;
      numeration: number;
    };
  }[];
  additionalField1?: string;
  additionalField2?: string;
  additionalField3?: string;
  additionalField4?: string;
  additionalField5?: string;
  affectationCreatedUser?: string;
  affectationType?: string;
  affectationLevel?: string;
  affectationDate?: string;
  affectationCreditor?: string;
  affectationAmount?: string;
  collectionEntity?: string;
  extensionClause?: string;
  additionalField6?: string;
  additionalField7?: string;
  additionalField8?: string;
  additionalField9?: string;
  additionalField10?: string;
  transferDate?: string;
  transferFiduciaryDate?: string | null;
}

// export interface WebhookReceivePayload {
//   applicationCode: string;
//   applicationUser: string;
//   actionCode: string;
//   actionDate: string;
//   actionTime: string;
//   additionalField1?: string;
//   additionalField2?: string;
//   processDetail?: {
//     idProcess?: number;
//     applicationSource?: number;
//     invoiceTrackingRequest?: {
//       invoice: {
//         processNumber?: number;
//         providerRuc: string;
//         series: string;
//         numeration: number;
//         authorizationNumber?: string;
//         invoiceType: string;
//         resultCode: string;
//         resultMessage: string;
//         invoiceRetry?: number;
//         invoiceState?: number;
//         businessName?: string;
//         providerUbigeoCode?: string;
//         providerAddress?: string;
//         acqRuc?: string;
//         acqFullName?: string;
//         acqUbigeoCode?: string;
//         acqAddress?: string;
//         acqPhoneNumber?: string;
//         acqEmail?: string;
//         acqContactName?: string;
//         registerDate?: string;
//         acqNotificationDate?: string;
//         reliableNotification?: number;
//         deliverDateInvoice?: string;
//         sunatResponse?: number;
//         acvDate?: string;
//         transferAccountDate?: string;
//         retireDate?: string | null;
//         retireDetail?: {
//           retireReason: {
//             idReason: 1 | 2 | 3;
//           }
//         }[];
//         redeemDate?: string | null;
//         constancyEmissionDate?: string;
//         acqConstancyNotificationDate?: string;
//         reliableConstancyNotification?: number;
//         constancyEmission?: number;
//         acqResponse?: number;
//         acqResponseDate?: string;
//         disconformityDetail?: {
//           disconformityReason: {
//             idReason: number;
//             observation: string;
//           }
//         }[];
//         acqRegister?: number;
//         currency?: number;
//         netAmount?: number;
//         typePayment?: number;
//         netAmountPending?: number;
//         paymentDate?: string;
//         emissionDate?: string;
//         expirationDate?: string;
//         providerHolderRut?: number;
//         currentHolderRut?: number;
//         isinCodeinvoice?: string;
//         specialClauses?: string;
//         observations?: string;
//         paymentDetail?: {
//           payment: {
//             number: number;
//             netAmount: number;
//             paymentDate: string;
//             state: number;
//           }
//         }[];
//         tcNotificationDate?: string;
//         tcReliableNotification?: number;
//         effectivePayDate?: string;
//         availableSunatDate?: string;
//         saleIndicator?: number;
//         invoiceSunatState?: number;
//         resultSunatDetail?: {
//           resultSunat: {
//             stateCpeSunat: string;
//             eventSunat: string;
//             condConformitySunat: string;
//             lastEventSunatDate: string;
//           }
//         }[];
//         assocDocumentDetail?: {
//           assocDocument: {
//             documentType: number;
//             series: string;
//             numeration: number;
//           }
//         }[];
//         additionalField1?: string;
//         additionalField2?: string;
//         additionalField3?: string;
//         additionalField4?: string;
//         additionalField5?: string;
//         affectationCreatedUser?: string;
//         affectationType?: string;
//         affectationLevel?: string;
//         affectationDate?: string;
//         affectationCreditor?: string;
//         affectationAmount?: string;
//         collectionEntity?: string;
//         extensionClause?: string;
//         additionalField6?: string;
//         additionalField7?: string;
//         additionalField8?: string;
//         additionalField9?: string;
//         additionalField10?: string;
//         transferDate?: string;
//         transferFiduciaryDate?: string | null;
//       }
//     }[];
//   }
// }
