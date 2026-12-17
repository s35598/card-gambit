import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/press-start-2p/400.css';
import '@fontsource/vt323/400.css';
import './styles/theme.css';
import './styles/cards.css';
import './styles/wild.css';
import './styles/goods.css';
import './styles/editions.css';
import './styles/sidegames.css';
import './styles/neon-shop.css';
import './styles/events.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
