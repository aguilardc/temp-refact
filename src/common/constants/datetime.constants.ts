/**
 * Constantes para manejo de fechas y zona horaria
 * Configurado para Lima, Perú (UTC-5)
 */
import moment from 'moment-timezone';

// Tipo para fechas flexibles
export type DateLike = Date | string | moment.Moment;

// Zona horaria de Lima, Perú
export const PERU_TIMEZONE = 'America/Lima';

// Formatos de fecha comunes
export const DATE_FORMATS = {
  // Formato ISO estándar con zona horaria
  ISO_WITH_TIMEZONE: 'YYYY-MM-DDTHH:mm:ss.SSSZ',
  
  // Formato ISO sin zona horaria (para base de datos)
  ISO_LOCAL: 'YYYY-MM-DDTHH:mm:ss.SSS',
  
  // Formato de fecha simple
  DATE_ONLY: 'YYYY-MM-DD',
  
  // Formato de fecha legible
  DATE_READABLE: 'DD/MM/YYYY',
  
  // Formato de fecha y hora legible
  DATETIME_READABLE: 'DD/MM/YYYY HH:mm:ss',
  
  // Formato para audit logs
  AUDIT_TIMESTAMP: 'YYYY-MM-DD HH:mm:ss [UTC-5]',
  
  // Formato para nombres de archivos
  FILE_TIMESTAMP: 'YYYYMMDD_HHmmss',
  
  // Formato para facturas (como se recibe en XML)
  INVOICE_DATE: 'YYYY-MM-DD',
} as const;

// Configuración de Moment.js para Lima, Perú
export class DateTimeHelper {
  /**
   * Obtiene la fecha y hora actual en Lima, Perú
   */
  static now(): moment.Moment {
    return moment().tz(PERU_TIMEZONE);
  }

  /**
   * Crea un objeto Moment en zona horaria de Lima desde una fecha
   */
  static fromDate(date: DateLike): moment.Moment {
    return moment(date).tz(PERU_TIMEZONE);
  }

  /**
   * Crea un objeto Moment en zona horaria de Lima desde un string con formato específico
   */
  static fromString(dateString: string, format: string): moment.Moment {
    return moment.tz(dateString, format, PERU_TIMEZONE);
  }

  /**
   * Convierte una fecha a zona horaria de Lima y la formatea
   */
  static format(date: DateLike, format: string = DATE_FORMATS.ISO_WITH_TIMEZONE): string {
    return moment(date).tz(PERU_TIMEZONE).format(format);
  }

  /**
   * Obtiene timestamp actual para audit logs
   */
  static getAuditTimestamp(): string {
    return this.now().format(DATE_FORMATS.AUDIT_TIMESTAMP);
  }

  /**
   * Obtiene timestamp para nombres de archivos
   */
  static getFileTimestamp(): string {
    return this.now().format(DATE_FORMATS.FILE_TIMESTAMP);
  }

  /**
   * Genera un número de proceso único basado en timestamp
   */
  static generateProcessNumber(): number {
    const timestamp = Date.now();
    const randomSuffix = Math.floor(Math.random() * 1000);
    return parseInt(`${timestamp.toString().slice(-6)}${randomSuffix.toString().padStart(3, '0')}`);
  }

  /**
   * Convierte fecha de factura (YYYY-MM-DD) a Date object en zona horaria de Lima
   */
  static parseInvoiceDate(dateString: string): Date {
    return moment.tz(dateString, DATE_FORMATS.INVOICE_DATE, PERU_TIMEZONE).toDate();
  }

  /**
   * Valida si una fecha está en formato válido
   */
  static isValidDate(dateString: string, format?: string): boolean {
    if (format) {
      return moment(dateString, format, true).isValid();
    }
    return moment(dateString).isValid();
  }

  /**
   * Obtiene el inicio del día en Lima, Perú
   */
  static startOfDay(date?: DateLike): moment.Moment {
    const targetDate = date ? moment(date) : moment();
    return targetDate.tz(PERU_TIMEZONE).startOf('day');
  }

  /**
   * Obtiene el final del día en Lima, Perú
   */
  static endOfDay(date?: DateLike): moment.Moment {
    const targetDate = date ? moment(date) : moment();
    return targetDate.tz(PERU_TIMEZONE).endOf('day');
  }

  /**
   * Agrega tiempo a una fecha manteniendo la zona horaria de Lima
   */
  static addTime(date: DateLike, amount: number, unit: moment.unitOfTime.DurationConstructor): moment.Moment {
    return moment(date).tz(PERU_TIMEZONE).add(amount, unit);
  }

