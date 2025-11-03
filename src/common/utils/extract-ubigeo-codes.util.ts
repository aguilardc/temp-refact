export function extractUbigeoCodes(ubigeo: string): {
  department: string;
  province: string;
  district: string;
} {
  if (!ubigeo || ubigeo.length !== 6) {
    return { department: null, province: null, district: null };
  }

  return {
    department: ubigeo.substring(0, 2),
    province: ubigeo.substring(2, 4),
    district: ubigeo.substring(4, 6),
  };
}
