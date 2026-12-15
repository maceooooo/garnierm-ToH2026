import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MessageComponent } from './components/message-component/message-component';
import { NavigationHistoryService } from './services/navigation-history-service';

@Component({
  imports: [RouterOutlet, MessageComponent, RouterLink, RouterLinkActive],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  constructor() {
    // L'instanciation active l'abonnement global du service aux changements de route.
    inject(NavigationHistoryService);
  }

  // Le signal permet au template de suivre toute évolution du titre sans lecture ponctuelle de sa valeur.
  title = signal('Macéo Garnier ToH2026');
}
