import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../../shared/icon';
import { FormsModule, NgForm } from '@angular/forms';
import { firstValueFrom, Observable } from 'rxjs';
import { AuthService } from '../../auth/auth.service';
import {
  Category,
  CategoryInput,
  Medication,
  MedicationInput,
  Stock,
  StockInput,
  StockMovement,
} from './pharmacy.models';
import { PharmacyService, pharmacyError } from './pharmacy.service';

type Tab = 'medications' | 'stocks' | 'movements' | 'categories' | 'alerts' | 'settings';
type Editor = 'medication' | 'category' | 'stock' | 'movement' | null;
const emptyMedication = (): MedicationInput => ({
  name: '',
  reference: '',
  description: '',
  dosage: '',
  unit: '',
  price: null,
  expirationDate: null,
  categoryId: null,
});

@Component({
  selector: 'app-pharmacy',
  imports: [FormsModule, DatePipe, DecimalPipe, RouterLink, Icon],
  templateUrl: './pharmacy.html',
  styleUrl: './pharmacy.css',
})
export class Pharmacy implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly service = inject(PharmacyService);
  readonly tabs: { id: Tab; label: string; manager?: boolean }[] = [
    { id: 'medications', label: 'Médicaments' },
    { id: 'stocks', label: 'Inventaire' },
    { id: 'movements', label: 'Mouvements' },
    { id: 'categories', label: 'Catégories', manager: true },
    { id: 'alerts', label: 'Alertes de stock', manager: true },
    { id: 'settings', label: 'Paramètres', manager: true },
  ];
  readonly tab = signal<Tab>('medications');
  readonly notificationPrefix=signal('');
  readonly lowCount = computed(()=>this.stocks().filter(s=>s.quantity<=s.minimumQuantity).length);
  readonly medications = signal<Medication[]>([]);
  readonly categories = signal<Category[]>([]);
  readonly stocks = signal<Stock[]>([]);
  readonly movements = signal<StockMovement[]>([]);
  readonly loading = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notification = signal('');
  readonly actionError = signal('');
  readonly editor = signal<Editor>(null);
  readonly query = signal('');
  readonly searchResults = computed(() => {
    const q = this.query().trim().toLowerCase();
    return this.medications().filter(
      (m) =>
        !q || [m.name, m.reference, m.dosage].some((value) => value?.toLowerCase().includes(q)),
    );
  });
  readonly availableMedications = computed(() => {
    const existing = new Set(this.stocks().map((s) => s.medicationId));
    return this.medications().filter((m) => !existing.has(m.id));
  });
  medication: MedicationInput = emptyMedication();
  category: CategoryInput = { name: '', description: '' };
  stock: StockInput = { medicationId: '', minimumQuantity: 0 };
  movement = { quantity: 1, reason: '' };
  editingId: string | null = null;
  selectedStock: Stock | null = null;
  movementType: 'entry' | 'exit' = 'entry';
  private requestVersion = 0;

  ngOnInit(): void {
    void this.load();
  }

  selectTab(tab: Tab): void {
    if (this.busy() || (['categories', 'alerts', 'settings'].includes(tab) && !this.auth.canManagePharmacy))
      return;
    this.tab.set(tab);
    this.cancel();
    this.notification.set('');
    void this.load();
  }

  async load(): Promise<void> {
    const version = ++this.requestVersion;
    const tab = this.tab();
    this.loading.set(true);
    this.error.set('');
    try {
      if (tab==='settings') {
        const response=await firstValueFrom(this.service.settings());
        if(version===this.requestVersion)this.notificationPrefix.set(response.notificationPrefix);
        return;
      }
      const medications =
        tab !== 'categories' ? firstValueFrom(this.service.medications()) : Promise.resolve([]);
      const categories =
        this.auth.canManagePharmacy && (tab === 'medications' || tab === 'categories')
          ? firstValueFrom(this.service.categories())
          : Promise.resolve([]);
      const stockRequest =
        tab === 'stocks'
          ? firstValueFrom(this.service.stocks())
          : tab === 'alerts'
            ? firstValueFrom(this.service.alerts())
            : Promise.resolve([]);
      const movements =
        tab === 'movements' ? firstValueFrom(this.service.movements()) : Promise.resolve([]);
      const [meds, cats, stocks, history] = await Promise.all([
        medications,
        categories,
        stockRequest,
        movements,
      ]);
      if (version !== this.requestVersion) return;
      this.medications.set(meds);
      this.categories.set(cats);
      this.stocks.set(stocks);
      this.movements.set(history);
    } catch (error) {
      if (version === this.requestVersion) this.error.set(pharmacyError(error));
    } finally {
      if (version === this.requestVersion) this.loading.set(false);
    }
  }

  medicationName(id: string): string {
    return this.medications().find((m) => m.id === id)?.name ?? id;
  }
  categoryName(id: string | null): string {
    if (!id) return '—';
    return this.categories().find((c) => c.id === id)?.name ?? 'Attribuée';
  }
  openMedication(m?: Medication): void {
    if (!this.auth.canManagePharmacy) return;
    this.cancel();
    this.editingId = m?.id ?? null;
    this.medication = m
      ? {
          name: m.name,
          reference: m.reference,
          description: m.description ?? '',
          dosage: m.dosage ?? '',
          unit: m.unit ?? '',
          price: m.price,
          expirationDate: m.expirationDate,
          categoryId: m.categoryId,
        }
      : emptyMedication();
    this.editor.set('medication');
  }
  openCategory(c?: Category): void {
    if (!this.auth.canManagePharmacy) return;
    this.cancel();
    this.editingId = c?.id ?? null;
    this.category = c
      ? { name: c.name, description: c.description ?? '' }
      : { name: '', description: '' };
    this.editor.set('category');
  }
  openStock(): void {
    if (!this.auth.canManagePharmacy) return;
    this.cancel();
    this.stock = { medicationId: '', minimumQuantity: 0 };
    this.editor.set('stock');
  }
  openMovement(stock: Stock, action: 'entry' | 'exit'): void {
    if (!this.auth.canAccessPharmacy) return;
    this.cancel();
    this.selectedStock = stock;
    this.movementType = action;
    this.movement = { quantity: 1, reason: '' };
    this.editor.set('movement');
  }
  cancel(): void {
    this.editor.set(null);
    this.editingId = null;
    this.selectedStock = null;
    this.actionError.set('');
  }

  save(form: NgForm): void {
    if (form.invalid || this.busy()) return;
    void this.saveEditor();
  }
  private async saveEditor(): Promise<void> {
    const editor = this.editor();
    if (editor !== 'movement' && !this.auth.canManagePharmacy) return;
    if (editor === 'medication') {
      const input = {
        ...this.medication,
        name: this.medication.name.trim(),
        reference: this.medication.reference.trim(),
        expirationDate: this.medication.expirationDate || null,
        categoryId: this.medication.categoryId || null,
      };
      if (!input.name || !input.reference || input.price === null || input.price < 0) {
        this.actionError.set('Saisissez un nom, une référence et un prix positif ou nul.');
        return;
      }
      await this.execute(this.service.saveMedication(input, this.editingId), 'Médicament enregistré.');
    } else if (editor === 'category') {
      const input = { ...this.category, name: this.category.name.trim() };
      if (!input.name) {
        this.actionError.set('Saisissez un nom de catégorie.');
        return;
      }
      await this.execute(this.service.saveCategory(input, this.editingId), 'Catégorie enregistrée.');
    } else if (editor === 'stock') {
      if (
        !this.stock.medicationId ||
        !Number.isInteger(this.stock.minimumQuantity) ||
        this.stock.minimumQuantity < 0
      ) {
        this.actionError.set('Sélectionnez un médicament et une quantité entière positive ou nulle.');
        return;
      }
      await this.execute(
        this.service.createStock(this.stock),
        'Stock créé à quantité zéro.',
      );
    } else if (editor === 'movement' && this.selectedStock && this.auth.canAccessPharmacy) {
      const { quantity, reason } = this.movement;
      if (!Number.isInteger(quantity) || quantity < 1 || !reason.trim() || !this.auth.username) {
        this.actionError.set('Saisissez une quantité entière positive et un motif.');
        return;
      }
      if (this.movementType === 'exit' && quantity > this.selectedStock.quantity) {
        this.actionError.set('Stock insuffisant.');
        return;
      }
      await this.execute(
        this.service.moveStock(this.selectedStock.id, this.movementType, {
          quantity,
          reason: reason.trim(),
          performedBy: this.auth.username,
        }),
        'Mouvement enregistré.',
      );
    }
  }
  deleteMedication(m: Medication): void {
    if (this.auth.canManagePharmacy && !this.busy() && window.confirm('Supprimer ' + m.name + '?')) {
      void this.execute(this.service.deleteMedication(m.id), 'Médicament supprimé.');
    }
  }
  deleteCategory(c: Category): void {
    if (this.auth.canManagePharmacy && !this.busy() && window.confirm('Supprimer ' + c.name + '?')) {
      void this.execute(this.service.deleteCategory(c.id), 'Catégorie supprimée.');
    }
  }

  private async execute(request: Observable<unknown>, message: string): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.actionError.set('');
    this.notification.set('');
    try {
      await firstValueFrom(request);
      this.cancel();
      this.notification.set(message);
      await this.load();
    } catch (error) {
      this.actionError.set(pharmacyError(error, true));
    } finally {
      this.busy.set(false);
    }
  }
}