  /**
   * Resta tiempo a una fecha manteniendo la zona horaria de Lima
   */
  static subtractTime(date: DateLike, amount: number, unit: moment.unitOfTime.DurationConstructor): moment.Moment {
    return moment(date).tz(PERU_TIMEZONE).subtract(amount, unit);
  }

  /**
   * Calcula la diferencia entre dos fechas en la unidad especificada
   */
  static diff(date1: DateLike, date2: DateLike, unit: moment.unitOfTime.Diff = 'milliseconds'): number {
    const moment1 = moment(date1).tz(PERU_TIMEZONE);
    const moment2 = moment(date2).tz(PERU_TIMEZONE);
    return moment1.diff(moment2, unit);
  }

  /**
   * Convierte fecha a UTC para almacenamiento en base de datos
   */
  static toUTC(date: DateLike): Date {
    return moment(date).tz(PERU_TIMEZONE).utc().toDate();
  }

  /**
   * Convierte fecha UTC de base de datos a zona horaria de Lima
   */
  static fromUTC(utcDate: Date | string): moment.Moment {
    return moment.utc(utcDate).tz(PERU_TIMEZONE);
  }

  /**
   * Obtiene información de zona horaria
   */
  static getTimezoneInfo(): { timezone: string; offset: string; abbreviation: string } {
    const now = this.now();
    return {
      timezone: PERU_TIMEZONE,
      offset: now.format('Z'),
      abbreviation: now.format('z'),
    };
  }

  /**
   * Valida si una fecha de vencimiento no ha expirado
   */
  static isNotExpired(dueDate: DateLike): boolean {
    const now = this.now();
    const due = moment(dueDate).tz(PERU_TIMEZONE);
    return due.isAfter(now);
  }

  /**
   * Calcula días hasta vencimiento (negativo si ya venció)
   */
  static daysUntilExpiration(dueDate: DateLike): number {
    const now = this.now();
    const due = moment(dueDate).tz(PERU_TIMEZONE);
    return due.diff(now, 'days');
  }

  /**
   * Crea un rango de fechas para consultas (inicio y fin del día)
   */
  static createDateRange(startDate: DateLike, endDate?: DateLike): { start: Date; end: Date } {
    const start = this.startOfDay(startDate);
    const end = endDate ? this.endOfDay(endDate) : this.endOfDay(startDate);
    
    return {
      start: start.toDate(),
      end: end.toDate(),
    };
  }

  /**
   * Obtiene Date object con hora actual de Lima, Perú usando moment-timezone
   */
  static getDatabaseDate(): Date {
    return moment.tz(PERU_TIMEZONE).toDate();
  }
}

// Constantes de tiempo útiles
export const TIME_CONSTANTS = {
  MILLISECONDS_IN_SECOND: 1000,
  SECONDS_IN_MINUTE: 60,
  MINUTES_IN_HOUR: 60,
  HOURS_IN_DAY: 24,
  DAYS_IN_WEEK: 7,
  DAYS_IN_MONTH: 30, // Aproximado
  DAYS_IN_YEAR: 365, // Aproximado
} as const;

// Configuración global de Moment.js para la aplicación
export const configureMoment = (): void => {
  // Configurar idioma español para Perú
  moment.locale('es', {
    months: 'Enero_Febrero_Marzo_Abril_Mayo_Junio_Julio_Agosto_Septiembre_Octubre_Noviembre_Diciembre'.split('_'),
    monthsShort: 'Ene_Feb_Mar_Abr_May_Jun_Jul_Ago_Sep_Oct_Nov_Dic'.split('_'),
    weekdays: 'Domingo_Lunes_Martes_Miércoles_Jueves_Viernes_Sábado'.split('_'),
    weekdaysShort: 'Dom_Lun_Mar_Mié_Jue_Vie_Sáb'.split('_'),
    weekdaysMin: 'Do_Lu_Ma_Mi_Ju_Vi_Sá'.split('_'),
    longDateFormat: {
      LT: 'HH:mm',
      LTS: 'HH:mm:ss',
      L: 'DD/MM/YYYY',
      LL: 'D [de] MMMM [de] YYYY',
      LLL: 'D [de] MMMM [de] YYYY HH:mm',
      LLLL: 'dddd, D [de] MMMM [de] YYYY HH:mm'
    },
  });

  // Establecer zona horaria por defecto
  moment.tz.setDefault(PERU_TIMEZONE);
};

export default DateTimeHelper;
