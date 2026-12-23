export interface MedicationInput {
  name: string;
  description: string;
  reference: string;
  dosage: string;
  unit: string;
  price: number | null;
  expirationDate: string | null;
  categoryId: string | null;
}

export interface Medication extends MedicationInput {
  id: string;
}

export interface CategoryInput {
  name: string;
  description: string;
}

export interface Category extends CategoryInput {
  id: string;
}

export interface Stock {
  id: string;
  medicationId: string;
  quantity: number;
  minimumQuantity: number;
  lastUpdated: string;
}

export interface StockInput {
  medicationId: string;
  minimumQuantity: number;
}

export interface StockMovement {
  id: string;
  stockId: string;
  medicationId: string;
  type: 'ENTRY' | 'EXIT';
  quantity: number;
  reason: string;
  performedBy: string;
  movementDate: string;
}

export interface MovementInput {
  quantity: number;
  reason: string;
  performedBy: string;
}
