export interface InvoiceValidationResult {
  isValid: boolean;
  errors: string[];
  warnings?: string[];
  validatedData?: {
    ruc_supplier: string;
    number: string;
    ruc: string;
    total: string;
    issuedAt: string;
    currency?: string;
    subtotal?: string;
    tax?: string;
    payment_method?: string;
    duedate?: string;
    reference?: string;
    detraction?: string;
    name_debtor?: string;
    direction?: string;
    description?: string;
    percentage_detraction?: string;
    percentage_detraction_total?: string;
    detractionName?: string;
  };
} 