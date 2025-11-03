export function normalizeAdditionalFields(obj: any): any {
  if (!obj || typeof obj !== 'object') {
    return obj;
  }

  const normalized = { ...obj };

  // Filtrar valores por defecto/ejemplo que no deben enviarse
  const defaultValues = ['additionalField1', 'additionalField2', 'additionalFieldOne', 'additionalFieldTwo'];
  
  Object.keys(normalized).forEach(key => {
    const value = normalized[key];
    
    // Eliminar campos con valores por defecto
    if (defaultValues.includes(String(value))) {
      delete normalized[key];
      return;
    }
    
    // Eliminar campos adicionales vacíos o undefined
    if ((key === 'additionalFieldOne' || key === 'additionalFieldTwo') && 
        (value === undefined || value === null || value === '')) {
      delete normalized[key];
    }
  });

  return normalized;
}

export function normalizeAdditionalFieldsInArray(array: any[]): any[] {
  if (!Array.isArray(array)) {
    return array;
  }

  return array.map(item => normalizeAdditionalFields(item));
}

export function normalizeAdditionalFieldsDeep(obj: any): any {
  if (!obj || typeof obj !== 'object') {
    return obj;
  }

  if (Array.isArray(obj)) {
    return obj.map(item => normalizeAdditionalFieldsDeep(item));
  }

  const normalized = { ...obj };

  // Filtrar valores por defecto/ejemplo que no deben enviarse
  const defaultValues = ['additionalField1', 'additionalField2', 'additionalFieldOne', 'additionalFieldTwo'];

  // Recursivamente normalizar objetos anidados y filtrar valores por defecto
  Object.keys(normalized).forEach(key => {
    const value = normalized[key];
    
    // Eliminar campos con valores por defecto
    if (defaultValues.includes(String(value))) {
      delete normalized[key];
      return;
    }
    
    // Eliminar campos adicionales vacíos o undefined
    if ((key === 'additionalFieldOne' || key === 'additionalFieldTwo') && 
        (value === undefined || value === null || value === '')) {
      delete normalized[key];
      return;
    }
    
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      // Objeto anidado - recursión
      normalized[key] = normalizeAdditionalFieldsDeep(value);
    } else if (Array.isArray(value)) {
      // Array - recursión en cada elemento
      normalized[key] = value.map(item => normalizeAdditionalFieldsDeep(item));
    }
  });

  return normalized;
} 