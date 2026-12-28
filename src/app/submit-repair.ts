import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Api, errorText } from './api';

@Component({
  selector: 'app-submit-repair',
  imports: [FormsModule],
  template: `
    <h1>Submit a repair</h1>
    <form (ngSubmit)="submit()">
      <label>Describe the item and the repair needed <textarea name="d" [(ngModel)]="description"></textarea></label>
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
      <button type="submit">Submit</button>
    </form>
  `,
})
export class SubmitRepair {
  private api = inject(Api);
  private router = inject(Router);
  description = '';
  error = signal('');
  submit() {
    // RULE-058: an empty description is not sent; the same message the server gives.
    if (this.description.trim() === '') { this.error.set('Please describe the item and the repair needed.'); return; }
    this.api.submitRepair(this.description).subscribe({
      next: () => this.router.navigateByUrl('/CustomerView'),
      error: e => this.error.set(errorText(e)),
    });
  }
}
