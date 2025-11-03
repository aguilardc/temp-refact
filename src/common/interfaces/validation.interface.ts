export interface ValidationStrategy<T = any> {
  validate(data: T, context?: ValidationContext): ValidationResult;
  getStrategyName(): string;
}

export interface ValidationContext {
  fileName?: string;
  fieldName?: string;
  index?: number;
  [key: string]: any;
}

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings?: string[];
}

export interface ValidationRule<T = any> {
  rule: ValidationStrategy<T>;
  priority: number;
  enabled: boolean;
} 