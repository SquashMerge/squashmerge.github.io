import { createRoot, hydrateRoot } from 'react-dom/client';
import { App } from './site';
import './theme.css';
import './site.css';

const root = document.getElementById('app');
if (root) {
  const app = <App page={root.dataset.page === 'downloads' ? 'downloads' : 'home'} />;
  if (root.hasChildNodes()) hydrateRoot(root, app);
  else createRoot(root).render(app);
}
