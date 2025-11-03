/**
 * Detracción
 */
export class Detraction {
  amount: number;
  percentage: number;
  code: string;

  constructor(partial: Partial<Detraction>) {
    Object.assign(this, partial);
  }
}
