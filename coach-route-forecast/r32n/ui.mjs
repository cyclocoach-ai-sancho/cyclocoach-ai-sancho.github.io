import {createApp} from './app.mjs';
if(location.origin==='https://cyclocoach-ai-sancho.github.io'&&location.pathname==='/coach-route-forecast/r32n/index.html'&&isSecureContext&&window.top===window.self)createApp();
else document.getElementById('info').textContent='Adresse ou contexte non autorisé. Aucun accès aux données.';
